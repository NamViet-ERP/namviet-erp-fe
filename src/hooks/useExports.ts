import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { exportsService, type CreateExportDto, type UpdateExportDto } from '../services/exportsService';
import { queryKeys } from '../services/queryKeys';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import type { Export } from '../types';
import {
  optimisticPatchCollection,
  rollbackOptimisticCollection,
  syncEntityInCache,
} from './optimisticCache';

function patchExportFromDto(item: Export, dto: UpdateExportDto): Export {
  return {
    ...item,
    ...(dto.note !== undefined ? { note: dto.note } : {}),
    ...(dto.project !== undefined ? { project: dto.project } : {}),
    ...(dto.items !== undefined ? { items: dto.items } : {}),
    ...(dto.status !== undefined ? { status: dto.status } : {}),
    ...(dto.soCode !== undefined ? { soCode: dto.soCode } : {}),
    ...(dto.customer !== undefined ? { customer: dto.customer } : {}),
  };
}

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
    onMutate: ({ id, dto }) =>
      optimisticPatchCollection<Export>(qc, {
        queryKey: queryKeys.exports.all,
        matchesItem: item => item.id === id,
        updater: item => patchExportFromDto(item, dto),
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, { id }) => {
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
    onMutate: id =>
      optimisticPatchCollection<Export>(qc, {
        queryKey: queryKeys.exports.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'approved' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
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
    onMutate: id =>
      optimisticPatchCollection<Export>(qc, {
        queryKey: queryKeys.exports.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending', approvedBy: undefined, approvedAt: undefined }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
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
    onMutate: id =>
      optimisticPatchCollection<Export>(qc, {
        queryKey: queryKeys.exports.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.exports.all,
          detailKey: queryKeys.exports.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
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
    onMutate: id =>
      optimisticPatchCollection<Export>(qc, {
        queryKey: queryKeys.exports.all,
        matchesItem: item => item.id === id,
        updater: () => null,
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}
