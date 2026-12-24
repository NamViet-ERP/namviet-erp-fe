import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { stockService } from '../services/stockService';
import { queryKeys } from '../services/queryKeys';
import type { CompanyStockAvailabilityApiDto } from '../types/wms';

export type CompanyAvailabilityMap = Map<string, CompanyStockAvailabilityApiDto>;

export function buildCompanyAvailabilityMap(
  rows: readonly CompanyStockAvailabilityApiDto[] | undefined,
): CompanyAvailabilityMap {
  const map: CompanyAvailabilityMap = new Map();
  if (!rows) return map;
  for (const row of rows) {
    const key = row.materialCode?.trim().toUpperCase();
    if (!key) continue;
    map.set(key, row);
  }
  return map;
}

export function lookupCompanyAvailability(
  map: CompanyAvailabilityMap | undefined,
  materialCode?: string | null,
): CompanyStockAvailabilityApiDto | undefined {
  if (!map || !materialCode) return undefined;
  const key = materialCode.trim().toUpperCase();
  return key ? map.get(key) : undefined;
}

export function useCompanyAvailability(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.stock.companyAvailability,
    queryFn: () => stockService.getCompanyAvailability(),
    enabled,
    staleTime: 30_000,
  });

  const rows = query.data ?? [];
  const availabilityByCode = useMemo(
    () => buildCompanyAvailabilityMap(query.data),
    [query.data],
  );

  return {
    ...query,
    rows,
    availabilityByCode,
    getAvailability: (materialCode?: string | null) =>
      lookupCompanyAvailability(availabilityByCode, materialCode),
  };
}
