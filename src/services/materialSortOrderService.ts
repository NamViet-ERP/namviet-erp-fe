import { apiClient } from '../lib/apiClient';
import {
  normalizeSortPrefix,
  type MaterialSortOrderPrefixSuggestionDto,
  type MaterialSortOrderRuleDto,
  type MaterialSortOrderSettingsDto,
} from '../lib/wms/materialSortOrder';

export type {
  MaterialSortOrderPrefixSuggestionDto,
  MaterialSortOrderRuleDto,
  MaterialSortOrderSettingsDto,
};

const ENDPOINT = '/api/warehouse/settings/material-sort-order';
const SCAN_PREFIXES_ENDPOINT = `${ENDPOINT}/scan-prefixes`;

export function normalizeMaterialSortOrderSettings(
  data?: Partial<MaterialSortOrderSettingsDto> | null,
): MaterialSortOrderSettingsDto {
  const rawRules = Array.isArray(data?.rules) ? data.rules : [];
  const rules: MaterialSortOrderRuleDto[] = rawRules
    .filter(
      (item): item is MaterialSortOrderRuleDto =>
        Boolean(item) && typeof item.prefix === 'string' && normalizeSortPrefix(item.prefix).length > 0,
    )
    .map((item, idx) => ({
      prefix: normalizeSortPrefix(item.prefix),
      label: typeof item.label === 'string' ? item.label.trim() : '',
      sortOrder:
        typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)
          ? Math.trunc(item.sortOrder)
          : idx + 1,
      isActive: item.isActive !== false,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    rules,
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
    updatedBy: typeof data?.updatedBy === 'string' ? data.updatedBy : null,
  };
}

export const materialSortOrderService = {
  async get(): Promise<MaterialSortOrderSettingsDto> {
    const data = await apiClient.get<MaterialSortOrderSettingsDto>(ENDPOINT);
    return normalizeMaterialSortOrderSettings(data);
  },

  async update(rules: readonly MaterialSortOrderRuleDto[]): Promise<MaterialSortOrderSettingsDto> {
    const payloadRules: MaterialSortOrderRuleDto[] = rules.map((rule, idx) => ({
      prefix: normalizeSortPrefix(rule.prefix),
      label: rule.label.trim(),
      sortOrder:
        typeof rule.sortOrder === 'number' && Number.isFinite(rule.sortOrder)
          ? Math.trunc(rule.sortOrder)
          : idx + 1,
      isActive: Boolean(rule.isActive),
    }));

    const data = await apiClient.put<MaterialSortOrderSettingsDto>(ENDPOINT, {
      rules: payloadRules,
    });
    return normalizeMaterialSortOrderSettings(data);
  },

  async scanPrefixes(): Promise<MaterialSortOrderPrefixSuggestionDto[]> {
    const data = await apiClient.get<MaterialSortOrderPrefixSuggestionDto[]>(SCAN_PREFIXES_ENDPOINT);
    if (!Array.isArray(data)) return [];
    return data.map(item => ({
      prefix: normalizeSortPrefix(item.prefix),
      materialCount: typeof item.materialCount === 'number' ? item.materialCount : 0,
      sampleCodes: Array.isArray(item.sampleCodes) ? item.sampleCodes : [],
      suggestedLabel: typeof item.suggestedLabel === 'string' ? item.suggestedLabel : null,
      alreadyConfigured: Boolean(item.alreadyConfigured),
    }));
  },
};
