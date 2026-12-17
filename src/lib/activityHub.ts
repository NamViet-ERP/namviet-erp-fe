import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
  HttpTransportType,
} from '@microsoft/signalr';
import { getStoredToken } from './authSession';

export const ACTIVITY_HUB_EVENT = 'activity.created';
export const DATA_CHANGED_HUB_EVENT = 'data.changed';

export interface ActivityEventCreatedPayload {
  id: number;
  occurredAt: string;
  actorUserId: string | null;
  actorName: string;
  module: string;
  action: string;
  entityType: string | null;
  entityCode: string | null;
  message: string;
  categoryLabel: string;
}

export interface RealtimeEntityChange {
  entityType: string;
  changeKind: 'created' | 'updated' | 'deleted' | string;
  entityKey?: string | null;
  subType?: string | null;
}

export interface DataChangedBatchPayload {
  occurredAt: string;
  actorUserId: string | null;
  actorName: string;
  changes: RealtimeEntityChange[];
}

export function isRealtimeEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_SIGNALR !== 'false' && import.meta.env.MODE !== 'test';
}

function hubUrl(): string {
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
  return `${base}/hubs/activity`;
}

/** Cookie credentials for negotiate + Bearer access from memory. */
export function createActivityHubConnection(): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(hubUrl(), {
      withCredentials: true,
      accessTokenFactory: () => getStoredToken() ?? '',
      transport: HttpTransportType.WebSockets | HttpTransportType.ServerSentEvents | HttpTransportType.LongPolling,
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(LogLevel.Warning)
    .build();
}

export async function ensureHubStarted(connection: HubConnection): Promise<void> {
  if (connection.state === HubConnectionState.Connected) return;
  if (connection.state === HubConnectionState.Connecting) return;
  await connection.start();
}

const START_RETRY_DELAYS_MS = [0, 2000, 5000, 10000] as const;

let sharedConnection: HubConnection | null = null;
let refCount = 0;
let activeAttemptId = 0;
let startPromise: Promise<void> | null = null;
let connectedState = false;

const moduleRefCounts = new Map<string, number>();
const connectionStateListeners = new Set<(connected: boolean) => void>();
const reconnectedListeners = new Set<() => void>();

function setConnectedState(next: boolean): void {
  if (connectedState === next) return;
  connectedState = next;
  connectionStateListeners.forEach(listener => {
    try {
      listener(next);
    } catch {
      /* keep other listeners healthy */
    }
  });
}

async function invokeJoinModuleSafe(connection: HubConnection, moduleName: string): Promise<void> {
  if (connection.state !== HubConnectionState.Connected) return;
  try {
    await connection.invoke('JoinModule', moduleName);
  } catch {
    /* user may lack permission for this specific module feed or connection closed mid-flight */
  }
}

async function rejoinTrackedModules(connection: HubConnection): Promise<void> {
  const modules = [...moduleRefCounts.keys()];
  for (const mod of modules) {
    if (sharedConnection !== connection || connection.state !== HubConnectionState.Connected) return;
    await invokeJoinModuleSafe(connection, mod);
  }
}

async function startSharedConnection(connection: HubConnection, attemptId: number): Promise<void> {
  for (let i = 0; i < START_RETRY_DELAYS_MS.length; i++) {
    if (attemptId !== activeAttemptId || sharedConnection !== connection) return;
    const delay = START_RETRY_DELAYS_MS[i];
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
      if (attemptId !== activeAttemptId || sharedConnection !== connection) return;
    }
    try {
      await ensureHubStarted(connection);
      if (attemptId !== activeAttemptId || sharedConnection !== connection) return;
      await rejoinTrackedModules(connection);
      if (attemptId !== activeAttemptId || sharedConnection !== connection) return;
      setConnectedState(true);
      return;
    } catch {
      if (attemptId === activeAttemptId && sharedConnection === connection) {
        setConnectedState(false);
      }
    }
  }
}

export function getRealtimeConnected(): boolean {
  return connectedState;
}

export function subscribeRealtimeConnectionState(listener: (connected: boolean) => void): () => void {
  connectionStateListeners.add(listener);
  return () => {
    connectionStateListeners.delete(listener);
  };
}

export function subscribeRealtimeReconnected(listener: () => void): () => void {
  reconnectedListeners.add(listener);
  return () => {
    reconnectedListeners.delete(listener);
  };
}

export async function joinRealtimeModule(module: string): Promise<void> {
  const normalized = module.trim();
  if (!normalized) return;

  moduleRefCounts.set(normalized, (moduleRefCounts.get(normalized) ?? 0) + 1);

  if (sharedConnection?.state === HubConnectionState.Connected) {
    await invokeJoinModuleSafe(sharedConnection, normalized);
    return;
  }

  if (startPromise) {
    await startPromise.catch(() => {});
  }
}

export async function leaveRealtimeModule(module: string): Promise<void> {
  const normalized = module.trim();
  if (!normalized) return;

  const next = (moduleRefCounts.get(normalized) ?? 0) - 1;
  if (next > 0) {
    moduleRefCounts.set(normalized, next);
    return;
  }

  moduleRefCounts.delete(normalized);
  if (sharedConnection?.state === HubConnectionState.Connected) {
    try {
      await sharedConnection.invoke('LeaveModule', normalized);
    } catch {
      /* server may not expose LeaveModule or connection may already be closing */
    }
  }
}

/**
 * Acquires a ref-counted shared SignalR HubConnection.
 * Starts the connection on first acquire and stops it cleanly when the final consumer releases.
 */
export function acquireRealtimeConnection(): {
  connection: HubConnection;
  release: () => void;
} {
  refCount += 1;

  if (!sharedConnection) {
    const connection = createActivityHubConnection();
    sharedConnection = connection;
    const attemptId = ++activeAttemptId;

    connection.onreconnected(async () => {
      if (sharedConnection !== connection) return;
      try {
        await rejoinTrackedModules(connection);
        if (sharedConnection === connection) {
          setConnectedState(true);
          reconnectedListeners.forEach(listener => {
            try {
              listener();
            } catch {
              /* isolate subscriber errors */
            }
          });
        }
      } catch {
        if (sharedConnection === connection) {
          setConnectedState(false);
        }
      }
    });

    connection.onreconnecting(() => {
      if (sharedConnection === connection) {
        setConnectedState(false);
      }
    });

    connection.onclose(() => {
      if (sharedConnection === connection) {
        setConnectedState(false);
      }
    });

    startPromise = startSharedConnection(connection, attemptId).finally(() => {
      if (activeAttemptId === attemptId) {
        startPromise = null;
      }
    });
  }

  const connection = sharedConnection;
  let released = false;

  const release = () => {
    if (released) return;
    released = true;

    refCount = Math.max(0, refCount - 1);
    if (refCount > 0) return;

    activeAttemptId += 1;
    const toStop = sharedConnection;
    sharedConnection = null;
    startPromise = null;
    moduleRefCounts.clear();
    setConnectedState(false);
    if (toStop) {
      void toStop.stop().catch(() => {});
    }
  };

  return { connection, release };
}
