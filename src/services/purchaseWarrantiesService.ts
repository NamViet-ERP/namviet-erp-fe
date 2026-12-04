import { apiClient, saveBlob } from '../lib/apiClient';
import type {
  CreatePurchaseWarrantyClaimRequest,
  ClosePurchaseWarrantyClaimRequest,
  PurchaseWarrantyApiDto,
  PurchaseWarrantyClaimApiDto,
  PurchaseWarrantyClaimAttachmentApiDto,
  PurchaseWarrantyClaimListApiDto,
  PurchaseWarrantyDetailApiDto,
  UpdatePurchaseWarrantyClaimProgressRequest,
  UpdatePurchaseWarrantyRequest,
} from '../types/api/purchasingApi';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';
const ENDPOINT = '/api/purchasing/warranties';

export type {
  PurchaseWarrantyApiDto,
  PurchaseWarrantyClaimApiDto,
  PurchaseWarrantyClaimAttachmentApiDto,
  PurchaseWarrantyClaimListApiDto,
  PurchaseWarrantyDetailApiDto,
  UpdatePurchaseWarrantyRequest,
  CreatePurchaseWarrantyClaimRequest,
  UpdatePurchaseWarrantyClaimProgressRequest,
  ClosePurchaseWarrantyClaimRequest,
};

export type PurchaseWarrantyListParams = {
  projectCode?: string;
  materialCode?: string;
  supplierId?: number;
  status?: string;
  search?: string;
};

export type PurchaseWarrantyClaimListParams = {
  kind?: 'warranty' | 'complaint';
  status?: string;
  search?: string;
};

export const purchaseWarrantiesService = {
  list(params: PurchaseWarrantyListParams = {}) {
    return apiClient.get<PurchaseWarrantyApiDto[]>(ENDPOINT, {
      projectCode: params.projectCode || undefined,
      materialCode: params.materialCode || undefined,
      supplierId: params.supplierId,
      status: params.status || undefined,
      search: params.search || undefined,
    });
  },

  listClaims(params: PurchaseWarrantyClaimListParams = {}) {
    return apiClient.get<PurchaseWarrantyClaimListApiDto[]>(`${ENDPOINT}/claims`, {
      kind: params.kind || undefined,
      status: params.status || undefined,
      search: params.search || undefined,
    });
  },

  getById(id: string) {
    return apiClient.get<PurchaseWarrantyDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(id)}`);
  },

  update(id: string, body: UpdatePurchaseWarrantyRequest) {
    return apiClient.put<PurchaseWarrantyDetailApiDto>(`${ENDPOINT}/${encodeURIComponent(id)}`, body);
  },

  createClaim(id: string, body: CreatePurchaseWarrantyClaimRequest) {
    return apiClient.post<PurchaseWarrantyClaimApiDto>(
      `${ENDPOINT}/${encodeURIComponent(id)}/claims`,
      body,
    );
  },

  updateClaimProgress(claimId: string, body: UpdatePurchaseWarrantyClaimProgressRequest) {
    return apiClient.put<PurchaseWarrantyClaimApiDto>(
      `${ENDPOINT}/claims/${encodeURIComponent(claimId)}/progress`,
      body,
    );
  },

  uploadClaimAttachment(claimId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<PurchaseWarrantyClaimAttachmentApiDto>(
      `${ENDPOINT}/claims/${encodeURIComponent(claimId)}/attachments`,
      form,
    );
  },

  deleteClaimAttachment(claimId: string, attachmentId: string) {
    return apiClient.delete<void>(
      `${ENDPOINT}/claims/${encodeURIComponent(claimId)}/attachments/${encodeURIComponent(attachmentId)}`,
    );
  },

  claimAttachmentUrl(claimId: string, attachmentId: string): string {
    return `${BASE_URL}${ENDPOINT}/claims/${encodeURIComponent(claimId)}/attachments/${encodeURIComponent(attachmentId)}`;
  },

  async downloadClaimAttachment(claimId: string, attachmentId: string, fileName: string): Promise<void> {
    const blob = await apiClient.getBlob(
      `${ENDPOINT}/claims/${encodeURIComponent(claimId)}/attachments/${encodeURIComponent(attachmentId)}`,
    );
    await saveBlob(blob, fileName);
  },

  closeClaim(claimId: string, body: ClosePurchaseWarrantyClaimRequest) {
    return apiClient.post<PurchaseWarrantyClaimApiDto>(
      `${ENDPOINT}/claims/${encodeURIComponent(claimId)}/close`,
      body,
    );
  },

  syncFromReceipts() {
    return apiClient.post<{ created: number; updated: number }>(`${ENDPOINT}/sync-from-receipts`);
  },
};
