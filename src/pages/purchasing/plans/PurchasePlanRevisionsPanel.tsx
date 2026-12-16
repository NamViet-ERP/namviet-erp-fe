import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GitBranch, Info } from 'lucide-react';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import TableShell from '../../../components/ui/TableShell';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import type {
  PurchasePlanDetailApiDto,
  PurchasePlanRevisionSummaryApiDto,
} from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { planStatusBadgeClass, planStatusLabel } from './planStatusHelpers';

interface PurchasePlanVersionStripProps {
  currentCode: string;
  currentStatus: string;
  revisions?: PurchasePlanRevisionSummaryApiDto[] | null;
  listPath: string;
  label?: string;
}

function isApprovedStatus(status?: string | null): boolean {
  return status === 'approved' || status === 'active';
}

function isActiveApprovedRevision(rev: PurchasePlanRevisionSummaryApiDto): boolean {
  return Boolean(rev.isLatestRevision && isApprovedStatus(rev.status));
}

function sortRevisionsAsc(revisions: readonly PurchasePlanRevisionSummaryApiDto[]) {
  return [...revisions].sort((a, b) => a.revisionNumber - b.revisionNumber);
}

/** Thanh ngữ cảnh phiên bản KHMH đặt ngay dưới PageHeader để chuyển nhanh v1/v2. */
export function PurchasePlanVersionStrip({
  currentCode,
  currentStatus,
  revisions,
  listPath,
  label = 'Phiên bản KHMH',
}: PurchasePlanVersionStripProps) {
  const sorted = useMemo(
    () => (revisions && revisions.length > 0 ? sortRevisionsAsc(revisions) : []),
    [revisions],
  );

  if (sorted.length === 0) return null;

  const currentRev = sorted.find(r => r.code === currentCode);
  const latestRev = sorted[sorted.length - 1];
  const activeApprovedRev = sorted.find(isActiveApprovedRevision);

  let contextNotice: {
    tone: 'info' | 'warn';
    text: string;
    target?: { code: string; label: string };
  } | null = null;

  if (currentRev && latestRev && currentRev.code !== latestRev.code) {
    if (activeApprovedRev && activeApprovedRev.code !== currentRev.code) {
      contextNotice = {
        tone: 'warn',
        text: `Đang xem v${currentRev.revisionNumber}. Phiên bản v${activeApprovedRev.revisionNumber} (${activeApprovedRev.code}) đang áp dụng để tạo PO.`,
        target: { code: activeApprovedRev.code, label: `Xem v${activeApprovedRev.revisionNumber} đang áp dụng` },
      };
    } else if (isApprovedStatus(currentStatus)) {
      contextNotice = {
        tone: 'info',
        text: `v${currentRev.revisionNumber} đang áp dụng tạo PO · Đã có bản điều chỉnh v${latestRev.revisionNumber} (${planStatusLabel(latestRev.status)}).`,
        target: { code: latestRev.code, label: `Mở v${latestRev.revisionNumber}` },
      };
    } else {
      contextNotice = {
        tone: 'warn',
        text: `Đang xem v${currentRev.revisionNumber}. Đã có phiên bản mới hơn v${latestRev.revisionNumber} (${planStatusLabel(latestRev.status)}).`,
        target: { code: latestRev.code, label: `Mở v${latestRev.revisionNumber}` },
      };
    }
  } else if (
    currentRev
    && !isApprovedStatus(currentStatus)
    && activeApprovedRev
    && activeApprovedRev.code !== currentRev.code
  ) {
    contextNotice = {
      tone: 'info',
      text: `Bản điều chỉnh v${currentRev.revisionNumber} (${planStatusLabel(currentStatus)}) chưa thay thế bản đang chạy — PO vẫn tạo từ v${activeApprovedRev.revisionNumber} (${activeApprovedRev.code}).`,
      target: { code: activeApprovedRev.code, label: `Xem v${activeApprovedRev.revisionNumber} đang áp dụng` },
    };
  }

  return (
    <nav className="pur-rev-strip" aria-label="Thanh chuyển phiên bản KHMH">
      <div className="pur-rev-strip__row">
        <div className="pur-rev-strip__group">
          <span className="pur-rev-strip__label">
            <GitBranch size={15} aria-hidden />
            <span>{label}</span>
          </span>
          <div className="pur-rev-strip__pills">
            {sorted.map(rev => {
              const isCurrent = rev.code === currentCode;
              const isActive = isActiveApprovedRevision(rev);
              return (
                <Link
                  key={rev.code}
                  to={`${listPath}/${encodeURIComponent(rev.code)}`}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={[
                    'pur-rev-strip__pill',
                    isCurrent ? 'pur-rev-strip__pill--current' : '',
                    isActive ? 'pur-rev-strip__pill--active-po' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {isActive ? <span className="pur-rev-strip__active-dot" aria-hidden /> : null}
                  <span className="pur-rev-strip__pill-ver">{`v${rev.revisionNumber}`}</span>
                  <span aria-hidden>·</span>
                  <span className="pur-rev-strip__pill-code">{rev.code}</span>
                  <span aria-hidden>·</span>
                  <span className="pur-rev-strip__pill-status">{planStatusLabel(rev.status)}</span>
                  {isActive ? (
                    <span className="pur-rev-strip__active-tag">Đang áp dụng</span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>

        {contextNotice ? (
          <div className={`pur-rev-strip__notice pur-rev-strip__notice--${contextNotice.tone}`} role="status">
            <Info size={14} className="pur-rev-strip__notice-icon" aria-hidden />
            <span>{contextNotice.text}</span>
            {contextNotice.target ? (
              <Link
                to={`${listPath}/${encodeURIComponent(contextNotice.target.code)}`}
                className="pur-rev-strip__jump"
              >
                <span>{contextNotice.target.label}</span>
                <ArrowRight size={13} aria-hidden />
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </nav>
  );
}

interface PurchasePlanRevisionsCardProps {
  plan: PurchasePlanDetailApiDto;
  listPath: string;
}

function renderDelta(diff: number | null) {
  if (diff === null) {
    return <span className="pur-rev-diff pur-rev-diff--base">Bản gốc</span>;
  }
  if (diff === 0) {
    return <span className="pur-rev-diff pur-rev-diff--zero">Không đổi</span>;
  }
  if (diff > 0) {
    return <span className="pur-rev-diff pur-rev-diff--up">{`+${formatCurrencyFull(diff)}`}</span>;
  }
  return <span className="pur-rev-diff pur-rev-diff--down">{`-${formatCurrencyFull(Math.abs(diff))}`}</span>;
}

/** Bảng lịch sử & so sánh các phiên bản KHMH — đặt phía trên bảng chi tiết dòng vật tư. */
export function PurchasePlanRevisionsCard({ plan, listPath }: PurchasePlanRevisionsCardProps) {
  const sortedRevisions = useMemo(
    () => (plan.revisions && plan.revisions.length > 0 ? sortRevisionsAsc(plan.revisions) : []),
    [plan.revisions],
  );

  if (sortedRevisions.length > 0) {
    return (
      <section className="pur-detail__card pur-rev-card" aria-label="Lịch sử phiên bản">
        <div className="pur-rev-card__head">
          <div>
            <h2 className="pur-detail__section-title pur-rev-card__title">
              Các phiên bản KHMH ({sortedRevisions.length})
            </h2>
            <p className="pur-rev-card__subtitle">
              Mỗi lần điều chỉnh tạo một phiên bản mới; phiên bản đã duyệt mới nhất được dùng để lập PO.
            </p>
          </div>
        </div>
        <TableShell
          stickyPageHeader
          className="pur-detail__table-wrap pur-rev-table-wrap"
          tableClassName="pur-erp__table pur-rev-table"
          colSpan={8}
          header={(
            <tr>
              <th>Phiên bản</th>
              <th>Mã KHMH</th>
              <th className="pur-erp__th-status">Trạng thái</th>
              <th>Ngày tạo</th>
              <th>Người lập</th>
              <th className="pur-erp__th-num">Giá trị mua hàng</th>
              <th className="pur-erp__th-num">Chênh lệch</th>
              <th className="pur-erp__th-actions">Thao tác</th>
            </tr>
          )}
        >
          {sortedRevisions.map((rev, index) => {
            const isCurrent = rev.code === plan.code;
            const isActiveApproved = isActiveApprovedRevision(rev);
            const delta = index === 0
              ? null
              : (rev.purchaseTotal ?? 0) - (sortedRevisions[index - 1].purchaseTotal ?? 0);

            return (
              <tr key={rev.code} className={isCurrent ? 'pur-rev-table__row--current' : undefined}>
                <td className="whitespace-nowrap">
                  <div className="pur-rev-table__version-cell">
                    <span className={`pur-rev-badge${isCurrent ? ' pur-rev-badge--current' : ''}`}>
                      {`v${rev.revisionNumber}`}
                    </span>
                    {isCurrent ? (
                      <span className="pur-erp__pill pur-erp__pill--neutral whitespace-nowrap">
                        Đang xem
                      </span>
                    ) : null}
                    {isActiveApproved ? (
                      <span className="pur-erp__pill pur-erp__pill--ok whitespace-nowrap">
                        Đang áp dụng (tạo PO)
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="pur-erp__td-code">
                  <EntityCodeLink
                    code={rev.code}
                    to={`${listPath}/${encodeURIComponent(rev.code)}`}
                  />
                </td>
                <td className="pur-erp__td-status">
                  <span className={`pur-plan-status ${planStatusBadgeClass(rev.status)} whitespace-nowrap`}>
                    {planStatusLabel(rev.status)}
                  </span>
                </td>
                <td className="tabular-nums whitespace-nowrap">{formatDateTimeVi(rev.createdAt) ?? '—'}</td>
                <td>{rev.createdByName || '—'}</td>
                <td className="pur-erp__td-num tabular-nums font-medium">
                  {formatCurrencyFull(rev.purchaseTotal)}
                </td>
                <td className="pur-erp__td-num tabular-nums whitespace-nowrap">
                  {renderDelta(delta)}
                </td>
                <td className="pur-erp__td-actions whitespace-nowrap">
                  {isCurrent ? (
                    <span className="pur-rev-table__current-action">Đang xem</span>
                  ) : (
                    <Link
                      to={`${listPath}/${encodeURIComponent(rev.code)}`}
                      className="btn btn-outlined btn-sm pur-rev-table__open-btn"
                    >
                      Mở phiên bản
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </TableShell>
      </section>
    );
  }

  if (plan.supersedesPlanCode || plan.supersededByPlanCode || (plan.revisionNumber ?? 1) > 1) {
    return (
      <section className="pur-detail__card" aria-label="Lịch sử phiên bản">
        <div className="pur-detail__meta">
          <div className="pur-detail__field">
            <div className="pur-detail__field-label">Phiên bản</div>
            <div className="pur-detail__field-value">{`v${plan.revisionNumber ?? 1}`}</div>
          </div>
          {plan.rootPlanCode ? (
            <div className="pur-detail__field">
              <div className="pur-detail__field-label">Kế hoạch gốc</div>
              <div className="pur-detail__field-value">
                <EntityCodeLink
                  code={plan.rootPlanCode}
                  to={`${listPath}/${encodeURIComponent(plan.rootPlanCode)}`}
                />
              </div>
            </div>
          ) : null}
          {plan.supersedesPlanCode ? (
            <div className="pur-detail__field">
              <div className="pur-detail__field-label">Phiên bản trước</div>
              <div className="pur-detail__field-value">
                <EntityCodeLink
                  code={plan.supersedesPlanCode}
                  to={`${listPath}/${encodeURIComponent(plan.supersedesPlanCode)}`}
                />
              </div>
            </div>
          ) : null}
          {plan.supersededByPlanCode ? (
            <div className="pur-detail__field">
              <div className="pur-detail__field-label">Phiên bản thay thế</div>
              <div className="pur-detail__field-value">
                <EntityCodeLink
                  code={plan.supersededByPlanCode}
                  to={`${listPath}/${encodeURIComponent(plan.supersededByPlanCode)}`}
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return null;
}
