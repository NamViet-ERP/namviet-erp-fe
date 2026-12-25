import type { QueryClient, QueryKey } from '@tanstack/react-query';

export interface OptimisticCollectionContext {
  snapshots: Array<[readonly unknown[], unknown]>;
}

export interface PatchCollectionOptions<T> {
  /** Base queryKey prefix to cancel, snapshot, and update. */
  queryKey: QueryKey;
  /** Optional predicate on queryKey to exclude non-list/detail subresources (e.g. previews, returnable). */
  includeQueryKey?: (key: readonly unknown[]) => boolean;
  /** Matches the target item in array/paged lists or standalone detail cache. */
  matchesItem: (item: T) => boolean;
  /** Returns patched item, or `null` to remove the item from array/paged lists. */
  updater: (item: T) => T | null;
}

export interface SyncEntityOptions<T> {
  queryKey: QueryKey;
  detailKey?: QueryKey;
  includeQueryKey?: (key: readonly unknown[]) => boolean;
  matchesItem: (item: T) => boolean;
  entity: T;
}

interface PagedCollection<T> {
  items: T[];
  totalCount?: number;
}

function isPagedCollection<T>(value: unknown): value is PagedCollection<T> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  if (!('items' in value) || !Array.isArray((value as { items: unknown }).items)) return false;
  return 'totalCount' in value || 'page' in value || 'totalPages' in value;
}

function isEntityRecord<T>(value: unknown, matchesItem: (item: T) => boolean): value is T {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || isPagedCollection(value)) {
    return false;
  }
  return matchesItem(value as T);
}

function patchCollectionValue<T>(
  data: unknown,
  matchesItem: (item: T) => boolean,
  updater: (item: T) => T | null,
): { changed: boolean; next: unknown } {
  if (Array.isArray(data)) {
    let changed = false;
    const next: T[] = [];
    for (const entry of data) {
      if (entry && typeof entry === 'object' && matchesItem(entry as T)) {
        changed = true;
        const updated = updater(entry as T);
        if (updated !== null) next.push(updated);
      } else {
        next.push(entry as T);
      }
    }
    return { changed, next };
  }

  if (isPagedCollection<T>(data)) {
    let changed = false;
    const nextItems: T[] = [];
    let removedCount = 0;
    for (const entry of data.items) {
      if (entry && typeof entry === 'object' && matchesItem(entry)) {
        changed = true;
        const updated = updater(entry);
        if (updated !== null) nextItems.push(updated);
        else removedCount += 1;
      } else {
        nextItems.push(entry);
      }
    }
    if (!changed) return { changed: false, next: data };
    return {
      changed: true,
      next: {
        ...data,
        items: nextItems,
        ...(removedCount > 0 && typeof data.totalCount === 'number'
          ? { totalCount: Math.max(0, data.totalCount - removedCount) }
          : {}),
      },
    };
  }

  if (isEntityRecord<T>(data, matchesItem)) {
    const updated = updater(data);
    if (updated === null) return { changed: false, next: data };
    return { changed: true, next: updated };
  }

  return { changed: false, next: data };
}

/**
 * Cancels matching queries, snapshots their previous values, and applies an optimistic
 * patch across array lists, paged `{ items }` responses, and standalone detail caches.
 */
export async function optimisticPatchCollection<T>(
  qc: QueryClient,
  options: PatchCollectionOptions<T>,
): Promise<OptimisticCollectionContext> {
  const { queryKey, includeQueryKey, matchesItem, updater } = options;
  const predicate = includeQueryKey
    ? (q: { queryKey: readonly unknown[] }) => includeQueryKey(q.queryKey)
    : undefined;

  await qc.cancelQueries({ queryKey, predicate });
  const rawEntries = qc.getQueriesData({ queryKey, predicate });
  const snapshots: Array<[readonly unknown[], unknown]> = [];

  for (const [key, data] of rawEntries) {
    if (data === undefined) continue;
    const result = patchCollectionValue(data, matchesItem, updater);
    if (result.changed) {
      snapshots.push([key, data]);
      qc.setQueryData(key, result.next);
    } else if (Array.isArray(data) || isPagedCollection(data)) {
      snapshots.push([key, data]);
    }
  }

  return { snapshots };
}

/** Restores all snapshotted query entries captured by `optimisticPatchCollection`. */
export function rollbackOptimisticCollection(
  qc: QueryClient,
  context?: OptimisticCollectionContext,
): void {
  if (!context?.snapshots) return;
  for (const [key, data] of context.snapshots) {
    qc.setQueryData(key, data);
  }
}

/** Replaces matching entries with the authoritative server payload across detail and list caches. */
export function syncEntityInCache<T>(
  qc: QueryClient,
  options: SyncEntityOptions<T>,
): void {
  const { queryKey, detailKey, includeQueryKey, matchesItem, entity } = options;
  const predicate = includeQueryKey
    ? (q: { queryKey: readonly unknown[] }) => includeQueryKey(q.queryKey)
    : undefined;

  if (detailKey) {
    qc.setQueryData(detailKey, entity);
  }

  for (const [key, data] of qc.getQueriesData({ queryKey, predicate })) {
    if (data === undefined) continue;
    const result = patchCollectionValue(data, matchesItem, () => entity);
    if (result.changed) {
      qc.setQueryData(key, result.next);
    }
  }
}
