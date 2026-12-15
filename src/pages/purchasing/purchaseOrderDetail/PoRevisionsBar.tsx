import { useMemo } from 'react';
import { GitBranch } from 'lucide-react';
import type { PurchaseOrderRevisionApiDto } from '../../../types/api/purchasingApi';
import { findLatestApprovedPoRevision, poRevisionStatusLabel } from './poRevisionHelpers';

export interface PoRevisionsBarProps {
  revisions: readonly PurchaseOrderRevisionApiDto[];
  currentRevisionNumber?: number;
  selectedRevisionId?: number | null;
  onSelectRevision: (revision: PurchaseOrderRevisionApiDto) => void;
}

/** Thanh ngữ cảnh phiên bản PO đặt ngay trên thẻ tổng quan, đồng bộ style với KHMH. */
export function PoRevisionsBar({
  revisions,
  currentRevisionNumber = 1,
  selectedRevisionId,
  onSelectRevision,
}: PoRevisionsBarProps) {
  const sorted = useMemo(
    () => [...revisions].sort((a, b) => a.revisionNumber - b.revisionNumber),
    [revisions],
  );

  if (sorted.length === 0 && currentRevisionNumber <= 1) {
    return null;
  }

  const latestApproved = findLatestApprovedPoRevision(sorted);

  return (
    <nav className="pur-rev-strip" aria-label="Thanh chuyển phiên bản PO">
      <div className="pur-rev-strip__row">
        <div className="pur-rev-strip__group">
          <span className="pur-rev-strip__label">
            <GitBranch size={15} aria-hidden />
            <span>PHIÊN BẢN PO</span>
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
                    <span className="pur-rev-strip__pill-status">{poRevisionStatusLabel(rev.status)}</span>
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
