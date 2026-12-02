import { apiClient } from '../lib/apiClient';
import { removeVietnameseTones } from '../lib/vietnamese';

export interface PurchasePaymentDocTypeDto {
  id: number;
  code: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePurchasePaymentDocTypeRequest {
  code?: string | null;
  name: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdatePurchasePaymentDocTypeRequest {
  name: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ListPurchasePaymentDocTypesParams {
  activeOnly?: boolean;
  search?: string;
}

/**
 * Standard fallback options used ONLY while the live doc-types query has not
 * loaded yet (`catalog === undefined`). Never injected as fake catalog rows.
 */
export const STANDARD_PAYMENT_DOC_TYPE_FALLBACK = [
  { value: 'CO', label: 'C/O' },
  { value: 'CQ', label: 'C/Q' },
  { value: 'DNTT', label: 'Đề nghị thanh toán' },
  { value: 'CONTRACT', label: 'Hợp đồng' },
  { value: 'INVOICE', label: 'Hóa đơn' },
  { value: 'BBNT', label: 'Biên bản nghiệm thu' },
  { value: 'BBGH', label: 'Biên bản giao hàng' },
  { value: 'OTHER', label: 'Khác' },
] as const;

const STANDARD_LABEL_MAP = new Map<string, string>(
  STANDARD_PAYMENT_DOC_TYPE_FALLBACK.map(item => [item.value, item.label]),
);

/**
 * Resolves a payment installment document type code to its human-readable label.
 * - When `catalog` is loaded: matches case-insensitively on `code`; unknown historical codes return `code`.
 * - When `catalog` has not loaded yet (`undefined`): falls back to the standard label map, then `code`.
 */
export function resolvePaymentDocTypeLabel(
  code: string,
  catalog?: PurchasePaymentDocTypeDto[],
): string {
  const trimmed = code.trim();
  if (!trimmed) return code;
  const normalized = trimmed.toUpperCase();

  if (catalog !== undefined) {
    const matched = catalog.find(item => item.code.trim().toUpperCase() === normalized);
    return matched ? matched.name : trimmed;
  }

  return STANDARD_LABEL_MAP.get(normalized) ?? trimmed;
}

/** Generates a clean uppercase code suggestion from a Vietnamese document type name. */
export function suggestDocTypeCode(name: string): string {
  return removeVietnameseTones(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

const ENDPOINT = '/api/purchasing/settings/doc-types';

export const purchasePaymentDocTypesService = {
  async list(params: ListPurchasePaymentDocTypesParams = {}): Promise<PurchasePaymentDocTypeDto[]> {
    return apiClient.get<PurchasePaymentDocTypeDto[]>(ENDPOINT, {
      activeOnly: params.activeOnly ?? false,
      search: params.search ?? '',
    });
  },

  async create(body: CreatePurchasePaymentDocTypeRequest): Promise<PurchasePaymentDocTypeDto> {
    return apiClient.post<PurchasePaymentDocTypeDto>(ENDPOINT, body);
  },

  async update(id: number, body: UpdatePurchasePaymentDocTypeRequest): Promise<PurchasePaymentDocTypeDto> {
    return apiClient.put<PurchasePaymentDocTypeDto>(`${ENDPOINT}/${id}`, body);
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};
