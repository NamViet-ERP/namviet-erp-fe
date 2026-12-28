export function fmtStockQty(n: number) {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n);
}

/** Khả dụng (kho dự án) = tồn thực tế − xuất/chuyển dự kiến − HL tồn kho chờ duyệt */
export function computeAvailableQty(
  actual: number,
  plannedExport: number,
  pendingDefectQty = 0,
) {
  return actual - plannedExport - pendingDefectQty;
}

/** Tồn dự kiến = tồn thực tế + nhập/hoàn trả/chuyển kho dự kiến (không trừ xuất DK) */
export function computePlannedStock(actual: number, plannedImport: number) {
  return actual + plannedImport;
}

export function fmtAvailableQty(actual: number, plannedExport: number, pendingDefectQty = 0) {
  const qty = computeAvailableQty(actual, plannedExport, pendingDefectQty);
  if (qty === 0 && actual === 0 && plannedExport === 0 && pendingDefectQty === 0) return '—';
  return fmtStockQty(qty);
}

export function projectInventoryAvailable(row: {
  actualInventoryQty: number;
  plannedExportQty: number;
  pendingDefectQty?: number;
}) {
  return computeAvailableQty(
    row.actualInventoryQty,
    row.plannedExportQty,
    row.pendingDefectQty ?? 0,
  );
}

export function fmtPlannedStock(actual: number, plannedImport: number) {
  const total = computePlannedStock(actual, plannedImport);
  if (total === 0 && actual === 0 && plannedImport === 0) return '—';
  return fmtStockQty(total);
}

export function fmtStockQtyOrDash(n: number) {
  if (n === 0) return '—';
  return fmtStockQty(n);
}

export interface ProjectInventoryActivityFields {
  actualInventoryQty: number;
  actualImportQty?: number;
  actualExportQty?: number;
  plannedImportQty: number;
  plannedExportQty: number;
  pendingDefectQty: number;
  estimatedQty?: number;
  plannedPurchaseQty?: number;
  issuedFromPoQty?: number;
  issuedFromGeneralQty?: number;
}

/** Shows project stock rows that have warehouse stock/movements OR approved Dự toán / KHMH quantities. */
export function hasProjectInventoryActivity(row: ProjectInventoryActivityFields): boolean {
  return (
    row.actualInventoryQty !== 0
    || (row.actualImportQty ?? 0) !== 0
    || (row.actualExportQty ?? 0) !== 0
    || row.plannedImportQty !== 0
    || row.plannedExportQty !== 0
    || row.pendingDefectQty !== 0
    || (row.estimatedQty ?? 0) !== 0
    || (row.plannedPurchaseQty ?? 0) !== 0
    || (row.issuedFromPoQty ?? 0) !== 0
    || (row.issuedFromGeneralQty ?? 0) !== 0
  );
}

export interface RemainingToImportInfo {
  hasEstimate: boolean;
  remaining: number;
  overImported: number;
}

/** SL chưa nhập = SL dự toán - Nhập thực tế (clamped at 0; exposes over-import diff when Nhập thực tế > SL dự toán). */
export function resolveRemainingToImport(row: {
  estimatedQty?: number;
  actualImportQty?: number;
  remainingToImportQty?: number;
}): RemainingToImportInfo {
  const estimated = row.estimatedQty ?? 0;
  if (estimated <= 0) {
    return { hasEstimate: false, remaining: 0, overImported: 0 };
  }
  const actualImport = row.actualImportQty ?? 0;
  const remaining = Math.max(0, row.remainingToImportQty ?? (estimated - actualImport));
  const overImported = actualImport > estimated ? actualImport - estimated : 0;
  return { hasEstimate: true, remaining, overImported };
}

/** Signed diff for stocktake: actual − system */
export function computeStocktakeDiff(systemQty: number, actualQty: number) {
  return actualQty - systemQty;
}

export function fmtStocktakeDiff(systemQty: number, actualQty: number) {
  const diff = computeStocktakeDiff(systemQty, actualQty);
  if (Number.isNaN(diff)) return '—';
  if (diff === 0) return '0';
  if (diff > 0) return `+${fmtStockQty(diff)}`;
  return fmtStockQty(diff);
}

/** @deprecated Prefer fmtStockQtyOrDash */
export function fmtStockPlanned(n: number) {
  return fmtStockQtyOrDash(n);
}
