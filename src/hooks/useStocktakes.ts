import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { stockService } from '../services/stockService';
import { stocktakesService, type CreateStocktakeDto, type UpdateStocktakeDto } from '../services/stocktakesService';
import { queryKeys } from '../services/queryKeys';
import type { Stocktake } from '../types';
import { syncEntityInCache } from './optimisticCache';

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
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache<Stocktake>(qc, {
          queryKey: queryKeys.stocktakes.all,
          detailKey: queryKeys.stocktakes.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.all });
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.detail(id) });
    },
  });
}

export function useApproveStocktake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => stocktakesService.approve(id),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<Stocktake>(qc, {
          queryKey: queryKeys.stocktakes.all,
          detailKey: queryKeys.stocktakes.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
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
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache<Stocktake>(qc, {
          queryKey: queryKeys.stocktakes.all,
          detailKey: queryKeys.stocktakes.detail(id),
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.all });
      qc.invalidateQueries({ queryKey: queryKeys.stocktakes.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}
