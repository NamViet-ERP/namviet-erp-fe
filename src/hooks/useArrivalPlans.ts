import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { arrivalPlansService, type ArrivalPlansListParams } from '../services/arrivalPlansService';
import { queryKeys } from '../services/queryKeys';

export function useArrivalPlans(
  daysAhead: number | null,
  params: ArrivalPlansListParams = {},
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: queryKeys.arrivalPlans.list(daysAhead, params),
    queryFn: () => arrivalPlansService.list(daysAhead, params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
    staleTime: options?.staleTime,
  });
}
