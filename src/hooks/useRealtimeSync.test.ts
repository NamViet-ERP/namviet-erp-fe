import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataChangedBatchPayload } from '../lib/activityHub';

const {
  eventHandlers,
  reconnectedCallbacks,
  releaseSpy,
  isRealtimeEnabledMock,
  showToastMock,
  getSessionUserMock,
} = vi.hoisted(() => ({
  eventHandlers: new Map<string, Set<(...args: unknown[]) => void>>(),
  reconnectedCallbacks: new Set<() => void>(),
  releaseSpy: vi.fn(),
  isRealtimeEnabledMock: vi.fn(() => true),
  showToastMock: vi.fn(),
  getSessionUserMock: vi.fn(() => ({ id: 'usr-me', username: 'minh.tk', role: 'storekeeper' })),
}));

const mockConnection = {
  on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
    if (!eventHandlers.has(event)) eventHandlers.set(event, new Set());
    eventHandlers.get(event)!.add(cb);
  }),
  off: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
    eventHandlers.get(event)?.delete(cb);
  }),
};

vi.mock('../lib/activityHub', async importOriginal => {
  const actual = await importOriginal<typeof import('../lib/activityHub')>();
  return {
    ...actual,
    isRealtimeEnabled: isRealtimeEnabledMock,
    acquireRealtimeConnection: vi.fn(() => ({
      connection: mockConnection,
      release: releaseSpy,
    })),
    subscribeRealtimeReconnected: vi.fn((cb: () => void) => {
      reconnectedCallbacks.add(cb);
      return () => reconnectedCallbacks.delete(cb);
    }),
  };
});

vi.mock('../components/ui/Toast', () => ({
  showToast: showToastMock,
}));

vi.mock('../constants/systemUsers', () => ({
  getSessionUser: getSessionUserMock,
}));

import { DATA_CHANGED_HUB_EVENT } from '../lib/activityHub';
import { queryKeys } from '../services/queryKeys';
import { subscribeRealtimeChanges, useRealtimeSync } from './useRealtimeSync';

function emitDataChanged(payload: DataChangedBatchPayload) {
  eventHandlers.get(DATA_CHANGED_HUB_EVENT)?.forEach(cb => cb(payload));
}

function emitReconnected() {
  reconnectedCallbacks.forEach(cb => cb());
}

function Harness({ enabled, pathname }: { enabled: boolean; pathname?: string }) {
  useRealtimeSync(enabled, pathname);
  return null;
}

