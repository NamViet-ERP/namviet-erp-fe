import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  exportReturnsService,
  type CreateExportReturnDto,
} from '../services/exportReturnsService';
import { queryKeys } from '../services/queryKeys';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import type { ExportReturn } from '../types';
import {
  optimisticPatchCollection,
  rollbackOptimisticCollection,
  syncEntityInCache,
} from './optimisticCache';

const isExportReturnCacheKey = (key: readonly unknown[]) => key[1] !== 'returnable';

function patchExportReturnFromDto(item: ExportReturn, dto: CreateExportReturnDto): ExportReturn {
  return {
    ...item,
    ...(dto.note !== undefined ? { note: dto.note } : {}),
    ...(dto.project !== undefined ? { project: dto.project } : {}),
    ...(dto.sourceExportId !== undefined ? { sourceExportId: dto.sourceExportId } : {}),
    ...(dto.items !== undefined ? { items: dto.items } : {}),
    ...(dto.status !== undefined ? { status: dto.status } : {}),
  };
}

export function useExportReturns(params?: VoucherListParams) {
  return useQuery({
    queryKey: [...queryKeys.exportReturns.all, params?.dateFrom ?? '', params?.dateTo ?? ''],
    queryFn: () => exportReturnsService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useReturnableExports(projectCode: string | undefined, excludeReturnId?: string) {
  return useQuery({
    queryKey: queryKeys.exportReturns.returnableExports(projectCode ?? '', excludeReturnId),
    queryFn: () => exportReturnsService.listReturnableExports(projectCode as string, excludeReturnId),
    enabled: Boolean(projectCode),
  });
}

export function useReturnableLines(sourceExportId: string | undefined, excludeReturnId?: string) {
  return useQuery({
    queryKey: queryKeys.exportReturns.returnableLines(sourceExportId ?? '', excludeReturnId),
    queryFn: () => exportReturnsService.getReturnableLines(sourceExportId as string, excludeReturnId),
    enabled: Boolean(sourceExportId),
  });
}

export function useCreateExportReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateExportReturnDto) => exportReturnsService.create(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.returnable });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useUpdateExportReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: CreateExportReturnDto }) =>
      exportReturnsService.update(id, dto),
    onMutate: ({ id, dto }) =>
      optimisticPatchCollection<ExportReturn>(qc, {
        queryKey: queryKeys.exportReturns.all,
        includeQueryKey: isExportReturnCacheKey,
        matchesItem: item => item.id === id,
        updater: item => patchExportReturnFromDto(item, dto),
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.returnable });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useApproveExportReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportReturnsService.approve(id),
    onMutate: id =>
      optimisticPatchCollection<ExportReturn>(qc, {
        queryKey: queryKeys.exportReturns.all,
        includeQueryKey: isExportReturnCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'approved' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.returnable });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useUnapproveExportReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportReturnsService.unapprove(id),
    onMutate: id =>
      optimisticPatchCollection<ExportReturn>(qc, {
        queryKey: queryKeys.exportReturns.all,
        includeQueryKey: isExportReturnCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending', approvedBy: '', approvedAt: undefined }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.returnable });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

export function useSubmitExportReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportReturnsService.submit(id),
    onMutate: id =>
      optimisticPatchCollection<ExportReturn>(qc, {
        queryKey: queryKeys.exportReturns.all,
        includeQueryKey: isExportReturnCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.detail(id) });
    },
  });
}
