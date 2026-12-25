import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { stockService } from '../services/stockService';
import { stocktakesService, type CreateStocktakeDto, type UpdateStocktakeDto } from '../services/stocktakesService';
import { queryKeys } from '../services/queryKeys';
import type { Stocktake } from '../types';
import {
  optimisticPatchCollection,
  rollbackOptimisticCollection,
  syncEntityInCache,
} from './optimisticCache';

function patchStocktakeFromDto(item: Stocktake, dto: UpdateStocktakeDto): Stocktake {
  return {
    ...item,
    ...(dto.isFrozen !== undefined ? { isFrozen: dto.isFrozen } : {}),
    ...(dto.status !== undefined ? { status: dto.status } : {}),
    ...(dto.condition !== undefined ? { condition: dto.condition } : {}),
    ...(dto.note !== undefined ? { note: dto.note } : {}),
    ...(dto.items !== undefined ? { items: dto.items } : {}),
  };
}

export function useStocktakes() {
  return useQuery({
    queryKey: queryKeys.stocktakes.all,
    queryFn: () => stocktakesService.list(),
    placeholderData: keepPreviousData,
  });
}

export function useWarehouseInventory(warehouseId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.stock.warehouseInventory(warehouseId ?? ''),
    queryFn: () => stockService.getWarehouseInventory(warehouseId as string),
    enabled: Boolean(warehouseId),
  });
}

export function useCreateStocktake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateStocktakeDto) => stocktakesService.create(dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.stocktakes.all }),
  });
}

export function useUpdateStocktake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateStocktakeDto }) => stocktakesService.update(id, dto),
    onMutate: ({ id, dto }) =>
      optimisticPatchCollection<Stocktake>(qc, {
        queryKey: queryKeys.stocktakes.all,
        matchesItem: item => item.id === id,
        updater: item => patchStocktakeFromDto(item, dto),
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.stocktakes.all,
          detailKey: queryKeys.stocktakes.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.all });
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.detail(id) });
    },
  });
}

export function useApproveStocktake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => stocktakesService.approve(id),
    onMutate: id =>
      optimisticPatchCollection<Stocktake>(qc, {
        queryKey: queryKeys.stocktakes.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'approved', isFrozen: false }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.stocktakes.all,
          detailKey: queryKeys.stocktakes.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.all });
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useUnapproveStocktake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => stocktakesService.unapprove(id),
    onMutate: id =>
      optimisticPatchCollection<Stocktake>(qc, {
        queryKey: queryKeys.stocktakes.all,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.stocktakes.all,
          detailKey: queryKeys.stocktakes.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.all });
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}
