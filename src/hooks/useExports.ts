import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { exportsService, type CreateExportDto, type UpdateExportDto } from '../services/exportsService';
import { queryKeys } from '../services/queryKeys';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import type { Export } from '../types';

type ExportSnapshots = Array<[readonly unknown[], Export[] | Export | undefined]>;

async function optimisticExportsMutate(
  qc: QueryClient,
  id: string,
  updater: (item: Export) => Export | null,
): Promise<{ snapshots: ExportSnapshots }> {
  await qc.cancelQueries({ queryKey: queryKeys.exports.all });
  const snapshots = qc.getQueriesData<Export[] | Export>({ queryKey: queryKeys.exports.all });
  for (const [key, data] of snapshots) {
    if (Array.isArray(data)) {
      const next = data
        .map(item => (item.id === id ? updater(item) : item))
        .filter((item): item is Export => item !== null);
      qc.setQueryData(key, next);
    } else if (data && typeof data === 'object' && 'id' in data && data.id === id) {
      const updated = updater(data);
      if (updated) {
        qc.setQueryData(key, updated);
      }
    }
  }
  return { snapshots };
}

function rollbackExportsMutate(qc: QueryClient, context?: { snapshots: ExportSnapshots }) {
  if (!context?.snapshots) return;
  for (const [key, data] of context.snapshots) {
    qc.setQueryData(key, data);
  }
}

export function useExports(params?: VoucherListParams) {
  return useQuery({
    queryKey: [...queryKeys.exports.all, params?.dateFrom ?? '', params?.dateTo ?? ''],
    queryFn: () => exportsService.list(params),
  });
}

export function useCreateExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateExportDto) => exportsService.create(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useUpdateExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateExportDto }) => exportsService.update(id, dto),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useApproveExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportsService.approve(id),
    onMutate: id => optimisticExportsMutate(qc, id, item => ({ ...item, status: 'approved' })),
    onError: (_err, _id, context) => rollbackExportsMutate(qc, context),
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.imports.all });
    },
  });
}

export function useUnapproveExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportsService.unapprove(id),
    onMutate: id => optimisticExportsMutate(qc, id, item => ({ ...item, status: 'pending' })),
    onError: (_err, _id, context) => rollbackExportsMutate(qc, context),
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
      qc.invalidateQueries({ queryKey: queryKeys.imports.all });
    },
  });
}

export function useSubmitExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportsService.submit(id),
    onMutate: id => optimisticExportsMutate(qc, id, item => ({ ...item, status: 'pending' })),
    onError: (_err, _id, context) => rollbackExportsMutate(qc, context),
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.detail(id) });
    },
  });
}

export function useDeleteExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportsService.remove(id),
    onMutate: id => optimisticExportsMutate(qc, id, () => null),
    onError: (_err, _id, context) => rollbackExportsMutate(qc, context),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}
