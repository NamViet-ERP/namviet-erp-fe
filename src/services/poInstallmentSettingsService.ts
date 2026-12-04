import { apiClient } from '../lib/apiClient';

export const DEFAULT_MAX_INSTALLMENTS = 4;
export const MIN_INSTALLMENTS_ALLOWED = 1;
export const MAX_INSTALLMENTS_ALLOWED = 20;

export interface PoInstallmentSettingsDto {
  maxInstallments: number;
  minAllowed: number;
  maxAllowed: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface UpdatePoInstallmentSettingsRequest {
  maxInstallments: number;
}

const ENDPOINT = '/api/purchasing/settings/installments';

export const DEFAULT_PO_INSTALLMENT_SETTINGS: PoInstallmentSettingsDto = {
  maxInstallments: DEFAULT_MAX_INSTALLMENTS,
  minAllowed: MIN_INSTALLMENTS_ALLOWED,
  maxAllowed: MAX_INSTALLMENTS_ALLOWED,
  updatedAt: null,
  updatedBy: null,
};

export function normalizePoInstallmentSettings(
  data?: Partial<PoInstallmentSettingsDto> | null,
): PoInstallmentSettingsDto {
  const minAllowed =
    typeof data?.minAllowed === 'number' && Number.isFinite(data.minAllowed) && data.minAllowed >= 1
      ? Math.trunc(data.minAllowed)
      : MIN_INSTALLMENTS_ALLOWED;
  const maxAllowed =
    typeof data?.maxAllowed === 'number' && Number.isFinite(data.maxAllowed) && data.maxAllowed >= minAllowed
      ? Math.trunc(data.maxAllowed)
      : Math.max(minAllowed, MAX_INSTALLMENTS_ALLOWED);
  const rawMax =
    typeof data?.maxInstallments === 'number' && Number.isFinite(data.maxInstallments)
      ? Math.trunc(data.maxInstallments)
      : DEFAULT_MAX_INSTALLMENTS;

  return {
    maxInstallments: Math.max(minAllowed, Math.min(maxAllowed, rawMax)),
    minAllowed,
    maxAllowed,
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
    updatedBy: typeof data?.updatedBy === 'string' ? data.updatedBy : null,
  };
}

export const poInstallmentSettingsService = {
  async get(): Promise<PoInstallmentSettingsDto> {
    const data = await apiClient.get<PoInstallmentSettingsDto>(ENDPOINT);
    return normalizePoInstallmentSettings(data);
  },

  async update(body: UpdatePoInstallmentSettingsRequest): Promise<PoInstallmentSettingsDto> {
    const data = await apiClient.put<PoInstallmentSettingsDto>(ENDPOINT, {
      maxInstallments: body.maxInstallments,
    });
    return normalizePoInstallmentSettings(data);
  },
};
