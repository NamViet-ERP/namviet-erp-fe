import { useQuery } from '@tanstack/react-query';
import { notificationsService } from '../services/notificationsService';
import { queryKeys } from '../services/queryKeys';

export function useWmsNotifications() {
  return useQuery({
    queryKey: queryKeys.wmsNotifications.pending,
    queryFn: () => notificationsService.pending(),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}

export function useWmsNotificationHistory(enabled: boolean, limit = 30) {
  return useQuery({
    queryKey: queryKeys.wmsNotifications.history(limit),
    queryFn: () => notificationsService.history(limit),
    enabled,
    staleTime: 10_000,
  });
}
