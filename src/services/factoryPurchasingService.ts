import { apiClient, saveBlob } from '../lib/apiClient';
import type {
  FactoryProjectExportsReportApiDto,
  FactoryProjectPlanLineApiDto,
  FactoryPurchasingSummaryApiDto,
  FactoryStockItemApiDto,
} from '../types/api/purchasingApi';

const ENDPOINT = '/api/purchasing/factory';

export interface FactoryProjectExportsParams {
  projectCode?: string;
  exportPurpose?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export const factoryPurchasingService = {
  async getSummary(): Promise<FactoryPurchasingSummaryApiDto> {
    return apiClient.get<FactoryPurchasingSummaryApiDto>(`${ENDPOINT}/summary`);
  },

  async getStock(): Promise<FactoryStockItemApiDto[]> {
    return apiClient.get<FactoryStockItemApiDto[]>(`${ENDPOINT}/stock`);
  },

  async getProjectPlanLines(
    projectCode: string,
    warehouseScope: 'factory' | 'general' = 'factory',
  ): Promise<FactoryProjectPlanLineApiDto[]> {
    return apiClient.get<FactoryProjectPlanLineApiDto[]>(`${ENDPOINT}/project-plan-lines`, {
      projectCode,
      warehouseScope,
    });
  },

  async getProjectExports(
    params: FactoryProjectExportsParams = {},
  ): Promise<FactoryProjectExportsReportApiDto> {
    return apiClient.get<FactoryProjectExportsReportApiDto>(`${ENDPOINT}/project-exports`, {
      projectCode: params.projectCode || undefined,
      exportPurpose: params.exportPurpose || undefined,
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
      search: params.search?.trim() || undefined,
    });
  },

  async downloadProjectExportsExcel(params: FactoryProjectExportsParams = {}): Promise<boolean> {
    const blob = await apiClient.getBlob(`${ENDPOINT}/project-exports/export`, {
      projectCode: params.projectCode || undefined,
      exportPurpose: params.exportPurpose || undefined,
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
      search: params.search?.trim() || undefined,
    });
    return saveBlob(
      blob,
      `xuat-kho-vat-tu-phu-du-an-${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  },
};
