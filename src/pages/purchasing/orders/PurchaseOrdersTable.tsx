import type { ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { Check, Send } from 'lucide-react';
import ApprovalActorBlock from '../../../components/shared/ApprovalActorBlock';
import Dropdown from '../../../components/ui/Dropdown';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import Pagination from '../../../components/ui/Pagination';
import TableShell from '../../../components/ui/TableShell';
import VoucherCodeCell from '../../../components/warehouse/VoucherCodeCell';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { FACTORY_WAREHOUSE_LABEL } from '../../../lib/wms/stockTerminology';
import {
  PoStatusPill,
  poApprovalStatus,
  poDeliveryStatus,
  poPaymentStatus,
  poPaymentWarningStatus,
  poPlacementStatus,
} from '../../../lib/purchasing/purchaseOrderStatus';
import type { DropdownItem } from '../../../types';
import type { PurchaseOrderApiDto } from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { planStatusLabel } from '../plans/planStatusHelpers';

const COL_COUNT_BASE = 11;

function formatVariancePercent(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  const formatted = Math.abs(rounded).toLocaleString('vi-VN', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${rounded > 0 ? '+' : '-'}${formatted}%`;
}

function PoApprovalStatusCell({
  row,
  canSubmit,
  canApproveL1,
  canApproveL2,
  actionBusy,
  onSubmit,
  onApproveL1,
  onApproveL2,
}: {
  row: PurchaseOrderApiDto;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  actionBusy: boolean;
  onSubmit: (code: string) => void;
  onApproveL1: (code: string) => void;
  onApproveL2: (code: string) => void;
}) {
  const status = poApprovalStatus(row.approvalStatus);
  const normalized = row.approvalStatus?.trim().toLowerCase();
  const hasL1 = Boolean(row.l1ApprovedByName?.trim() || row.l1ApprovedAt);
  const hasL2 = Boolean(row.l2ApprovedByName?.trim() || row.l2ApprovedAt);
  const hasTwoLevel = hasL1 || hasL2;
  const hasLegacy = !hasTwoLevel && normalized === 'approved' && Boolean(row.approvedByName?.trim() || row.approvedAt);
  const isRejected = normalized === 'rejected';
  const rejectReason = isRejected ? (row.rejectReason?.trim() || '') : '';

  let statusPill = <PoStatusPill label={status.label} tone={status.tone} />;

  if (normalized === 'draft' && canSubmit) {
    statusPill = (
      <button
        type="button"
        className="pur-erp__pill pur-erp__pill--neutral pur-erp__approve-btn"
        title="Nhấn để gửi duyệt đơn hàng"
        aria-label={`Gửi duyệt PO ${row.code}`}
        disabled={actionBusy}
        onClick={e => {
          e.stopPropagation();
          onSubmit(row.code);
        }}
      >
        Nháp
        <span className="pur-erp__approve-mark" aria-hidden>
          <Send size={10} strokeWidth={2.2} />
        </span>
      </button>
    );
  } else if (normalized === 'pending_l1' && canApproveL1) {
    statusPill = (
      <button
        type="button"
        className="pur-erp__pill pur-erp__pill--warn pur-erp__approve-btn"
        title="Nhấn để duyệt cấp 1"
        aria-label={`Duyệt cấp 1 PO ${row.code}`}
        disabled={actionBusy}
        onClick={e => {
          e.stopPropagation();
          onApproveL1(row.code);
        }}
      >
        Chờ duyệt cấp 1
        <span className="pur-erp__approve-mark" aria-hidden>
          <Check size={10} strokeWidth={2.5} />
        </span>
      </button>
    );
  } else if (normalized === 'pending_l2' && canApproveL2) {
    statusPill = (
      <button
        type="button"
        className="pur-erp__pill pur-erp__pill--info pur-erp__approve-btn"
        title="Nhấn để duyệt cấp 2"
        aria-label={`Duyệt cấp 2 PO ${row.code}`}
        disabled={actionBusy}
        onClick={e => {
          e.stopPropagation();
          onApproveL2(row.code);
        }}
      >
        Chờ duyệt cấp 2
        <span className="pur-erp__approve-mark" aria-hidden>
          <Check size={10} strokeWidth={2.5} />
        </span>
      </button>
    );
  }

  return (
    <div className="nv-approval-cell nv-approval-cell--center">
      {statusPill}
      {hasL1 ? (
        <ApprovalActorBlock
          levelLabel="Cấp 1"
          name={row.l1ApprovedByName}
          at={row.l1ApprovedAt}
        />
      ) : null}
      {hasL2 ? (
        <ApprovalActorBlock
          levelLabel="Cấp 2"
          name={row.l2ApprovedByName}
          at={row.l2ApprovedAt}
        />
      ) : null}
      {hasLegacy ? (
        <ApprovalActorBlock
          name={row.approvedByName}
          at={row.approvedAt}
          align="center"
        />
      ) : null}
      {isRejected && (row.rejectedByName?.trim() || row.rejectedAt) ? (
        <ApprovalActorBlock
          name={row.rejectedByName}
          at={row.rejectedAt}
          align="center"
        />
      ) : null}
      {rejectReason ? (
        <span className="nv-approval-actor__time" title={rejectReason}>
          {rejectReason}
        </span>
      ) : null}
      {row.pendingRevisionId != null && row.pendingRevisionStatus ? (
        <Link
          to={`/purchasing/orders/${encodeURIComponent(row.code)}?revisionId=${row.pendingRevisionId}`}
          onClick={e => e.stopPropagation()}
          className="pur-plan-code-cell__pending mt-1"
          title={`Mở bản điều chỉnh v${row.pendingRevisionNumber ?? '?'} (${planStatusLabel(row.pendingRevisionStatus)})`}
        >
          {`v${row.pendingRevisionNumber ?? '?'} · ${planStatusLabel(row.pendingRevisionStatus)}`}
        </Link>
      ) : null}
    </div>
  );
}

interface PurchaseOrdersTableProps {
  items: PurchaseOrderApiDto[];
  isLoading: boolean;
  errorMessage: string | null;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  actionBusy: boolean;
  showActionsCol: boolean;
  onSubmit: (code: string) => void;
  onApproveL1: (code: string) => void;
  onApproveL2: (code: string) => void;
  onOpenOrder: (code: string) => void;
  rowActions: (row: PurchaseOrderApiDto) => DropdownItem[];
  pagination?: ComponentProps<typeof Pagination>;
}

export default function PurchaseOrdersTable({
  items,
  isLoading,
  errorMessage,
  canSubmit,
  canApproveL1,
  canApproveL2,
  actionBusy,
  showActionsCol,
  onSubmit,
  onApproveL1,
  onApproveL2,
  onOpenOrder,
  rowActions,
  pagination,
}: PurchaseOrdersTableProps) {
  const colCount = COL_COUNT_BASE + (showActionsCol ? 1 : 0);

  return (
    <TableShell
      stickyPageHeader
      tableClassName="pur-erp__table pur-erp__table--po"
      colSpan={colCount}
      loading={isLoading}
      skeletonRows={8}
      error={errorMessage}
      isEmpty={items.length === 0}
      emptyMessage="Chưa có đơn hàng khớp bộ lọc."
      pagination={pagination}
      header={(
        <tr>
          <th>Mã PO</th>
          <th>KHMH</th>
          <th>Dự án</th>
          <th>Nhà cung cấp</th>
          <th className="pur-erp__th-num">Tổng tiền</th>
          <th className="pur-erp__th-status pur-erp__th-status--approval">Trạng thái</th>
          <th className="pur-erp__th-status">Trạng thái đặt</th>
          <th className="pur-erp__th-status">Trạng thái giao</th>
          <th className="pur-erp__th-status">Tình trạng thanh toán</th>
          <th className="pur-erp__th-status">Cảnh báo thanh toán</th>
          <th>Ghi chú</th>
          {showActionsCol ? <th className="table-sticky-col-end">Tác vụ</th> : null}
        </tr>
      )}
    >
      {items.map(row => {
        const placement = poPlacementStatus(row.orderPlacementStatus);
        const delivery = poDeliveryStatus(row.deliveryStatus);
        const payment = poPaymentStatus(row.paymentStatus);
        const warning = poPaymentWarningStatus(row.paymentWarning);
        const actions = showActionsCol ? rowActions(row) : [];

        const isRejected = row.approvalStatus?.trim().toLowerCase() === 'rejected';
        const varianceAmount = row.priceVarianceAmount ?? 0;
        const hasVariance = Math.abs(varianceAmount) >= 1;
        const planTotal = row.planTotalAmount ?? 0;
        const variancePct = row.priceVariancePercent
          ?? (planTotal > 0 ? (varianceAmount / planTotal) * 100 : null);
        const varianceLabel = variancePct !== null && Math.abs(variancePct) >= 0.05
          ? formatVariancePercent(variancePct)
          : `${varianceAmount > 0 ? '+' : '-'}${formatCurrencyFull(Math.abs(varianceAmount))}`;
        const varianceTitle = `Giá trị theo kế hoạch: ${formatCurrencyFull(planTotal)} (chênh lệch ${varianceAmount > 0 ? '+' : ''}${formatCurrencyFull(varianceAmount)})`;

        const displayVersion = row.currentRevisionNumber ?? 1;
        const displayCount = Math.max(row.revisionCount ?? 1, displayVersion);
        const hasPendingRev = row.pendingRevisionId != null && Boolean(row.pendingRevisionStatus);
        const pendingRevHref = hasPendingRev
          ? `/purchasing/orders/${encodeURIComponent(row.code)}?revisionId=${row.pendingRevisionId}`
          : null;
        const pendingRevStatusText = hasPendingRev ? planStatusLabel(row.pendingRevisionStatus) : '';

        return (
          <tr
            key={row.code}
            className={isRejected ? 'cursor-pointer pur-erp__row--rejected' : 'cursor-pointer'}
            onClick={() => onOpenOrder(row.code)}
            {...getInteractiveRowProps(() => onOpenOrder(row.code), `Xem đơn hàng ${row.code}`)}
          >
            <td className="pur-erp__td-code" onClick={e => e.stopPropagation()}>
              <VoucherCodeCell
                code={row.code}
                to={`/purchasing/orders/${encodeURIComponent(row.code)}`}
                voucher={{ createdAt: row.createdAt, createdBy: row.createdByName }}
                codeBadge={
                  displayCount > 1 || displayVersion > 1 ? (
                    <span className="pur-plan-code-cell__ver">
                      {`v${displayVersion}`}
                      {displayCount > 1 ? ` (${displayCount} phiên bản)` : ''}
                    </span>
                  ) : undefined
                }
                subline={
                  pendingRevHref ? (
                    <Link
                      to={pendingRevHref}
                      onClick={e => e.stopPropagation()}
                      className="pur-plan-code-cell__pending"
                    >
                      {`Điều chỉnh v${row.pendingRevisionNumber ?? '?'}: ${pendingRevStatusText}`}
                    </Link>
                  ) : undefined
                }
              />
            </td>
            <td className="pur-erp__td-code" onClick={e => e.stopPropagation()}>
              {row.planCode ? (
                <EntityCodeLink
                  code={row.planCode}
                  to={
                    row.planCode.toUpperCase().startsWith('MHPS-')
                      ? `/purchasing/adhoc/${encodeURIComponent(row.planCode)}`
                      : `/purchasing/plans/${encodeURIComponent(row.planCode)}`
                  }
                />
              ) : (
                '—'
              )}
            </td>
            <td className="pur-erp__td-project">
              {row.targetScope === 'factory'
                ? FACTORY_WAREHOUSE_LABEL
                : formatProjectNameWithCode(row.projectCode, row.projectName)}
            </td>
            <td>{row.supplierName || '—'}</td>
            <td className="pur-erp__td-num tabular-nums font-mono">
              <div>{formatCurrencyFull(row.totalAmount)}</div>
              {(row.vatAmount ?? 0) > 0 ? (
                <div className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">
                  Sau VAT: {formatCurrencyFull(row.totalAfterVat ?? (row.totalAmount + (row.vatAmount ?? 0)))}
                </div>
              ) : null}
              {hasVariance ? (
                <div
                  className={`text-xs font-medium mt-0.5 ${
                    varianceAmount < 0
                      ? 'text-[var(--md-success)]'
                      : 'text-[var(--md-error)]'
                  }`}
                  title={varianceTitle}
                >
                  {varianceLabel}
                </div>
              ) : null}
            </td>
            <td className="pur-erp__td-status pur-erp__td-status--approval" onClick={e => e.stopPropagation()}>
              <PoApprovalStatusCell
                row={row}
                canSubmit={canSubmit}
                canApproveL1={canApproveL1}
                canApproveL2={canApproveL2}
                actionBusy={actionBusy}
                onSubmit={onSubmit}
                onApproveL1={onApproveL1}
                onApproveL2={onApproveL2}
              />
            </td>
            <td className="pur-erp__td-status">
              <PoStatusPill label={placement.label} tone={placement.tone} />
            </td>
            <td className="pur-erp__td-status">
              <PoStatusPill label={delivery.label} tone={delivery.tone} />
            </td>
            <td className="pur-erp__td-status">
              <PoStatusPill label={payment.label} tone={payment.tone} />
            </td>
            <td className="pur-erp__td-status">
              <PoStatusPill label={warning.label} tone={warning.tone} />
            </td>
            <td>{row.note || '—'}</td>
            {showActionsCol ? (
              <td className="text-center table-sticky-col-end" onClick={e => e.stopPropagation()}>
                {actions.length > 0 ? (
                  <Dropdown trigger="Tác vụ" items={actions} />
                ) : null}
              </td>
            ) : null}
          </tr>
        );
      })}
    </TableShell>
  );
}
