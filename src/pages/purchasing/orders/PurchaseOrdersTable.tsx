import type { ComponentProps } from 'react';
import Dropdown from '../../../components/ui/Dropdown';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import Pagination from '../../../components/ui/Pagination';
import TableShell from '../../../components/ui/TableShell';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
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

const COL_COUNT_BASE = 12;

function formatVariancePercent(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  const formatted = Math.abs(rounded).toLocaleString('vi-VN', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${rounded > 0 ? '+' : '-'}${formatted}%`;
}

function PoApprovalStatusCell({ row }: { row: PurchaseOrderApiDto }) {
  const status = poApprovalStatus(row.approvalStatus);
  const normalized = row.approvalStatus?.trim().toLowerCase();
  const l1Approver = row.l1ApprovedByName?.trim() || '';
  const l1Time = formatDateTimeVi(row.l1ApprovedAt ?? undefined);
  const l2Approver = row.l2ApprovedByName?.trim() || '';
  const l2Time = formatDateTimeVi(row.l2ApprovedAt ?? undefined);
  const hasTwoLevelMeta = Boolean(l1Approver || l1Time || l2Approver || l2Time);

  const legacyApprover = !hasTwoLevelMeta && normalized === 'approved' ? (row.approvedByName?.trim() || '') : '';
  const legacyTime = !hasTwoLevelMeta && normalized === 'approved'
    ? formatDateTimeVi(row.approvedAt ?? undefined)
    : undefined;

  const rejectedBy = normalized === 'rejected' ? (row.rejectedByName?.trim() || '') : '';
  const rejectedTime = normalized === 'rejected' ? formatDateTimeVi(row.rejectedAt ?? undefined) : undefined;
  const rejectReason = normalized === 'rejected' ? (row.rejectReason?.trim() || '') : '';

  return (
    <div className="pur-plan-status-cell">
      <PoStatusPill label={status.label} tone={status.tone} />
      {hasTwoLevelMeta ? (
        <div className="pur-plan-status-meta">
          {l1Approver || l1Time ? (
            <div className="pur-plan-status-meta__item">
              {l1Approver ? (
                <div className="pur-plan-status-meta__name" title={`C1: ${l1Approver}`}>
                  {`C1: ${l1Approver}`}
                </div>
              ) : null}
              {l1Time ? <div className="tabular-nums">{l1Time}</div> : null}
            </div>
          ) : null}
          {l2Approver || l2Time ? (
            <div className="pur-plan-status-meta__item">
              {l2Approver ? (
                <div className="pur-plan-status-meta__name" title={`C2: ${l2Approver}`}>
                  {`C2: ${l2Approver}`}
                </div>
              ) : null}
              {l2Time ? <div className="tabular-nums">{l2Time}</div> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {legacyApprover || legacyTime ? (
        <div className="pur-plan-status-meta">
          <div className="pur-plan-status-meta__item">
            {legacyApprover ? (
              <div className="pur-plan-status-meta__name" title={legacyApprover}>
                {legacyApprover}
              </div>
            ) : null}
            {legacyTime ? <div className="tabular-nums">{legacyTime}</div> : null}
          </div>
        </div>
      ) : null}
      {rejectedBy || rejectedTime ? (
        <div className="pur-plan-status-meta">
          <div className="pur-plan-status-meta__item">
            {rejectedBy ? (
              <div className="pur-plan-status-meta__name" title={`Từ chối: ${rejectedBy}`}>
                {rejectedBy}
              </div>
            ) : null}
            {rejectedTime ? <div className="tabular-nums">{rejectedTime}</div> : null}
          </div>
        </div>
      ) : null}
      {rejectReason ? (
        <div className="pur-erp__muted text-xs mt-1" title={rejectReason}>
          {rejectReason}
        </div>
      ) : null}
    </div>
  );
}

interface PurchaseOrdersTableProps {
  items: PurchaseOrderApiDto[];
  isLoading: boolean;
  errorMessage: string | null;
  showActionsCol: boolean;
  onOpenOrder: (code: string) => void;
  rowActions: (row: PurchaseOrderApiDto) => DropdownItem[];
  pagination?: ComponentProps<typeof Pagination>;
}

export default function PurchaseOrdersTable({
  items,
  isLoading,
  errorMessage,
  showActionsCol,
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
          <th>Ngày tạo</th>
          <th>Mã PO</th>
          <th>KHMH</th>
          <th>Dự án</th>
          <th>Nhà cung cấp</th>
          <th className="pur-erp__th-num">Tổng tiền</th>
          <th className="pur-erp__th-status">Trạng thái</th>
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
        const varianceTitle = `Giá trị theo KHMH: ${formatCurrencyFull(planTotal)} (chênh lệch ${varianceAmount > 0 ? '+' : ''}${formatCurrencyFull(varianceAmount)})`;

        return (
          <tr
            key={row.code}
            className={isRejected ? 'cursor-pointer pur-erp__row--rejected' : 'cursor-pointer'}
            onClick={() => onOpenOrder(row.code)}
            {...getInteractiveRowProps(() => onOpenOrder(row.code), `Xem đơn hàng ${row.code}`)}
          >
            <td className="pur-erp__td-datetime">{formatDateTimeVi(row.createdAt) ?? '—'}</td>
            <td className="pur-erp__td-code" onClick={e => e.stopPropagation()}>
              <EntityCodeLink
                code={row.code}
                to={`/purchasing/orders/${encodeURIComponent(row.code)}`}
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
            <td className="pur-erp__td-status" onClick={e => e.stopPropagation()}>
              <PoApprovalStatusCell row={row} />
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
