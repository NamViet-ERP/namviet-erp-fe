import { apiClient } from '../lib/apiClient';
import type {
  WmsNotificationHistoryApiDto,
  WmsPendingNotificationsApiDto,
} from '../types/api/wms/opsApi';

export type {
  WmsNotificationHistoryApiDto,
  WmsNotificationItemApiDto,
  WmsPendingNotificationsApiDto,
} from '../types/api/wms/opsApi';

const ENDPOINT = '/api/warehouse/notifications';

export const notificationsService = {
  pending() {
    return apiClient.get<WmsPendingNotificationsApiDto>(`${ENDPOINT}/pending`);
  },
  history(limit = 30) {
    return apiClient.get<WmsNotificationHistoryApiDto>(`${ENDPOINT}/history`, { limit });
  },
};
