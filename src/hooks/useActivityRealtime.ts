import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  acquireRealtimeConnection,
  ACTIVITY_HUB_EVENT,
  getRealtimeConnected,
  isRealtimeEnabled,
  joinRealtimeModule,
  leaveRealtimeModule,
  subscribeRealtimeConnectionState,
  type ActivityEventCreatedPayload,
} from '../lib/activityHub';
import { getSessionUser } from '../constants/systemUsers';
import { suppressOwnWmsBellToast } from '../lib/wms/ownWmsBellToast';
import { queryKeys } from '../services/queryKeys';

const OWN_IMPORT_BELL_ACTIONS = new Set(['import.submitted', 'import.created']);

function suppressBellToastIfOwnImport(payload: ActivityEventCreatedPayload) {
  const me = getSessionUser();
  const actorId = payload.actorUserId?.trim();
  if (!me?.id || !actorId || actorId.toLowerCase() !== me.id.toLowerCase()) return;
  if (!OWN_IMPORT_BELL_ACTIONS.has(payload.action)) return;
  suppressOwnWmsBellToast(payload.entityCode);
}

/**
 * Subscribes to SignalR activity push for a module group via the shared singleton connection.
 * On event: invalidates purchasing dashboard and WMS notifications caches.
 * Returns whether the hub is currently connected (used to pause polling).
 */
export function useActivityRealtime(module: string, enabled = true): { connected: boolean } {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const trimmedModule = module.trim();
  const active = isRealtimeEnabled() && enabled && Boolean(trimmedModule);

  useEffect(() => {
    if (!active) return;

    const { connection, release } = acquireRealtimeConnection();
    setConnected(getRealtimeConnected());
    const unsubscribeState = subscribeRealtimeConnectionState(setConnected);

    const onCreated = (payload: ActivityEventCreatedPayload) => {
      suppressBellToastIfOwnImport(payload);
      void queryClient.invalidateQueries({ queryKey: queryKeys.purchasingDashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
    };

    connection.on(ACTIVITY_HUB_EVENT, onCreated);
    void joinRealtimeModule(trimmedModule);

    return () => {
      connection.off(ACTIVITY_HUB_EVENT, onCreated);
      unsubscribeState();
      void leaveRealtimeModule(trimmedModule);
      release();
      setConnected(false);
    };
  }, [active, trimmedModule, queryClient]);

  return { connected: active && connected };
}
