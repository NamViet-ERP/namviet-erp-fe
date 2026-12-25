import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transfersService, type CreateTransferDto, type UpdateTransferDto } from '../services/transfersService';
import { queryKeys } from '../services/queryKeys';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import type { Transfer } from '../types';
import {
  optimisticPatchCollection,
  rollbackOptimisticCollection,
  syncEntityInCache,
} from './optimisticCache';

function patchTransferFromDto(item: Transfer, dto: UpdateTransferDto): Transfer {
  return {
    ...item,
    ...(dto.note !== undefined ? { note: dto.note } : {}),
    ...(dto.project !== undefined ? { project: dto.project } : {}),
    ...(dto.toProject !== undefined ? { toProject: dto.toProject } : {}),
    ...(dto.exportPurpose !== undefined ? { exportPurpose: dto.exportPurpose } : {}),
    ...(dto.items !== undefined ? { items: dto.items } : {}),
    ...(dto.status !== undefined ? { status: dto.status } : {}),
  };
}

export function useTransfers(params?: VoucherListParams) {
  return useQuery({
    queryKey: [...queryKeys.transfers.all, params?.dateFrom ?? '', params?.dateTo ?? ''],
    queryFn: () => transfersService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateTransferDto) => transfersService.create(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.transfers.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.stock.companyAvailability });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

export function useUpdateTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateTransferDto }) => transfersService.update(id, dto),
    onMutate: ({ id, dto }) =>
      optimisticPatchCollection<Transfer>(qc, {
        queryKey: queryKeys.transfers.all,
        matchesItem: item => item.id === id,
        updater: item => patchTransferFromDto(item, dto),
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.transfers.all,
          detailKey: queryKeys.transfers.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.transfers.all });
      qc.invalidateQueries({ queryKey: queryKeys.transfers.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.stock.companyAvailability });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

export function useApproveTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => transfersService.approve(id),
    onMutate: id =>
      optimisticPatchCollection<Transfer>(qc, {
        queryKey: queryKeys.transfers.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'approved' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.transfers.all,
          detailKey: queryKeys.transfers.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.transfers.all });
      qc.invalidateQueries({ queryKey: queryKeys.transfers.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.stock.companyAvailability });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
    },
  });
}

export function useUnapproveTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => transfersService.unapprove(id),
    onMutate: id =>
      optimisticPatchCollection<Transfer>(qc, {
        queryKey: queryKeys.transfers.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending', approvedBy: '', approvedAt: undefined }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.transfers.all,
          detailKey: queryKeys.transfers.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.transfers.all });
      qc.invalidateQueries({ queryKey: queryKeys.transfers.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.stock.companyAvailability });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
    },
  });
}

export function useSubmitTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => transfersService.submit(id),
    onMutate: id =>
      optimisticPatchCollection<Transfer>(qc, {
        queryKey: queryKeys.transfers.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.transfers.all,
          detailKey: queryKeys.transfers.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.transfers.all });
      qc.invalidateQueries({ queryKey: queryKeys.transfers.detail(id) });
    },
  });
}
