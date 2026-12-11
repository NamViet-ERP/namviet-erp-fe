import { apiClient, saveBlob } from '../lib/apiClient';
import type { ClearAllResultDto } from '../types/wms';

export type SupplierPriceStatus =
  | 'Active'
  | 'Pending'
  | 'Rejected'
  | 'Superseded'
  | 'Expired';

export interface SupplierPriceEntryDto {
  id: string;
  materialCode: string;
  materialName: string;
  supplierId: number | null;
  supplierName: string | null;
  unit: string;
  kgPerUnit: number | null;
  unitPrice: number;
  currency: string;
  vatIncluded: boolean;
  vatRate: number | null;
  minQty: number | null;
  leadTimeDays: number | null;
  validFrom: string;
  validTo: string | null;
  imageUrl?: string | null;
  status: SupplierPriceStatus | string;
  source: string;
  note: string | null;
  rejectReason: string | null;
  priceDeviationReason: string | null;
  createdById: string;
  createdByName: string;
  approvedById: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPriceBookSummaryDto {
  total: number;
  active: number;
  pending: number;
  rejected: number;
  superseded: number;
  expired: number;
}

export interface SupplierPriceBookListResponseDto {
  items: SupplierPriceEntryDto[];
  summary: SupplierPriceBookSummaryDto;
}

export interface SupplierPriceBookListParams {
  supplierId?: number;
  categoryId?: number;
  search?: string;
  status?: string;
  includeHistory?: boolean;
}

export interface CreateSupplierPriceEntryRequest {
  materialCode: string;
  supplierId?: number | null;
  unit?: string | null;
  kgPerUnit?: number | null;
  unitPrice: number;
  currency?: string;
  vatIncluded?: boolean;
  vatRate?: number | null;
  minQty?: number | null;
  leadTimeDays?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  imageUrl?: string | null;
  source?: string;
  note?: string | null;
  priceDeviationReason?: string | null;
  autoApprove?: boolean;
}

export interface RejectSupplierPriceEntryRequest {
  rejectReason: string;
}

export interface UpdateSupplierPriceEntryRequest {
  supplierId?: number | null;
  unit?: string | null;
  kgPerUnit?: number | null;
  unitPrice: number;
  currency?: string;
  vatIncluded?: boolean;
  vatRate?: number | null;
  minQty?: number | null;
  leadTimeDays?: number | null;
  validFrom: string;
  validTo?: string | null;
  imageUrl?: string | null;
  note?: string | null;
  priceDeviationReason?: string | null;
}

export interface SupplierPriceBookSettingsDto {
  deviationThresholdPercent: number;
  expiringSoonDays: number;
  requireDeviationReason: boolean;
  blockExpiredOnPo: boolean;
}

export type UpdateSupplierPriceBookSettingsRequest = SupplierPriceBookSettingsDto;

export interface LatestPurchaseSuggestionDto {
  found: boolean;
  unitPrice: number | null;
  supplierId: number | null;
  supplierName: string | null;
  unit: string | null;
  kgPerUnit: number | null;
  purchaseDate: string | null;
  referenceCode: string | null;
  sourceKind: string | null;
}

export interface SupplierPriceImportPreviewRowDto {
  rowIndex: number;
  materialCode: string;
  materialName: string | null;
  supplierId: number | null;
  supplierCode: string | null;
  supplierName: string | null;
  unit: string;
  kgPerUnit: number | null;
  unitPrice: number;
  currency: string;
  vatIncluded: boolean;
  vatRate: number | null;
  minQty: number | null;
  leadTimeDays: number | null;
  validFrom: string | null;
  validTo: string | null;
  note: string | null;
  isValid: boolean;
  errors: string[];
  hasPriceDeviationWarning: boolean;
  deviationPct: number | null;
  warningMessage: string | null;
  priceDeviationReason: string | null;
}

export interface SupplierPriceImportPreviewResponseDto {
  totalRows: number;
  validRows: number;
  errorRows: number;
  warningRows: number;
  rows: SupplierPriceImportPreviewRowDto[];
}

export interface SupplierPriceImportCommitRowRequest {
  materialCode: string;
  supplierId?: number | null;
  unit?: string | null;
  kgPerUnit?: number | null;
  unitPrice: number;
  currency?: string;
  vatIncluded: boolean;
  vatRate?: number | null;
  minQty?: number | null;
  leadTimeDays?: number | null;
  validFrom: string;
  validTo?: string | null;
  imageUrl?: string | null;
  note?: string | null;
  priceDeviationReason?: string | null;
}

export interface SupplierPriceImportCommitRequest {
  rows: SupplierPriceImportCommitRowRequest[];
}

export interface SupplierPriceImportCommitResultDto {
  totalRows: number;
  insertedCount: number;
  skippedCount: number;
  failedCount: number;
  errors: string[];
  insertedItems: SupplierPriceEntryDto[];
}

const ENDPOINT = '/api/suppliers/price-book';

export const supplierPriceBookService = {
  list(params: SupplierPriceBookListParams = {}) {
    return apiClient.get<SupplierPriceBookListResponseDto>(ENDPOINT, {
      supplierId: params.supplierId ?? undefined,
      categoryId: params.categoryId ?? undefined,
      search: params.search?.trim() || undefined,
      status: params.status || undefined,
      includeHistory: params.includeHistory ?? false,
    });
  },

  history(materialCode: string, supplierId?: number | null) {
    return apiClient.get<SupplierPriceEntryDto[]>(`${ENDPOINT}/history`, {
      materialCode,
      supplierId: supplierId ?? undefined,
    });
  },

  suggest(materialCode: string, supplierId?: number | null, asOfDate?: string) {
    return apiClient.get<SupplierPriceEntryDto[]>(`${ENDPOINT}/suggest`, {
      materialCode,
      supplierId: supplierId ?? undefined,
      asOfDate: asOfDate || undefined,
    });
  },

  getLatestPurchase(materialCode: string, supplierId?: number | null) {
    return apiClient.get<LatestPurchaseSuggestionDto>(`${ENDPOINT}/latest-purchase`, {
      materialCode,
      supplierId: supplierId ?? undefined,
    });
  },

  create(body: CreateSupplierPriceEntryRequest) {
    return apiClient.post<SupplierPriceEntryDto>(ENDPOINT, body);
  },

  update(id: string, body: UpdateSupplierPriceEntryRequest) {
    return apiClient.put<SupplierPriceEntryDto>(`${ENDPOINT}/${encodeURIComponent(id)}`, body);
  },

  approve(id: string) {
    return apiClient.post<SupplierPriceEntryDto>(`${ENDPOINT}/${encodeURIComponent(id)}/approve`);
  },

  reject(id: string, body: RejectSupplierPriceEntryRequest) {
    return apiClient.post<SupplierPriceEntryDto>(`${ENDPOINT}/${encodeURIComponent(id)}/reject`, body);
  },

  deactivate(id: string) {
    return apiClient.post<SupplierPriceEntryDto>(`${ENDPOINT}/${encodeURIComponent(id)}/deactivate`);
  },

  remove(id: string) {
    return apiClient.delete<void>(`${ENDPOINT}/${encodeURIComponent(id)}`);
  },

  async exportExcel(params: SupplierPriceBookListParams = {}) {
    const blob = await apiClient.getBlob(`${ENDPOINT}/export`, {
      supplierId: params.supplierId ?? undefined,
      categoryId: params.categoryId ?? undefined,
      search: params.search?.trim() || undefined,
      status: params.status || undefined,
      includeHistory: params.includeHistory ?? false,
    });
    return saveBlob(blob, 'Bao_Cao_So_Gia_NCC.xlsx');
  },

  getSettings() {
    return apiClient.get<SupplierPriceBookSettingsDto>(`${ENDPOINT}/settings`);
  },

  updateSettings(body: UpdateSupplierPriceBookSettingsRequest) {
    return apiClient.put<SupplierPriceBookSettingsDto>(`${ENDPOINT}/settings`, body);
  },

  async downloadImportTemplate() {
    const blob = await apiClient.getBlob(`${ENDPOINT}/import-template`);
    return saveBlob(blob, 'Mau_Bang_Gia_NCC.xlsx');
  },

  previewImport(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.postForm<SupplierPriceImportPreviewResponseDto>(`${ENDPOINT}/import-preview`, formData);
  },

  commitImport(body: SupplierPriceImportCommitRequest) {
    return apiClient.post<SupplierPriceImportCommitResultDto>(`${ENDPOINT}/import-commit`, body);
  },

  clearAll(): Promise<ClearAllResultDto> {
    return apiClient.delete<ClearAllResultDto>(`${ENDPOINT}/clear-all`);
  },

  uploadImage(file: File, materialCode?: string): Promise<{ imageUrl: string; storageKey: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (materialCode?.trim()) {
      formData.append('materialCode', materialCode.trim());
    }
    return apiClient.postForm<{ imageUrl: string; storageKey: string }>(`${ENDPOINT}/upload-image`, formData);
  },
};
