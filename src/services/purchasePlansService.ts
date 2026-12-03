import { apiClient } from '../lib/apiClient';
import type { ClearAllResultDto } from '../types/wms';
import type {
  CreatePurchasePlanRequest,
  PurchasePlanDetailApiDto,
  PurchasePlanImportConfirmRequest,
  PurchasePlanImportPreviewApiDto,
  PurchasePlanKind,
  PurchasePlanPagedApiDto,
  PurchaseTargetScope,
  RejectPurchasePlanRequest,
  SupplierMaterialRiskApiDto,
  SupplierMaterialRiskLookupRequest,
  UpdatePurchasePlanRequest,
} from '../types/api/purchasingApi';
import type { PurchasePlanVarianceApiDto } from '../types/api/purchasePlanVarianceApi';

const ENDPOINT = '/api/purchasing/plans';

export interface PurchasePlanListParams {
  page?: number;
  pageSize?: number;
  code?: string;
  search?: string;
  projectCode?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  kind?: PurchasePlanKind | string;
  targetScope?: PurchaseTargetScope | string;
  /** Chỉ phiếu còn ít nhất 1 dòng Quantity > OrderedQty. */
  orderableOnly?: boolean;
  /** Nhóm theo kế hoạch gốc (chỉ lấy phiên bản đại diện mới nhất). */
  groupByRoot?: boolean;
}

export const purchasePlansService = {
  async list(params: PurchasePlanListParams = {}): Promise<PurchasePlanPagedApiDto> {
    return apiClient.get<PurchasePlanPagedApiDto>(ENDPOINT, {
      page: params.page,
      pageSize: params.pageSize,
      code: params.code,
      search: params.search,
      projectCode: params.projectCode,
      status: params.status,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      kind: params.kind,
      targetScope: params.targetScope,
      orderableOnly: params.orderableOnly === true ? true : undefined,
      groupByRoot: params.groupByRoot === true ? true : undefined,
    });
  },

  async getByCode(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.get<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}`);
  },

  async create(body: CreatePurchasePlanRequest): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(ENDPOINT, body);
  },

  async update(code: string, body: UpdatePurchasePlanRequest): Promise<PurchasePlanDetailApiDto> {
    return apiClient.put<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}`, body);
  },

  async delete(code: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${encodeURIComponent(code)}`);
  },

  async submit(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}/submit`);
  },

  async approveL1(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}/approve-l1`);
  },

  async approveL2(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}/approve-l2`);
  },

  async unapprove(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}/unapprove`);
  },

  async reject(code: string, body: RejectPurchasePlanRequest = {}): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(
      `${ENDPOINT}/${encodeURIComponent(code)}/reject`,
      body,
    );
  },

  async remake(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}/remake`);
  },

  async revise(code: string): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(code)}/revise`);
  },

  async downloadImportTemplate(): Promise<Blob> {
    return apiClient.getBlob(`${ENDPOINT}/import/template`);
  },

  async importPreview(projectCode: string, file: File): Promise<PurchasePlanImportPreviewApiDto> {
    const form = new FormData();
    form.append('projectCode', projectCode);
    form.append('file', file);
    return apiClient.postForm<PurchasePlanImportPreviewApiDto>(`${ENDPOINT}/import/preview`, form);
  },

  async importConfirm(body: PurchasePlanImportConfirmRequest): Promise<PurchasePlanDetailApiDto> {
    return apiClient.post<PurchasePlanDetailApiDto>(`${ENDPOINT}/import/confirm`, body);
  },

  async getVariance(params: { planCode?: string; projectCode?: string } = {}): Promise<PurchasePlanVarianceApiDto[]> {
    return apiClient.get<PurchasePlanVarianceApiDto[]>(`${ENDPOINT}/variance`, {
      planCode: params.planCode || undefined,
      projectCode: params.projectCode || undefined,
    });
  },

  async lookupSupplierMaterialRisks(
    body: SupplierMaterialRiskLookupRequest,
  ): Promise<SupplierMaterialRiskApiDto[]> {
    return apiClient.post<SupplierMaterialRiskApiDto[]>(`${ENDPOINT}/supplier-material-risks`, body);
  },

  async clearAll(): Promise<ClearAllResultDto> {
    return apiClient.delete<ClearAllResultDto>(`${ENDPOINT}/clear-all`);
  },
};
