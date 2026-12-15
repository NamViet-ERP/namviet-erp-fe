import type { StatusTone } from '../../../components/ui/StatusBadge';
import type { PurchaseOrderRevisionApiDto } from '../../../types/api/purchasingApi';

export const PO_REVISION_STATUS_LABELS: Record<string, string> = {
  draft: 'Nháp',
  pending_l1: 'Chờ duyệt L1',
  pending_l2: 'Chờ duyệt L2',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  superseded: 'Đã thay thế',
};

export const PO_REVISION_STATUS_TONES: Record<string, StatusTone> = {
  draft: 'neutral',
  pending_l1: 'warning',
  pending_l2: 'info',
  approved: 'success',
  rejected: 'error',
  superseded: 'neutral',
};

export const PO_REVISION_CHANGE_LABELS: Record<string, string> = {
  unchanged: 'Giữ nguyên',
  modified: 'Sửa',
  added: 'Thêm',
  removed: 'Xóa',
};

export const PO_REVISION_CHANGE_TONES: Record<string, StatusTone> = {
  unchanged: 'neutral',
  modified: 'warning',
  added: 'success',
  removed: 'error',
};

export function poRevisionStatusLabel(status?: string | null): string {
  const key = (status ?? '').trim().toLowerCase();
  return PO_REVISION_STATUS_LABELS[key] ?? (status || '—');
}

export function poRevisionStatusTone(status?: string | null): StatusTone {
  const key = (status ?? '').trim().toLowerCase();
  return PO_REVISION_STATUS_TONES[key] ?? 'neutral';
}

export function poRevisionChangeLabel(changeType?: string | null): string {
  const key = (changeType ?? '').trim().toLowerCase();
  return PO_REVISION_CHANGE_LABELS[key] ?? 'Giữ nguyên';
}

export function poRevisionChangeTone(changeType?: string | null): StatusTone {
  const key = (changeType ?? '').trim().toLowerCase();
  return PO_REVISION_CHANGE_TONES[key] ?? 'neutral';
}

export function isActivePoRevisionStatus(status?: string | null): boolean {
  const key = (status ?? '').trim().toLowerCase();
  return key === 'draft' || key === 'pending_l1' || key === 'pending_l2';
}

export function findActivePoRevision(
  revisions: readonly PurchaseOrderRevisionApiDto[],
): PurchaseOrderRevisionApiDto | undefined {
  return [...revisions]
    .sort((a, b) => b.revisionNumber - a.revisionNumber)
    .find(r => isActivePoRevisionStatus(r.status));
}

export function findLatestApprovedPoRevision(
  revisions: readonly PurchaseOrderRevisionApiDto[],
): PurchaseOrderRevisionApiDto | undefined {
  return [...revisions]
    .filter(r => (r.status ?? '').trim().toLowerCase() === 'approved')
    .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
}
