import { useQuery } from '@tanstack/react-query';
import {
  factoryPurchasingService,
  type FactoryProjectExportsParams,
} from '../services/factoryPurchasingService';
import { queryKeys } from '../services/queryKeys';

export function useFactorySummary(enabled = true) {
  return useQuery({
    queryKey: queryKeys.factoryPurchasing.summary,
    queryFn: () => factoryPurchasingService.getSummary(),
    enabled,
  });
}

export function useFactoryStock(enabled = true) {
  return useQuery({
    queryKey: queryKeys.factoryPurchasing.stock,
    queryFn: () => factoryPurchasingService.getStock(),
    enabled,
  });
}

export function useFactoryProjectPlanLines(
  projectCode: string | undefined,
  warehouseScope: 'factory' | 'general' = 'factory',
  enabled = true,
) {
  const trimmed = projectCode?.trim() ?? '';
  return useQuery({
    queryKey: queryKeys.factoryPurchasing.projectPlanLines(trimmed, warehouseScope),
    queryFn: () => factoryPurchasingService.getProjectPlanLines(trimmed, warehouseScope),
    enabled: Boolean(trimmed) && enabled,
  });
}

export function useFactoryProjectExports(
  params: FactoryProjectExportsParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.factoryPurchasing.projectExports(params),
    queryFn: () => factoryPurchasingService.getProjectExports(params),
    enabled,
  });
}
