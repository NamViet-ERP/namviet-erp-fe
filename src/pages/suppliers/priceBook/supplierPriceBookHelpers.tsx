import Badge from '../../../components/ui/Badge';
import type { SupplierPriceEntryDto } from '../../../services/supplierPriceBookService';
import { formatCurrencyFull } from '../../../utils/formatCurrency';

export const PRICE_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'Active', label: 'Hiệu lực' },
  { value: 'Pending', label: 'Chờ duyệt' },
  { value: 'Rejected', label: 'Từ chối' },
  { value: 'Superseded', label: 'Đã thay thế' },
] as const;

export function getPriceStatusMeta(status: string): {
  label: string;
  badgeStatus: string;
} {
  switch (status) {
    case 'Active':
      return { label: 'Hiệu lực', badgeStatus: 'approved' };
    case 'Pending':
      return { label: 'Chờ duyệt', badgeStatus: 'pending' };
    case 'Rejected':
      return { label: 'Từ chối', badgeStatus: 'rejected' };
    case 'Superseded':
      return { label: 'Đã thay thế', badgeStatus: 'superseded' };
    case 'Expired':
      return { label: 'Hết hạn', badgeStatus: 'expired' };
    default:
      return { label: status, badgeStatus: 'neutral' };
  }
}

export function PriceStatusBadge({ status }: { status: string }) {
  const meta = getPriceStatusMeta(status);
  return <Badge status={meta.badgeStatus} label={meta.label} />;
}

export function formatPriceSource(source: string): string {
  switch (source) {
    case 'Manual':
      return 'Nhập tay';
    case 'Excel':
      return 'Import Excel';
    case 'PO':
      return 'Đơn hàng PO';
    case 'RFQ':
      return 'Chào thầu RFQ';
    default:
      return source || '—';
  }
}

export function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function computePricePerKg(unitPrice: number, kgPerUnit?: number | null): number | null {
  if (!kgPerUnit || kgPerUnit <= 0 || !Number.isFinite(unitPrice)) return null;
  return unitPrice / kgPerUnit;
}

export function formatEntryUnitPrice(entry: Pick<SupplierPriceEntryDto, 'unitPrice' | 'currency' | 'kgPerUnit'>) {
  const main = entry.currency && entry.currency !== 'VND'
    ? `${entry.unitPrice.toLocaleString('vi-VN')} ${entry.currency}`
    : formatCurrencyFull(entry.unitPrice);
  const perKg = computePricePerKg(entry.unitPrice, entry.kgPerUnit);
  const perKgLabel = perKg !== null
    ? `${Math.round(perKg).toLocaleString('vi-VN')} đ/kg`
    : null;
  return { main, perKgLabel };
}

export function isPriceDeviationError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('chênh lệch')
    || lower.includes('30%')
    || lower.includes('lý do')
  );
}

/**
 * Kiểm tra bản ghi Active có nằm trong ngưỡng sắp hết hạn (expiringSoonDays) hay không.
 */
export function isExpiringSoon(
  entry: Pick<SupplierPriceEntryDto, 'status' | 'validTo'>,
  expiringSoonDays: number,
  now: Date = new Date(),
): boolean {
  if (entry.status !== 'Active' || !entry.validTo || expiringSoonDays <= 0) {
    return false;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(entry.validTo);
  if (!m) return false;
  const validToUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((validToUtc - todayUtc) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= expiringSoonDays;
}
