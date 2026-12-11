import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { queryKeys } from '../services/queryKeys';
import {
  supplierPriceBookService,
  type CreateSupplierPriceEntryRequest,
  type SupplierPriceBookListParams,
  type SupplierPriceBookListResponseDto,
  type SupplierPriceBookSettingsDto,
  type SupplierPriceBookSummaryDto,
  type SupplierPriceEntryDto,
  type SupplierPriceImportCommitRequest,
  type UpdateSupplierPriceBookSettingsRequest,
  type UpdateSupplierPriceEntryRequest,
} from '../services/supplierPriceBookService';

type QuerySnapshots = Array<[readonly unknown[], unknown]>;

const LIST_QUERY_PREFIX = ['supplierPriceBook', 'list'] as const;

function restoreSnapshots(queryClient: QueryClient, snapshots?: QuerySnapshots) {
  snapshots?.forEach(([queryKey, data]) => {
    queryClient.setQueryData(queryKey, data);
  });
}

function statusToSummaryKey(status: string): keyof SupplierPriceBookSummaryDto | null {
  switch (status) {
    case 'Active':
      return 'active';
    case 'Pending':
      return 'pending';
    case 'Rejected':
      return 'rejected';
    case 'Superseded':
      return 'superseded';
    case 'Expired':
      return 'expired';
    default:
      return null;
  }
}

function updateSummaryForTransition(
  summary: SupplierPriceBookSummaryDto,
  oldStatus: string,
  newStatus: string | null,
): SupplierPriceBookSummaryDto {
  const next = { ...summary };
  const oldKey = statusToSummaryKey(oldStatus);
  if (oldKey) {
    next[oldKey] = Math.max(0, next[oldKey] - 1);
  }
  if (newStatus === null) {
    next.total = Math.max(0, next.total - 1);
  } else {
    const newKey = statusToSummaryKey(newStatus);
    if (newKey) {
      next[newKey] = next[newKey] + 1;
    }
  }
  return next;
}

function applyOptimisticEntryUpdate(
  queryClient: QueryClient,
  id: string,
  newStatus: string | null,
  patch?: Partial<SupplierPriceEntryDto>,
) {
  queryClient.setQueriesData<SupplierPriceBookListResponseDto>(
    { queryKey: LIST_QUERY_PREFIX },
    old => {
      if (!old) return old;
      const target = old.items.find(item => item.id === id);
      if (!target) return old;

      const items =
        newStatus === null
          ? old.items.filter(item => item.id !== id)
          : old.items.map(item =>
              item.id === id ? { ...item, status: newStatus, ...patch } : item,
            );

      const summary =
        target.status === newStatus
          ? old.summary
          : updateSummaryForTransition(old.summary, target.status, newStatus);

      return { ...old, items, summary };
    },
  );
}

export function useSupplierPriceBookList(
  params: SupplierPriceBookListParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.list(params),
    queryFn: () => supplierPriceBookService.list(params),
    enabled,
  });
}

export function useSupplierPriceHistory(
  materialCode: string,
  supplierId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.history(materialCode, supplierId),
    queryFn: () => supplierPriceBookService.history(materialCode, supplierId),
    enabled: enabled && Boolean(materialCode.trim()),
  });
}

export function useSupplierPriceSuggest(
  materialCode: string,
  supplierId?: number | null,
  asOfDate?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.suggest(materialCode, supplierId, asOfDate),
    queryFn: () => supplierPriceBookService.suggest(materialCode, supplierId, asOfDate),
    enabled: enabled && Boolean(materialCode.trim()),
  });
}

export function useLatestPurchaseSuggestion(
  materialCode: string,
  supplierId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.latestPurchase(materialCode, supplierId),
    queryFn: () => supplierPriceBookService.getLatestPurchase(materialCode, supplierId),
    enabled: enabled && Boolean(materialCode.trim()),
  });
}

export function useCreateSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSupplierPriceEntryRequest) => supplierPriceBookService.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useUpdateSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSupplierPriceEntryRequest }) =>
      supplierPriceBookService.update(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useApproveSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supplierPriceBookService.approve(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.supplierPriceBook.all });
      const snapshots = queryClient.getQueriesData({ queryKey: LIST_QUERY_PREFIX });
      applyOptimisticEntryUpdate(queryClient, id, 'Active');
      return { snapshots };
    },
    onError: (_err, _id, context) => {
      restoreSnapshots(queryClient, context?.snapshots);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useRejectSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rejectReason }: { id: string; rejectReason: string }) =>
      supplierPriceBookService.reject(id, { rejectReason }),
    onMutate: async ({ id, rejectReason }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.supplierPriceBook.all });
      const snapshots = queryClient.getQueriesData({ queryKey: LIST_QUERY_PREFIX });
      applyOptimisticEntryUpdate(queryClient, id, 'Rejected', { rejectReason });
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(queryClient, context?.snapshots);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useDeactivateSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supplierPriceBookService.deactivate(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.supplierPriceBook.all });
      const snapshots = queryClient.getQueriesData({ queryKey: LIST_QUERY_PREFIX });
      applyOptimisticEntryUpdate(queryClient, id, 'Superseded');
      return { snapshots };
    },
    onError: (_err, _id, context) => {
      restoreSnapshots(queryClient, context?.snapshots);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useDeleteSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supplierPriceBookService.remove(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.supplierPriceBook.all });
      const snapshots = queryClient.getQueriesData({ queryKey: LIST_QUERY_PREFIX });
      applyOptimisticEntryUpdate(queryClient, id, null);
      return { snapshots };
    },
    onError: (_err, _id, context) => {
      restoreSnapshots(queryClient, context?.snapshots);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useCommitSupplierPriceImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SupplierPriceImportCommitRequest) => supplierPriceBookService.commitImport(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useSupplierPriceBookSettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.settings,
    queryFn: () => supplierPriceBookService.getSettings(),
    enabled,
  });
}

export function useUpdateSupplierPriceBookSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateSupplierPriceBookSettingsRequest) =>
      supplierPriceBookService.updateSettings(body),
    onMutate: async (body: UpdateSupplierPriceBookSettingsRequest) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.supplierPriceBook.settings });
      const previous = queryClient.getQueryData<SupplierPriceBookSettingsDto>(
        queryKeys.supplierPriceBook.settings,
      );
      queryClient.setQueryData<SupplierPriceBookSettingsDto>(
        queryKeys.supplierPriceBook.settings,
        body,
      );
      return { previous };
    },
    onError: (_err, _body, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(queryKeys.supplierPriceBook.settings, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.settings });
    },
  });
}
