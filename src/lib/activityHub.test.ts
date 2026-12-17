import { HubConnectionState } from '@microsoft/signalr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockConnections: Array<{
  state: HubConnectionState;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  invoke: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  off: ReturnType<typeof vi.fn>;
  onreconnected: ReturnType<typeof vi.fn>;
  onreconnecting: ReturnType<typeof vi.fn>;
  onclose: ReturnType<typeof vi.fn>;
  triggerReconnected: () => Promise<void>;
  triggerReconnecting: () => void;
  triggerClose: () => void;
}> = [];

vi.mock('@microsoft/signalr', async importOriginal => {
  const actual = await importOriginal<typeof import('@microsoft/signalr')>();
  class FakeHubConnectionBuilder {
    withUrl() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    configureLogging() {
      return this;
    }
    build() {
      let reconnectedCb: ((id?: string) => void | Promise<void>) | undefined;
      let reconnectingCb: ((err?: Error) => void) | undefined;
      let closeCb: ((err?: Error) => void) | undefined;
      const conn = {
        state: actual.HubConnectionState.Disconnected,
        start: vi.fn(async () => {
          conn.state = actual.HubConnectionState.Connected;
        }),
        stop: vi.fn(async () => {
          conn.state = actual.HubConnectionState.Disconnected;
        }),
        invoke: vi.fn(async () => undefined),
        on: vi.fn(),
        off: vi.fn(),
        onreconnected: vi.fn((cb: (id?: string) => void | Promise<void>) => {
          reconnectedCb = cb;
        }),
        onreconnecting: vi.fn((cb: (err?: Error) => void) => {
          reconnectingCb = cb;
        }),
        onclose: vi.fn((cb: (err?: Error) => void) => {
          closeCb = cb;
        }),
        triggerReconnected: async () => {
          conn.state = actual.HubConnectionState.Connected;
          await reconnectedCb?.('conn-2');
        },
        triggerReconnecting: () => {
          conn.state = actual.HubConnectionState.Reconnecting;
          reconnectingCb?.();
        },
        triggerClose: () => {
          conn.state = actual.HubConnectionState.Disconnected;
          closeCb?.();
        },
      };
      mockConnections.push(conn);
      return conn;
    }
  }
  return {
    ...actual,
    HubConnectionBuilder: FakeHubConnectionBuilder,
  };
});

import {
  acquireRealtimeConnection,
  getRealtimeConnected,
  isRealtimeEnabled,
  joinRealtimeModule,
  leaveRealtimeModule,
  subscribeRealtimeConnectionState,
  subscribeRealtimeReconnected,
} from './activityHub';

describe('activityHub shared singleton manager', () => {
  const releases: Array<() => void> = [];

  beforeEach(() => {
    mockConnections.length = 0;
  });

  afterEach(() => {
    while (releases.length > 0) {
      releases.pop()?.();
    }
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('evaluates isRealtimeEnabled based on MODE and VITE_ENABLE_SIGNALR', () => {
    expect(isRealtimeEnabled()).toBe(false); // vitest runs with MODE=test
    vi.stubEnv('MODE', 'production');
    vi.stubEnv('VITE_ENABLE_SIGNALR', '');
    expect(isRealtimeEnabled()).toBe(true);

    vi.stubEnv('VITE_ENABLE_SIGNALR', 'false');
    expect(isRealtimeEnabled()).toBe(false);
  });

  it('shares one HubConnection across consumers and stops only when ref count reaches zero', async () => {
    const states: boolean[] = [];
    const unsubState = subscribeRealtimeConnectionState(s => states.push(s));

    const a = acquireRealtimeConnection();
    releases.push(a.release);
    const b = acquireRealtimeConnection();
    releases.push(b.release);

    expect(a.connection).toBe(b.connection);
    expect(mockConnections).toHaveLength(1);

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(mockConnections[0].start).toHaveBeenCalledTimes(1);
    expect(getRealtimeConnected()).toBe(true);
    expect(states).toContain(true);

    // Double release of 'a' must not drop refCount below 1
    a.release();
    a.release();
    expect(mockConnections[0].stop).not.toHaveBeenCalled();

    b.release();
    expect(mockConnections[0].stop).toHaveBeenCalledTimes(1);
    expect(getRealtimeConnected()).toBe(false);
    unsubState();
  });

  it('tracks joined module groups, re-joins on reconnect, and notifies reconnected listeners', async () => {
    const onReconnected = vi.fn();
    const unsubReconnect = subscribeRealtimeReconnected(onReconnected);

    const handle = acquireRealtimeConnection();
    releases.push(handle.release);

    await joinRealtimeModule('wms');
    await joinRealtimeModule('purchasing');

    const conn = mockConnections[0];
    expect(conn.invoke).toHaveBeenCalledWith('JoinModule', 'wms');
    expect(conn.invoke).toHaveBeenCalledWith('JoinModule', 'purchasing');

    conn.invoke.mockClear();
    conn.triggerReconnecting();
    expect(getRealtimeConnected()).toBe(false);

    await conn.triggerReconnected();
    expect(getRealtimeConnected()).toBe(true);
    expect(conn.invoke).toHaveBeenCalledWith('JoinModule', 'wms');
    expect(conn.invoke).toHaveBeenCalledWith('JoinModule', 'purchasing');
    expect(onReconnected).toHaveBeenCalledTimes(1);

    await leaveRealtimeModule('purchasing');
    expect(conn.invoke).toHaveBeenCalledWith('LeaveModule', 'purchasing');

    conn.triggerClose();
    expect(getRealtimeConnected()).toBe(false);

    unsubReconnect();
    handle.release();
  });
});
