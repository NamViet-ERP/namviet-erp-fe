import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { showToast } from '../components/ui/Toast';
import { getSessionUser } from '../constants/systemUsers';
import {
  acquireRealtimeConnection,
  DATA_CHANGED_HUB_EVENT,
  isRealtimeEnabled,
  subscribeRealtimeReconnected,
  type DataChangedBatchPayload,
  type RealtimeEntityChange,
} from '../lib/activityHub';
import { getQueryKeysForRealtimeChanges } from '../lib/realtimeEntityMap';

const REALTIME_INVALIDATION_DEBOUNCE_MS = 150;

const DELETED_VOUCHER_PATH_BY_SUBTYPE: Record<string, string> = {
  import: '/warehouse/import',
  export: '/warehouse/export',
  transfer: '/warehouse/transfer',
};

export type RealtimeChangesListener = (payload: DataChangedBatchPayload) => void;

const realtimeChangeListeners = new Set<RealtimeChangesListener>();

/** Subscribe to raw `data.changed` batches emitted over SignalR. Returns an unsubscribe callback. */
export function subscribeRealtimeChanges(listener: RealtimeChangesListener): () => void {
  realtimeChangeListeners.add(listener);
  return () => {
    realtimeChangeListeners.delete(listener);
  };
}

function matchesDeletedVoucherRoute(
  subType: string | null | undefined,
  pathname: string | undefined,
): boolean {
  if (!pathname) return false;
  const normalizedPath = pathname.toLowerCase();
  const normalizedSubType = (subType ?? '').trim().toLowerCase();
  if (!normalizedSubType) {
    return Object.values(DELETED_VOUCHER_PATH_BY_SUBTYPE).some(prefix =>
      normalizedPath.startsWith(prefix),
    );
  }
  const expectedPrefix = DELETED_VOUCHER_PATH_BY_SUBTYPE[normalizedSubType];
  return expectedPrefix ? normalizedPath.startsWith(expectedPrefix) : false;
}

function notifyCrossUserDeletedVouchers(
  payload: DataChangedBatchPayload,
  currentPathname: string | undefined,
): void {
  const meId = getSessionUser()?.id?.trim().toLowerCase();
  const actorId = payload.actorUserId?.trim().toLowerCase();
  if (meId && actorId && meId === actorId) return;

  for (const c of payload.changes) {
    if (c.entityType?.trim().toLowerCase() !== 'warehousetransaction') continue;
    if (c.changeKind?.trim().toLowerCase() !== 'deleted') continue;
    if (!matchesDeletedVoucherRoute(c.subType, currentPathname)) continue;
    const code = c.entityKey?.trim();
    showToast(
      'info',
      code ? `Phiếu ${code} đã bị hủy.` : 'Một phiếu kho đã bị hủy.',
    );
  }
}

/**
 * Subscribes once at AppLayout level to `data.changed` batches over the shared SignalR connection.
 * Coalesces bursts over 150ms and invalidates mapped TanStack Query key prefixes.
 */
export function useRealtimeSync(enabled: boolean, currentPathname?: string): void {
  const queryClient = useQueryClient();
  const pathnameRef = useRef(currentPathname);

  useEffect(() => {
    pathnameRef.current = currentPathname;
  }, [currentPathname]);

  useEffect(() => {
    if (!enabled || !isRealtimeEnabled()) return;

    const { connection, release } = acquireRealtimeConnection();
    let pendingChanges: RealtimeEntityChange[] = [];
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const flushPendingInvalidations = () => {
      debounceTimer = null;
      if (pendingChanges.length === 0) return;
      const batch = pendingChanges;
      pendingChanges = [];
      const keys = getQueryKeysForRealtimeChanges(batch);
      for (const queryKey of keys) {
        void queryClient.invalidateQueries({ queryKey });
      }
    };

    const onDataChanged = (payload: DataChangedBatchPayload) => {
      if (!payload || !Array.isArray(payload.changes)) return;

      realtimeChangeListeners.forEach(listener => {
        try {
          listener(payload);
        } catch {
          /* isolate individual subscriber errors */
        }
      });

      if (payload.changes.length === 0) return;

      notifyCrossUserDeletedVouchers(payload, pathnameRef.current);

      pendingChanges.push(...payload.changes);
      if (debounceTimer !== null) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(flushPendingInvalidations, REALTIME_INVALIDATION_DEBOUNCE_MS);
    };

    connection.on(DATA_CHANGED_HUB_EVENT, onDataChanged);
    const unsubscribeReconnected = subscribeRealtimeReconnected(() => {
      void queryClient.invalidateQueries({ refetchType: 'active' });
    });

    return () => {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      pendingChanges = [];
      connection.off(DATA_CHANGED_HUB_EVENT, onDataChanged);
      unsubscribeReconnected();
      release();
    };
  }, [enabled, queryClient]);
}
