import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import type { TabItem } from '../../../types';

export function planStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'draft':
      return 'Nháp';
    case 'pending_l1':
      return 'Chờ duyệt cấp 1';
    case 'pending_l2':
      return 'Chờ duyệt cấp 2';
    case 'approved':
    case 'active':
      return 'Đã duyệt';
    case 'rejected':
      return 'Từ chối';
    case 'closed':
      return 'Đã đóng';
    case 'superseded':
      return 'Đã thay thế';
    default:
      return status || '-';
  }
}

export function planStatusBadgeClass(status: string | null | undefined): string {
  switch (status) {
    case 'approved':
    case 'active':
      return 'pur-erp__pill pur-erp__pill--ok';
    case 'rejected':
    case 'closed':
      return 'pur-erp__pill pur-erp__pill--danger';
    case 'superseded':
      return 'pur-erp__pill pur-erp__pill--neutral';
    case 'pending_l1':
    case 'pending_l2':
      return 'pur-erp__pill pur-erp__pill--warn';
    default:
      return 'pur-erp__pill pur-erp__pill--warn';
  }
}

/** Meta duyệt cấp 1 & cấp 2 (hiển thị cả C1 và C2 nếu có; giữ approver/approvedTime cho tương thích ngược). */
export function planApprovalMeta(row: {
  status?: string | null;
  l1ApprovedByName?: string | null;
  l1ApprovedAt?: string | null;
  l2ApprovedByName?: string | null;
  l2ApprovedAt?: string | null;
}) {
  const l1Approver = row.l1ApprovedByName?.trim() || '';
  const l1ApprovedTime = formatDateTimeVi(row.l1ApprovedAt ?? undefined);
  const l2Approver = row.l2ApprovedByName?.trim() || '';
  const l2ApprovedTime = formatDateTimeVi(row.l2ApprovedAt ?? undefined);
  const approver = l2Approver || l1Approver;
  const approvedTime = l2ApprovedTime || l1ApprovedTime;
  if (!l1Approver && !l1ApprovedTime && !l2Approver && !l2ApprovedTime) return null;
  return {
    approver,
    approvedTime,
    l1Approver,
    l1ApprovedTime,
    l2Approver,
    l2ApprovedTime,
  };
}

export const STATUS_TABS: TabItem[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'draft', label: 'Nháp' },
  { id: 'pending_l1', label: 'Duyệt cấp 1' },
  { id: 'pending_l2', label: 'Duyệt cấp 2' },
  { id: 'approved', label: 'Đã duyệt' },
  { id: 'rejected', label: 'Từ chối' },
  { id: 'closed', label: 'Đã đóng' },
  { id: 'superseded', label: 'Đã thay thế' },
];
