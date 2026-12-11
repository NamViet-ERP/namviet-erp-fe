import type { PurchasePlanLineApiDto } from '../../../types/api/purchasingApi';

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function supplierOf(line: PurchasePlanLineApiDto): string {
  return (
    line.purchaseSupplierName
    || line.selectedSupplierName
    || line.proposalSupplierName
    || ''
  ).trim();
}

export function planUnitPriceOf(line: PurchasePlanLineApiDto): number {
  return (
    line.purchaseUnitPrice
    ?? line.selectedUnitPrice
    ?? line.proposalUnitPrice
    ?? line.budgetUnitPrice
    ?? 0
  );
}

export function unitPriceOf(line: PurchasePlanLineApiDto): number {
  return (
    line.purchaseUnitPrice
    ?? line.selectedUnitPrice
    ?? line.proposalUnitPrice
    ?? line.budgetUnitPrice
    ?? 0
  );
}

export function planKgPerUnitOf(line: PurchasePlanLineApiDto): number | null {
  if (line.lineType === 'service' || line.lineType === 'expense') return null;
  if (line.purchaseUnitPrice != null) {
    return (line.purchaseKgPerUnit ?? 0) > 0 ? line.purchaseKgPerUnit! : null;
  }
  if (line.selectedUnitPrice != null) {
    return (line.selectedKgPerUnit ?? 0) > 0 ? line.selectedKgPerUnit! : null;
  }
  if (line.proposalUnitPrice != null) {
    return (line.proposalKgPerUnit ?? 0) > 0 ? line.proposalKgPerUnit! : null;
  }
  if (line.budgetUnitPrice != null) {
    return (line.kgPerUnit ?? 0) > 0 ? line.kgPerUnit! : null;
  }
  const fallback =
    line.purchaseKgPerUnit
    ?? line.selectedKgPerUnit
    ?? line.proposalKgPerUnit
    ?? line.kgPerUnit
    ?? 0;
  return fallback > 0 ? fallback : null;
}

export function computePoLineAmount(
  qty: number,
  unitPrice: number,
  kgPerUnit?: number | null,
): number {
  const raw = kgPerUnit != null && kgPerUnit > 0 ? qty * kgPerUnit * unitPrice : qty * unitPrice;
  return Math.round(raw * 100) / 100;
}
