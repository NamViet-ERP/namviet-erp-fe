import { useMemo } from 'react';
import { GitBranch } from 'lucide-react';
import type { PurchasePlanRevisionApiDto } from '../../../types/api/purchasingApi';
import { findLatestApprovedPlanRevision, planRevisionStatusLabel } from './planRevisionHelpers';

export interface PlanRevisionsBarProps {
  revisions: readonly PurchasePlanRevisionApiDto[];
  currentRevisionNumber?: number;
  selectedRevisionId?: number | null;
  kind?: string | null;
  onSelectRevision: (revision: PurchasePlanRevisionApiDto) => void;
}

/** Thanh ngữ cảnh phiên bản KHMH / MHPS đặt ngay trên thẻ tổng quan, đồng bộ style với PO. */
export function PlanRevisionsBar({
  revisions,
  currentRevisionNumber = 1,
  selectedRevisionId,
  kind,
  onSelectRevision,
}: PlanRevisionsBarProps) {
  const sorted = useMemo(
    () => [...revisions].sort((a, b) => a.revisionNumber - b.revisionNumber),
    [revisions],
  );

  if (sorted.length === 0 && currentRevisionNumber <= 1) {
    return null;
  }

  const latestApproved = findLatestApprovedPlanRevision(sorted);
  const isAdhoc = (kind ?? '').trim().toLowerCase() === 'adhoc';
  const titleLabel = isAdhoc ? 'PHIÊN BẢN MHPS' : 'PHIÊN BẢN KHMH';
  const navAriaLabel = isAdhoc ? 'Thanh chuyển phiên bản MHPS' : 'Thanh chuyển phiên bản KHMH';

  return (
    <nav className="pur-rev-strip" aria-label={navAriaLabel}>
      <div className="pur-rev-strip__row">
        <div className="pur-rev-strip__group">
          <span className="pur-rev-strip__label">
            <GitBranch size={15} aria-hidden />
            <span>{titleLabel}</span>
          </span>
          <div className="pur-rev-strip__pills">
            {sorted.length === 0 ? (
              <span className="pur-rev-strip__pill pur-rev-strip__pill--active-po">
                <span className="pur-rev-strip__active-dot" aria-hidden />
                <span className="pur-rev-strip__pill-ver">{`v${currentRevisionNumber}`}</span>
                <span aria-hidden>·</span>
                <span className="pur-rev-strip__pill-status">Đã duyệt</span>
                <span className="pur-rev-strip__active-tag">Đang áp dụng</span>
              </span>
            ) : (
              sorted.map(rev => {
                const isSelected = selectedRevisionId === rev.id;
                const isActiveApproved = latestApproved?.id === rev.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => onSelectRevision(rev)}
                    className={[
                      'pur-rev-strip__pill',
                      isSelected ? 'pur-rev-strip__pill--current' : '',
                      isActiveApproved ? 'pur-rev-strip__pill--active-po' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {isActiveApproved ? <span className="pur-rev-strip__active-dot" aria-hidden /> : null}
                    <span className="pur-rev-strip__pill-ver">{`v${rev.revisionNumber}`}</span>
                    <span aria-hidden>·</span>
                    <span className="pur-rev-strip__pill-status">{planRevisionStatusLabel(rev.status)}</span>
                    {isActiveApproved ? (
                      <span className="pur-rev-strip__active-tag">Đang áp dụng</span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
