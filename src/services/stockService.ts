import { apiClient, saveBlob } from '../lib/apiClient';
import type {
  CompanyStockAvailabilityApiDto,
  OpeningStockImportResultDto,
  OpeningStockPreviewResponseDto,
  StockMatrixRowApiDto,
  WarehouseProjectInventoryApiDto,
} from '../types/wms';

const ENDPOINT = '/api/stock/matrix';

export const stockService = {
  async getMatrix(): Promise<StockMatrixRowApiDto[]> {
    return apiClient.get<StockMatrixRowApiDto[]>(ENDPOINT);
  },

  async getWarehouseInventory(warehouseId: string): Promise<WarehouseProjectInventoryApiDto[]> {
    return apiClient.get<WarehouseProjectInventoryApiDto[]>(
      `/api/stock/warehouse/${encodeURIComponent(warehouseId)}`,
    );
  },

  async getCompanyAvailability(): Promise<CompanyStockAvailabilityApiDto[]> {
    return apiClient.get<CompanyStockAvailabilityApiDto[]>(
      '/api/warehouse/stock/company-availability',
    );
  },

  async downloadOpeningStockTemplate() {
    const blob = await apiClient.getBlob('/api/stock/admin/opening-balance/template');
    return saveBlob(blob, 'Mau_Nhap_Ton_Kho_Dau_Ky.xlsx');
  },

  async previewOpeningStock(file: File, projectCode?: string) {
    const formData = new FormData();
    formData.append('file', file);
    const query = projectCode ? `?projectCode=${encodeURIComponent(projectCode)}` : '';
    return apiClient.postForm<OpeningStockPreviewResponseDto>(
      `/api/stock/admin/opening-balance/preview${query}`,
      formData,
    );
  },

  async importOpeningStock(file: File, projectCode?: string) {
    const formData = new FormData();
    formData.append('file', file);
    const query = projectCode ? `?projectCode=${encodeURIComponent(projectCode)}` : '';
    return apiClient.postForm<OpeningStockImportResultDto>(
      `/api/stock/admin/opening-balance/import-excel${query}`,
      formData,
    );
  },
};
