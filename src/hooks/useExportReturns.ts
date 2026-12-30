import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  exportReturnsService,
  type CreateExportReturnDto,
} from '../services/exportReturnsService';
import { queryKeys } from '../services/queryKeys';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import type { ExportReturn } from '../types';
import { syncEntityInCache } from './optimisticCache';

const isExportReturnCacheKey = (key: readonly unknown[]) => key[1] !== 'returnable';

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
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache<ExportReturn>(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<ExportReturn>(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<ExportReturn>(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<ExportReturn>(qc, {
          queryKey: queryKeys.exportReturns.all,
          detailKey: queryKeys.exportReturns.detail(id),
          includeQueryKey: isExportReturnCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
      qc.invalidateQueries({ queryKey: queryKeys.exportReturns.detail(id) });
    },
  });
}
