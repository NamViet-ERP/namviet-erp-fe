import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { exportsService, type CreateExportDto, type UpdateExportDto } from '../services/exportsService';
import { queryKeys } from '../services/queryKeys';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import type { Export } from '../types';
import { syncEntityInCache } from './optimisticCache';

export function useExports(params?: VoucherListParams) {
  return useQuery({
    queryKey: [...queryKeys.exports.all, params?.dateFrom ?? '', params?.dateTo ?? ''],
    queryFn: () => exportsService.list(params),
    placeholderData: keepPreviousData,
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
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache<Export>(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<Export>(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<Export>(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<Export>(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.detail(id) });
    },
  });
}

export function useDeleteExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => exportsService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}
