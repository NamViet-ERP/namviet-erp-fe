import type {
  PurchaseOrderLineApiDto,
  PurchasePaymentVatLineDto,
  PurchasePaymentVatScope,
} from '../../../types/api/purchasingApi';

export interface VatLineRow {
  poItemId: number;
  materialName: string;
  materialCode?: string;
  unit?: string;
  lineTotal: number;
  baseAmount: number;
  vatRate: number;
  vatAmount: number;
  isOverridden: boolean;
}

export interface VatRateGroup {
  rate: number;
  count: number;
  preVatAmount: number;
  vatAmount: number;
}

export function computeVatLineRows(params: {
  lines: PurchaseOrderLineApiDto[];
  vatScope: PurchasePaymentVatScope;
  stagePercent: number;
  vatBasePercent?: number | null;
  headerVatPercent: number;
  lineVatOverrides: Record<number, number | null>;
}): VatLineRow[] {
  const { lines, vatScope, stagePercent, vatBasePercent, headerVatPercent, lineVatOverrides } = params;
  const effectiveBasePercent =
    vatScope === 'full_po'
      ? 100
      : vatScope === 'custom' && vatBasePercent != null
        ? vatBasePercent
        : stagePercent;
  return lines.map(line => {
    const lineTotal = Math.round(line.lineAmount ?? 0);
    const baseAmount =
      vatScope === 'full_po'
        ? lineTotal
        : Math.round((lineTotal * effectiveBasePercent) / 100);
    const override = lineVatOverrides[line.id];
    const isOverridden = override != null;
    const vatRate = isOverridden ? override : headerVatPercent;
    const vatAmount = Math.round((baseAmount * vatRate) / 100);
    return {
      poItemId: line.id,
      materialName: line.name,
      materialCode: line.materialCode || line.sku || undefined,
      unit: line.unit || undefined,
      lineTotal,
      baseAmount,
      vatRate,
      vatAmount,
      isOverridden,
    };
  });
}

export function groupVatLinesByRate(
  rows: Array<
    Pick<VatLineRow, 'vatAmount'> & { vatRate: number | null; baseAmount?: number; preVatAmount?: number }
  > | PurchasePaymentVatLineDto[],
  fallbackRate: number | null = 0,
): VatRateGroup[] {
  const map = new Map<number, VatRateGroup>();
  for (const row of rows) {
    const rate = Number(row.vatRate ?? fallbackRate ?? 0);
    const preVat = Math.round(
      'preVatAmount' in row && row.preVatAmount != null
        ? row.preVatAmount
        : 'baseAmount' in row && row.baseAmount != null
          ? row.baseAmount
          : 0,
    );
    const vat = Math.round(row.vatAmount ?? 0);
    const existing = map.get(rate);
    if (existing) {
      existing.count += 1;
      existing.preVatAmount += preVat;
      existing.vatAmount += vat;
    } else {
      map.set(rate, {
        rate,
        count: 1,
        preVatAmount: preVat,
        vatAmount: vat,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.rate - a.rate);
}

export function computeEffectivePreVatAmount(params: {
  vatScope: PurchasePaymentVatScope;
  stagePreVatAmount: number;
  poTotalAmount: number;
  vatBasePercent?: number | null;
  vatLineRows: VatLineRow[];
}): number {
  const { vatScope, stagePreVatAmount, poTotalAmount, vatBasePercent, vatLineRows } = params;
  if (vatScope === 'full_po') {
    if (vatLineRows.length > 0) {
      return vatLineRows.reduce((sum, r) => sum + r.baseAmount, 0);
    }
    return Math.round(poTotalAmount);
  }
  if (vatScope === 'custom') {
    if (vatLineRows.length > 0) {
      return vatLineRows.reduce((sum, r) => sum + r.baseAmount, 0);
    }
    if (vatBasePercent != null) {
      return Math.round((poTotalAmount * vatBasePercent) / 100);
    }
  }
  return Math.round(stagePreVatAmount);
}
