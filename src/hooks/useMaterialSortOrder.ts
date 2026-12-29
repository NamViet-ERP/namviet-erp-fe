import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  materialSortOrderService,
  type MaterialSortOrderRuleDto,
} from '../services/materialSortOrderService';
import { queryKeys } from '../services/queryKeys';

export const MATERIAL_SORT_ORDER_INVALIDATION_KEYS = [
  queryKeys.materials.all,
  queryKeys.stock.matrix,
  queryKeys.stock.companyAvailability,
  queryKeys.projects.all,
  queryKeys.purchasePlans.all,
  queryKeys.purchaseOrders.all,
  queryKeys.purchaseEstimates.all,
  queryKeys.purchasePriceBook.all,
  queryKeys.supplierPriceBook.all,
  queryKeys.supplierPriceHistory.all,
  queryKeys.imports.all,
  queryKeys.exports.all,
  queryKeys.transfers.all,
  queryKeys.exportReturns.all,
  queryKeys.defects.all,
  queryKeys.stocktakes.all,
  queryKeys.wmsReports.all,
  queryKeys.arrivalPlans.all,
  queryKeys.factoryPurchasing.all,
] as const;

export function useMaterialSortOrder() {
  return useQuery({
    queryKey: queryKeys.materialSortOrder.all,
    queryFn: () => materialSortOrderService.get(),
    staleTime: 30_000,
  });
}

export function useSaveMaterialSortOrder() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (rules: readonly MaterialSortOrderRuleDto[]) =>
      materialSortOrderService.update(rules),
    onSuccess: updated => {
      qc.setQueryData(queryKeys.materialSortOrder.all, updated);
      void qc.invalidateQueries({ queryKey: queryKeys.materialSortOrder.all });
      for (const queryKey of MATERIAL_SORT_ORDER_INVALIDATION_KEYS) {
        void qc.invalidateQueries({ queryKey });
      }
    },
  });
}

export function useScanMaterialSortPrefixes() {
  return useMutation({
    mutationFn: () => materialSortOrderService.scanPrefixes(),
  });
}
