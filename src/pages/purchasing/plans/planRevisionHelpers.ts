import type { StatusTone } from '../../../components/ui/StatusBadge';
import type { PurchasePlanRevisionApiDto } from '../../../types/api/purchasingApi';

export const PLAN_REVISION_STATUS_LABELS: Record<string, string> = {
  draft: 'Nháp',
  pending_l1: 'Chờ duyệt L1',
  pending_l2: 'Chờ duyệt L2',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
};

export const PLAN_REVISION_STATUS_TONES: Record<string, StatusTone> = {
  draft: 'neutral',
  pending_l1: 'warning',
  pending_l2: 'info',
  approved: 'success',
  rejected: 'error',
};

export const PLAN_REVISION_CHANGE_LABELS: Record<string, string> = {
  unchanged: 'Giữ nguyên',
  modified: 'Sửa',
  added: 'Thêm',
  removed: 'Xóa',
};

export const PLAN_REVISION_CHANGE_TONES: Record<string, StatusTone> = {
  unchanged: 'neutral',
  modified: 'warning',
  added: 'success',
  removed: 'error',
};

export function planRevisionStatusLabel(status?: string | null): string {
  const key = (status ?? '').trim().toLowerCase();
  return PLAN_REVISION_STATUS_LABELS[key] ?? (status || '—');
}

export function planRevisionStatusTone(status?: string | null): StatusTone {
  const key = (status ?? '').trim().toLowerCase();
  return PLAN_REVISION_STATUS_TONES[key] ?? 'neutral';
}

export function planRevisionChangeLabel(changeType?: string | null): string {
  const key = (changeType ?? '').trim().toLowerCase();
  return PLAN_REVISION_CHANGE_LABELS[key] ?? 'Giữ nguyên';
}

export function planRevisionChangeTone(changeType?: string | null): StatusTone {
  const key = (changeType ?? '').trim().toLowerCase();
  return PLAN_REVISION_CHANGE_TONES[key] ?? 'neutral';
}

export function isOpenPlanRevisionStatus(status?: string | null): boolean {
  const key = (status ?? '').trim().toLowerCase();
  return key === 'draft' || key === 'pending_l1' || key === 'pending_l2' || key === 'rejected';
}

export function findActiveOpenPlanRevision(
  revisions: readonly PurchasePlanRevisionApiDto[],
): PurchasePlanRevisionApiDto | undefined {
  return [...revisions]
    .sort((a, b) => b.revisionNumber - a.revisionNumber)
    .find(r => isOpenPlanRevisionStatus(r.status));
}

export function findLatestApprovedPlanRevision(
  revisions: readonly PurchasePlanRevisionApiDto[],
): PurchasePlanRevisionApiDto | undefined {
  return [...revisions]
    .filter(r => (r.status ?? '').trim().toLowerCase() === 'approved')
    .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
}