describe('useRealtimeSync', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    eventHandlers.clear();
    reconnectedCallbacks.clear();
    releaseSpy.mockReset();
    mockConnection.on.mockClear();
    mockConnection.off.mockClear();
    isRealtimeEnabledMock.mockReturnValue(true);
    showToastMock.mockReset();
    getSessionUserMock.mockReturnValue({ id: 'usr-me', username: 'minh.tk', role: 'storekeeper' });

    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('coalesces bursts over 150ms, invalidates deduplicated queryKeys, and notifies subscribers', async () => {
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries').mockResolvedValue();
    const received: DataChangedBatchPayload[] = [];
    const unsubscribe = subscribeRealtimeChanges(payload => received.push(payload));

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Harness, { enabled: true, pathname: '/warehouse/import' }),
        ),
      );
    });

    const firstPayload: DataChangedBatchPayload = {
      occurredAt: '2026-12-17T08:00:00Z',
      actorUserId: 'usr-other',
      actorName: 'Nguyễn Văn A',
      changes: [{ entityType: 'PurchaseOrder', changeKind: 'updated', entityKey: 'PO-001' }],
    };
    const secondPayload: DataChangedBatchPayload = {
      occurredAt: '2026-12-17T08:00:00.050Z',
      actorUserId: 'usr-other',
      actorName: 'Nguyễn Văn A',
      changes: [
        { entityType: 'WarehouseTransaction', changeKind: 'created', entityKey: 'NK-0040', subType: 'Import' },
      ],
    };

    act(() => {
      emitDataChanged(firstPayload);
    });
    expect(received).toHaveLength(1);
    expect(invalidateSpy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(50);
      emitDataChanged(secondPayload);
    });
    expect(received).toHaveLength(2);

    // 100ms after second event -> still coalescing (total 150ms from first, 100ms from second)
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(invalidateSpy).not.toHaveBeenCalled();

    // Remaining 50ms -> fires once with deduplicated keys across both events
    act(() => {
      vi.advanceTimersByTime(50);
    });

    const invalidatedKeys = invalidateSpy.mock.calls.map(c => JSON.stringify(c[0]?.queryKey));
    expect(new Set(invalidatedKeys).size).toBe(invalidatedKeys.length);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.purchaseOrders.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.imports.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.stock.matrix });

    unsubscribe();
    act(() => {
      emitDataChanged(firstPayload);
    });
    expect(received).toHaveLength(2);
  });

  it('invalidates active queries when SignalR reconnects', async () => {
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries').mockResolvedValue();

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Harness, { enabled: true, pathname: '/warehouse/import' }),
        ),
      );
    });

    act(() => {
      emitReconnected();
    });

    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ refetchType: 'active' });
  });

  it('shows concise anonymous info toast when another user deletes a matching WarehouseTransaction on its list route', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Harness, { enabled: true, pathname: '/warehouse/import' }),
        ),
      );
    });

    act(() => {
      emitDataChanged({
        occurredAt: '2026-12-17T08:05:00Z',
        actorUserId: 'usr-other',
        actorName: 'Nguyễn Văn A',
        changes: [
          { entityType: 'WarehouseTransaction', changeKind: 'deleted', entityKey: 'NK-0039', subType: 'Import' },
          { entityType: 'WarehouseTransactionItem', changeKind: 'deleted', entityKey: 'NK-0039', subType: 'Import' },
        ],
      });
    });

    expect(showToastMock).toHaveBeenCalledTimes(1);
    expect(showToastMock).toHaveBeenCalledWith(
      'info',
      'Phiếu NK-0039 đã bị hủy.',
    );
    const firstToastMessage = String(showToastMock.mock.calls[0]?.[1] ?? '');
    expect(firstToastMessage).not.toContain('Nguyễn Văn A');
    expect(firstToastMessage).not.toContain('bởi người khác');

    // Mismatched route should NOT toast
    showToastMock.mockReset();
    act(() => {
      emitDataChanged({
        occurredAt: '2026-12-17T08:06:00Z',
        actorUserId: 'usr-other',
        actorName: 'Trần Thủ Kho',
        changes: [
          { entityType: 'WarehouseTransaction', changeKind: 'deleted', entityKey: 'XK-0010', subType: 'Export' },
        ],
      });
    });
    expect(showToastMock).not.toHaveBeenCalled();

    // Missing subType matches any of import/export/transfer routes and never exposes actor name
    act(() => {
      emitDataChanged({
        occurredAt: '2026-12-17T08:07:00Z',
        actorUserId: null,
        actorName: 'Trần Thủ Kho',
        changes: [
          { entityType: 'WarehouseTransaction', changeKind: 'deleted', entityKey: 'NK-0041', subType: null },
        ],
      });
    });
    expect(showToastMock).toHaveBeenCalledWith(
      'info',
      'Phiếu NK-0041 đã bị hủy.',
    );
    const secondToastMessage = String(showToastMock.mock.calls[0]?.[1] ?? '');
    expect(secondToastMessage).not.toContain('Trần Thủ Kho');

    // Missing or blank entityKey falls back to generic anonymous message without actor name
    showToastMock.mockReset();
    act(() => {
      emitDataChanged({
        occurredAt: '2026-12-17T08:07:30Z',
        actorUserId: 'usr-other',
        actorName: 'Nguyễn Văn A',
        changes: [
          { entityType: 'WarehouseTransaction', changeKind: 'deleted', entityKey: '   ', subType: 'Import' },
        ],
      });
    });
    expect(showToastMock).toHaveBeenCalledWith(
      'info',
      'Một phiếu kho đã bị hủy.',
    );
    const fallbackToastMessage = String(showToastMock.mock.calls[0]?.[1] ?? '');
    expect(fallbackToastMessage).not.toContain('Nguyễn Văn A');
  });

  it('does not toast for self-triggered deletions (case-insensitive actorUserId) and does not connect when disabled', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Harness, { enabled: true, pathname: '/warehouse/export' }),
        ),
      );
    });

    act(() => {
      emitDataChanged({
        occurredAt: '2026-12-17T08:08:00Z',
        actorUserId: 'USR-ME',
        actorName: 'Minh TK',
        changes: [
          { entityType: 'WarehouseTransaction', changeKind: 'deleted', entityKey: 'XK-0099', subType: 'Export' },
        ],
      });
    });
    expect(showToastMock).not.toHaveBeenCalled();

    // Unmount releases connection
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Harness, { enabled: false, pathname: '/warehouse/export' }),
        ),
      );
    });
    expect(releaseSpy).toHaveBeenCalledTimes(1);

    mockConnection.on.mockClear();
    isRealtimeEnabledMock.mockReturnValue(false);
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Harness, { enabled: true, pathname: '/warehouse/export' }),
        ),
      );
    });
    expect(mockConnection.on).not.toHaveBeenCalled();
  });
});
