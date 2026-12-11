/**
 * Thành tiền dòng: có khối lượng/ĐVT (kgPerUnit > 0) → SL × kg/ĐVT × đơn giá/kg; ngược lại SL × đơn giá.
 * Khớp BE (WarehouseTransactionItem.TotalAmount). Làm tròn 2 chữ số thập phân.
 */
export function computeLineAmountWithKg(
  qty: number,
  unitPrice: number,
  kgPerUnit?: number | null,
): number {
  const raw = kgPerUnit != null && kgPerUnit > 0 ? qty * kgPerUnit * unitPrice : qty * unitPrice;
  return Math.round(raw * 100) / 100;
}

const kgFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });

/** Hiển thị khối lượng (kg/ĐVT): vi-VN, tối đa 4 số lẻ, `—` khi trống. */
export function formatKgPerUnit(kgPerUnit?: number | null): string {
  return kgPerUnit != null && Number.isFinite(kgPerUnit) && kgPerUnit > 0
    ? kgFormatter.format(kgPerUnit)
    : '—';
}
