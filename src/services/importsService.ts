import type { Import } from '../types';
import type { ClearAllResultDto } from '../types/wms';
import type { ApproveImportRequestApiDto } from '../types/api/importBudgetApi';
import type { ImportParseResultApiDto } from '../types/api/importParseApi';
import type {
  CreateImportFromPoRequest,
  PoImportPreviewApiDto,
} from '../types/api/poImportApi';
import { apiClient, saveBlob } from '../lib/apiClient';
import { appendVoucherDateQuery, type VoucherListParams } from '../lib/wms/voucherDateUtils';

export type CreateImportDto = Omit<Import, 'id' | 'createdBy'> & { createdBy?: string };
export type UpdateImportDto = Partial<CreateImportDto>;
export type ImportAttachmentKind = 'document' | 'photo' | 'defect_photo';
export interface UpdateImportInvoiceRequest {
  invoiceNumber: string | null;
  isInvoiced?: boolean;
  invoiceDate?: string | null;
  dnttNumber?: string | null;
}

const ENDPOINT = '/api/imports';
async function downloadBlob(path: string, fileName: string): Promise<boolean> {
  return saveBlob(await apiClient.getBlob(path), fileName);
}

export const importsService = {
  async list(params?: VoucherListParams): Promise<Import[]> {
    return apiClient.get<Import[]>(appendVoucherDateQuery(ENDPOINT, params));
  },

  async getById(id: string): Promise<Import> {
    return apiClient.get<Import>(`${ENDPOINT}/${id}`);
  },

  async create(dto: CreateImportDto): Promise<Import> {
    return apiClient.post<Import>(ENDPOINT, dto);
  },

  async update(id: string, dto: UpdateImportDto): Promise<Import> {
    return apiClient.put<Import>(`${ENDPOINT}/${id}`, dto);
  },

  async approve(id: string, options?: ApproveImportRequestApiDto): Promise<Import> {
    return apiClient.post<Import>(`${ENDPOINT}/${id}/approve`, options ?? {});
  },

  async unapprove(id: string): Promise<Import> {
    return apiClient.post<Import>(`${ENDPOINT}/${id}/unapprove`);
  },

  async submit(id: string): Promise<Import> {
    return apiClient.post<Import>(`${ENDPOINT}/${id}/submit`);
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete<void>(`${ENDPOINT}/${id}`);
  },

  async downloadImportTemplate(): Promise<void> {
    await downloadBlob(`${ENDPOINT}/import-template`, 'phieu-nhap-vat-tu-mau.xlsx');
  },

  async parseImportFile(file: File): Promise<ImportParseResultApiDto> {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.postForm<ImportParseResultApiDto>(`${ENDPOINT}/parse-import-file`, formData);
  },

  /** SL còn lại trên PO (đã trừ Received + pending NK). excludeTicketCode: bỏ qua phiếu đang sửa. */
  async previewFromPurchaseOrder(
    poCode: string,
    options?: { excludeTicketCode?: string },
  ): Promise<PoImportPreviewApiDto> {
    const params = new URLSearchParams();
    if (options?.excludeTicketCode) {
      params.set('excludeTicketCode', options.excludeTicketCode);
    }
    const qs = params.toString();
    return apiClient.get<PoImportPreviewApiDto>(
      `${ENDPOINT}/from-po/${encodeURIComponent(poCode)}/preview${qs ? `?${qs}` : ''}`,
    );
  },

  /** Tạo phiếu nhập nháp từ PO — chọn dòng + SL (hoặc toàn bộ còn lại nếu body trống). */
  async createFromPurchaseOrder(
    poCode: string,
    request?: CreateImportFromPoRequest | null,
  ): Promise<Import> {
    const isDirectProcurement = Boolean(request?.isDirectProcurement);
    const body: CreateImportFromPoRequest = {
      items: request?.items,
      isDirectProcurement,
      issueFromGeneralWarehouse: Boolean(request?.issueFromGeneralWarehouse),
    };
    const qs = isDirectProcurement ? '?isDirectProcurement=true' : '';
    return apiClient.post<Import>(
      `${ENDPOINT}/from-po/${encodeURIComponent(poCode)}${qs}`,
      body,
    );
  },

  async updateReceiptEvaluation(id: string, evaluation: string): Promise<Import> {
    return apiClient.put<Import>(`${ENDPOINT}/${id}/receipt-evaluation`, { evaluation });
  },

  async updateInvoice(id: string, body: UpdateImportInvoiceRequest): Promise<Import> {
    return apiClient.put<Import>(`${ENDPOINT}/${id}/invoice`, body);
  },

  async uploadAttachment(
    id: string,
    file: File,
    kind: ImportAttachmentKind,
  ): Promise<Import> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('kind', kind);
    await apiClient.postForm(`${ENDPOINT}/${id}/attachments`, formData);
    return this.getById(id);
  },

  async deleteAttachment(id: string, attachmentId: string): Promise<Import> {
    await apiClient.delete<void>(`${ENDPOINT}/${id}/attachments/${attachmentId}`);
    return this.getById(id);
  },

  async downloadAttachment(id: string, attachmentId: string): Promise<Blob> {
    return apiClient.getBlob(`${ENDPOINT}/${id}/attachments/${attachmentId}/download`);
  },

  async clearAll(): Promise<ClearAllResultDto> {
    return apiClient.delete<ClearAllResultDto>(`${ENDPOINT}/clear-all`);
  },
};
