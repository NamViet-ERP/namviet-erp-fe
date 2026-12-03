import { useQuery } from '@tanstack/react-query';
import { factoryPurchasingService } from '../services/factoryPurchasingService';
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

export function useFactoryProjectPlanLines(projectCode: string | undefined, enabled = true) {
  const trimmed = projectCode?.trim() ?? '';
  return useQuery({
    queryKey: queryKeys.factoryPurchasing.projectPlanLines(trimmed),
    queryFn: () => factoryPurchasingService.getProjectPlanLines(trimmed),
    enabled: Boolean(trimmed) && enabled,
  });
}
