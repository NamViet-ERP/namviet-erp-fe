import type { Export } from '../types';
import type { ClearAllResultDto } from '../types/wms';
import type { ExportParseResultApiDto } from '../types/api/exportParseApi';
import { apiClient, saveBlob } from '../lib/apiClient';
import { appendVoucherDateQuery, type VoucherListParams } from '../lib/wms/voucherDateUtils';

export type CreateExportDto = Omit<
  Export,
  'id' | 'createdBy' | 'warehouseName' | 'isDirectProcurement' | 'linkedTicketCode'
> & { createdBy?: string };
export type UpdateExportDto = Partial<CreateExportDto>;

const ENDPOINT = '/api/exports';

export const exportsService = {
  async list(params?: VoucherListParams): Promise<Export[]> {
    return apiClient.get<Export[]>(appendVoucherDateQuery(ENDPOINT, params));
  },

  async getById(id: string): Promise<Export> {
    return apiClient.get<Export>(`${ENDPOINT}/${id}`);
  },

  async create(dto: CreateExportDto): Promise<Export> {
    return apiClient.post<Export>(ENDPOINT, dto);
  },

  async update(id: string, dto: UpdateExportDto): Promise<Export> {
    return apiClient.put<Export>(`${ENDPOINT}/${id}`, dto);
  },

  async approve(id: string): Promise<Export> {
    return apiClient.post<Export>(`${ENDPOINT}/${id}/approve`);
  },

  async unapprove(id: string): Promise<Export> {
    return apiClient.post<Export>(`${ENDPOINT}/${id}/unapprove`);
  },

  async submit(id: string): Promise<Export> {
    return apiClient.post<Export>(`${ENDPOINT}/${id}/submit`);
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete<void>(`${ENDPOINT}/${id}`);
  },

  async clearAll(): Promise<ClearAllResultDto> {
    return apiClient.delete<ClearAllResultDto>(`${ENDPOINT}/clear-all`);
  },

  async downloadExcel(id: string, voucherCode?: string): Promise<boolean> {
    const blob = await apiClient.getBlob(`${ENDPOINT}/${encodeURIComponent(id)}/excel`);
    const safeCode = (voucherCode || id).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    return saveBlob(blob, `phieu-xuat-${safeCode}.xlsx`);
  },

  async downloadImportTemplate(): Promise<boolean> {
    return saveBlob(
      await apiClient.getBlob(`${ENDPOINT}/import-template`),
      'phieu-xuat-vat-tu-mau.xlsx',
    );
  },

  async parseImportFile(file: File): Promise<ExportParseResultApiDto> {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.postForm<ExportParseResultApiDto>(`${ENDPOINT}/parse-import-file`, formData);
  },
};
