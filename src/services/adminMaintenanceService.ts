import { apiClient } from '../lib/apiClient';

const MAINTENANCE_ENDPOINT = '/api/admin/maintenance';

export interface AdminMaintenanceStatusDto {
  enableClearAll: boolean;
}

export const adminMaintenanceService = {
  async getStatus(): Promise<AdminMaintenanceStatusDto> {
    return apiClient.get<AdminMaintenanceStatusDto>(`${MAINTENANCE_ENDPOINT}/status`);
  },
};
