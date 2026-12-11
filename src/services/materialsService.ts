import { apiClient, saveBlob } from '../lib/apiClient';
import type { ClearAllMaterialsResultDto, MaterialApiDto, PagedApiResult, UpsertMaterialRequest } from '../types/wms';
import type {
  MaterialImportBatchRequest,
  MaterialImportParseResultDto,
  MaterialImportResultDto,
} from '../types/api/materialImportApi';

const ENDPOINT = '/api/warehouse/materials';

export type MaterialStatusFilter = 'active' | 'inactive' | 'all';

export interface MaterialListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  danhMuc?: string;
  nhomVatTu?: string;
  loaiVatTu?: string;
  phanLoai?: string;
  kieu?: string;
  categoryId?: number;
  includeInactive?: boolean;
  status?: MaterialStatusFilter;
  all?: boolean;
}

export type { UpsertMaterialRequest };

const emptyPath = () => ({
  danhMuc: null,
  nhomVatTu: null,
  loaiVatTu: null,
  phanLoai: null,
  kieu: null,
});

function normalizeMaterial(dto: MaterialApiDto): MaterialApiDto {
  return {
    ...dto,
    categoryPath: dto.categoryPath ?? emptyPath(),
    isActive: dto.isActive ?? true,
  };
}

export const materialsService = {
  async list(params: MaterialListParams = {}): Promise<PagedApiResult<MaterialApiDto>> {
    const res = await apiClient.get<PagedApiResult<MaterialApiDto>>(ENDPOINT, {
      page: params.page,
      pageSize: params.pageSize,
      search: params.search,
      danhMuc: params.danhMuc,
      nhomVatTu: params.nhomVatTu,
      loaiVatTu: params.loaiVatTu,
      phanLoai: params.phanLoai,
      kieu: params.kieu,
      categoryId: params.categoryId,
      includeInactive: params.includeInactive,
      status: params.status,
      all: params.all,
    });
    return {
      ...res,
      items: res.items.map(normalizeMaterial),
    };
  },

  async getByCode(code: string): Promise<MaterialApiDto> {
    return normalizeMaterial(
      await apiClient.get<MaterialApiDto>(`${ENDPOINT}/by-code`, { code }),
    );
  },

  async create(body: UpsertMaterialRequest): Promise<MaterialApiDto> {
    return normalizeMaterial(await apiClient.post<MaterialApiDto>(ENDPOINT, body));
  },

  async uploadImage(file: File, materialCode?: string): Promise<{ imageUrl: string; storageKey: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (materialCode) formData.append('materialCode', materialCode);
    return apiClient.postForm<{ imageUrl: string; storageKey: string }>(`${ENDPOINT}/upload-image`, formData);
  },

  async update(code: string, body: UpsertMaterialRequest): Promise<void> {
    await apiClient.put(`${ENDPOINT}/by-code?code=${encodeURIComponent(code)}`, body);
  },

  async remove(code: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/by-code?code=${encodeURIComponent(code)}`);
  },

  async clearAll(): Promise<ClearAllMaterialsResultDto> {
    return apiClient.delete<ClearAllMaterialsResultDto>(`${ENDPOINT}/clear-all`);
  },

  async discontinue(code: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/actions/discontinue?code=${encodeURIComponent(code)}`);
  },

  async reactivate(code: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/actions/reactivate?code=${encodeURIComponent(code)}`);
  },

  async downloadImportTemplate(): Promise<boolean> {
    const blob = await apiClient.getBlob(`${ENDPOINT}/import-template`);
    return await saveBlob(blob, 'mau-import-danh-muc-vat-tu.xlsx');
  },

  async exportExcel(params: MaterialListParams = {}): Promise<boolean> {
    const blob = await apiClient.getBlob(`${ENDPOINT}/export-excel`, {
      search: params.search,
      danhMuc: params.danhMuc,
      nhomVatTu: params.nhomVatTu,
      loaiVatTu: params.loaiVatTu,
      phanLoai: params.phanLoai,
      kieu: params.kieu,
      categoryId: params.categoryId,
      includeInactive: params.includeInactive,
      status: params.status,
    });
    const fileName = `danh-muc-vat-tu-${new Date().toISOString().slice(0, 10)}.xlsx`;
    return await saveBlob(blob, fileName);
  },

  async parseImportFile(file: File, sheetName?: string): Promise<MaterialImportParseResultDto> {
    const formData = new FormData();
    formData.append('file', file);
    if (sheetName) {
      formData.append('sheetName', sheetName);
    }
    const url = sheetName
      ? `${ENDPOINT}/parse-import-file?sheetName=${encodeURIComponent(sheetName)}`
      : `${ENDPOINT}/parse-import-file`;
    return apiClient.postForm<MaterialImportParseResultDto>(url, formData);
  },

  async importBatch(request: MaterialImportBatchRequest): Promise<MaterialImportResultDto> {
    return apiClient.post<MaterialImportResultDto>(`${ENDPOINT}/import-batch`, request);
  },
};

export type { MaterialApiDto };
