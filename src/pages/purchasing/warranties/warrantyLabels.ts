export type WarrantyPageTab = 'registry' | 'complaints';

export const WARRANTY_PAGE_TABS: { id: WarrantyPageTab; label: string }[] = [
  { id: 'registry', label: 'Danh mục bảo hành' },
  { id: 'complaints', label: 'Khiếu nại bảo hành' },
];

export const WARRANTY_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'pending_anchor', label: 'Chờ mốc' },
  { value: 'active', label: 'Còn hạn' },
  { value: 'expiring_soon', label: 'Sắp hết hạn (≤ 30 ngày)' },
  { value: 'expired', label: 'Hết hạn' },
  { value: 'void', label: 'Đã hủy' },
];

export const CLAIM_STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'draft', label: 'Nháp' },
  { value: 'submitted', label: 'Đã gửi' },
  { value: 'in_progress', label: 'NCC đang xử lý' },
  { value: 'closed', label: 'Đã đóng' },
  { value: 'cancelled', label: 'Đã hủy' },
];

export const CLAIM_KIND_OPTIONS = [
  { value: 'complaint', label: 'Khiếu nại chất lượng / lỗi' },
  { value: 'warranty', label: 'Phiếu bảo hành' },
] as const;

export const RESOLUTION_OPTIONS = [
  { value: 'repair', label: 'Sửa chữa' },
  { value: 'replace', label: 'Đổi mới' },
  { value: 'refund', label: 'Hoàn tiền' },
  { value: 'reject', label: 'Từ chối' },
];

export const DEFECT_TYPE_OPTIONS = [
  { value: 'physical', label: 'Lỗi vật lý' },
  { value: 'spec', label: 'Sai thông số kỹ thuật' },
  { value: 'functional', label: 'Hỏng chức năng' },
];

export const SEVERITY_OPTIONS = [
  { value: 'high', label: 'Nghiêm trọng' },
  { value: 'medium', label: 'Trung bình' },
  { value: 'low', label: 'Nhẹ' },
];

export function statusTone(status: string): 'ok' | 'warn' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'active':
    case 'closed':
      return 'ok';
    case 'expiring_soon':
    case 'pending_anchor':
    case 'submitted':
      return 'warn';
    case 'in_progress':
      return 'info';
    case 'expired':
    case 'void':
    case 'cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'pending_anchor':
      return 'Chờ mốc';
    case 'active':
      return 'Còn hạn';
    case 'expiring_soon':
      return 'Sắp hết hạn';
    case 'expired':
      return 'Hết hạn';
    case 'void':
      return 'Đã hủy';
    default:
      return status;
  }
}

export function claimStatusLabel(status: string): string {
  switch (status) {
    case 'draft':
      return 'Nháp';
    case 'submitted':
      return 'Đã gửi';
    case 'in_progress':
      return 'NCC đang xử lý';
    case 'closed':
      return 'Đã đóng';
    case 'cancelled':
      return 'Đã hủy';
    default:
      return status;
  }
}

export function resolutionLabel(resolution: string | null | undefined): string {
  if (!resolution) return '-';
  return RESOLUTION_OPTIONS.find(o => o.value === resolution)?.label ?? resolution;
}

export interface WarrantyCountdown {
  text: string;
  tone: 'ok' | 'warn' | 'danger' | 'neutral';
  days: number;
}

function diffDaysFromToday(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;
  const end = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(end.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((end.getTime() - today.getTime()) / 86_400_000);
}

export function formatWarrantyCountdown(
  warrantyEndDate: string | null | undefined,
  daysRemaining: number | null | undefined,
  status: string,
): WarrantyCountdown | null {
  if (status === 'void' || status === 'pending_anchor') return null;

  let days: number | null = null;
  if (typeof daysRemaining === 'number' && Number.isFinite(daysRemaining)) {
    days = Math.trunc(daysRemaining);
  } else if (warrantyEndDate) {
    days = diffDaysFromToday(warrantyEndDate);
  }
  if (days === null) return null;

  if (status === 'expired' || days < 0) {
    const overdue = Math.abs(days);
    return {
      text: overdue === 0 ? 'Đã hết hạn' : `Quá hạn ${overdue} ngày`,
      tone: 'danger',
      days,
    };
  }
  if (days <= 30) {
    return {
      text: `Sắp hết hạn · còn ${days} ngày`,
      tone: 'warn',
      days,
    };
  }
  return {
    text: `Còn ${days} ngày`,
    tone: 'ok',
    days,
  };
}

export function isWarrantyExpiringSoon(row: {
  status: string;
  isExpiringSoon?: boolean;
  daysRemaining?: number | null;
  warrantyEndDate?: string | null;
}): boolean {
  if (row.status === 'void' || row.status === 'expired' || row.status === 'pending_anchor') {
    return false;
  }
  if (row.isExpiringSoon === true || row.status === 'expiring_soon') return true;
  if (row.isExpiringSoon === false) return false;
  const countdown = formatWarrantyCountdown(row.warrantyEndDate, row.daysRemaining, row.status);
  return countdown !== null && countdown.days >= 0 && countdown.days <= 30;
}

export function claimKindLabel(kind: string): string {
  return kind === 'complaint' ? 'Khiếu nại' : 'Bảo hành';
}

export function defectTypeLabel(type: string | null | undefined): string {
  return DEFECT_TYPE_OPTIONS.find(o => o.value === type)?.label ?? type ?? '-';
}

export function severityLabel(severity: string | null | undefined): string {
  return SEVERITY_OPTIONS.find(o => o.value === severity)?.label ?? severity ?? '-';
}

export function severityTone(severity: string | null | undefined): 'ok' | 'warn' | 'danger' | 'neutral' {
  switch (severity) {
    case 'high':
      return 'danger';
    case 'medium':
      return 'warn';
    case 'low':
      return 'ok';
    default:
      return 'neutral';
  }
}

export function anchorLabel(anchor: string): string {
  return anchor === 'acceptance' ? 'Nghiệm thu' : 'Giao hàng';
}

export function isWarrantyPageTab(value: string | null): value is WarrantyPageTab {
  return WARRANTY_PAGE_TABS.some(t => t.id === value);
}
