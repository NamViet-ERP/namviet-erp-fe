import { apiClient } from '../lib/apiClient';
import type {
  FactoryProjectPlanLineApiDto,
  FactoryPurchasingSummaryApiDto,
  FactoryStockItemApiDto,
} from '../types/api/purchasingApi';

const ENDPOINT = '/api/purchasing/factory';

export const factoryPurchasingService = {
  async getSummary(): Promise<FactoryPurchasingSummaryApiDto> {
    return apiClient.get<FactoryPurchasingSummaryApiDto>(`${ENDPOINT}/summary`);
  },

  async getStock(): Promise<FactoryStockItemApiDto[]> {
    return apiClient.get<FactoryStockItemApiDto[]>(`${ENDPOINT}/stock`);
  },

  async getProjectPlanLines(projectCode: string): Promise<FactoryProjectPlanLineApiDto[]> {
    return apiClient.get<FactoryProjectPlanLineApiDto[]>(`${ENDPOINT}/project-plan-lines`, {
      projectCode,
    });
  },
};
