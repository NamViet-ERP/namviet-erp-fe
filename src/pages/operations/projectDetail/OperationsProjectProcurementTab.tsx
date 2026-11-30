import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, RefreshCw, ShoppingCart } from 'lucide-react';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import TableShell from '../../../components/ui/TableShell';
import { useProjectPurchasingProgress } from '../../../hooks/useProjects';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { formatDateCell } from '../../../lib/hrm/formatters';
import {
  dueAwareStatus,
  purchasingProgressMeta,
  type PurchasingProgressTone,
} from '../../../lib/wms/purchasingProgressStatus';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import type { StatusKey } from '../../../types';

interface OperationsProjectProcurementTabProps {
  projectCode: string;
}

function progressToneToStatus(tone: PurchasingProgressTone): StatusKey {
  if (tone === 'ok') return 'approved';
  if (tone === 'late') return 'rejected';
  if (tone === 'live') return 'pending';
  return 'draft';
}

export default function OperationsProjectProcurementTab({
  projectCode,
}: OperationsProjectProcurementTabProps) {
  const progressQ = useProjectPurchasingProgress(projectCode);
  const groups = progressQ.data ?? [];
  const plans = groups.flatMap(g => g.plans ?? []);
  const orders = groups.flatMap(g => g.orders ?? []);
  const errorMessage = progressQ.isError
    ? getApiErrorMessage(progressQ.error, 'Không tải được dữ liệu KHMH/MHPS và đơn đặt hàng.')
    : null;

  return (
    <div className="p-4 sm:p-5 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-3.5">
        <div className="text-sm text-[var(--md-on-surface-variant)]">
          Tổng hợp <strong>{plans.length}</strong> kế hoạch mua hàng (KHMH/MHPS) và{' '}
          <strong>{orders.length}</strong> đơn đặt hàng (PO) gắn với dự án{' '}
          <strong className="font-mono text-[var(--md-on-surface)]">{projectCode}</strong>.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {progressQ.isError ? (
            <Button
              type="button"
              variant="tonal"
              size="sm"
              leftIcon={RefreshCw}
              onClick={() => void progressQ.refetch()}
            >
              Thử lại
            </Button>
          ) : null}
          <Link
            to={`/operations/projects?project=${encodeURIComponent(projectCode)}`}
            className="btn btn-outlined btn-sm inline-flex items-center gap-1.5"
          >
            <span>Xem Gantt cung ứng</span>
            <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      </div>

      {/* Plans table */}
      <div className="space-y-2.5">
        <h3 className="text-base font-semibold text-[var(--md-on-surface)] flex items-center gap-2 m-0">
          <ClipboardList size={18} className="text-[var(--md-primary)]" aria-hidden />
          <span>Kế hoạch mua hàng (KHMH / MHPS)</span>
        </h3>

        <TableShell
          tableClassName="wms-inventory-table"
          colSpan={7}
          loading={progressQ.isLoading}
          skeletonRows={4}
          error={errorMessage}
          isEmpty={plans.length === 0}
          emptyIcon={ClipboardList}
          emptyMessage={`Dự án ${projectCode} chưa có kế hoạch mua hàng (KHMH/MHPS).`}
          header={(
            <tr>
              <th className="table-header-cell whitespace-nowrap">Mã kế hoạch</th>
              <th className="table-header-cell whitespace-nowrap">Loại</th>
              <th className="table-header-cell whitespace-nowrap">Ngày bắt đầu</th>
              <th className="table-header-cell whitespace-nowrap">Hạn hoàn thành</th>
              <th className="table-header-cell text-right whitespace-nowrap">Đã nhận / Đặt</th>
              <th className="table-header-cell text-right whitespace-nowrap">Tiến độ</th>
              <th className="table-header-cell text-center whitespace-nowrap">Trạng thái</th>
            </tr>
          )}
        >
          {plans.map(plan => {
            const meta = purchasingProgressMeta(dueAwareStatus(plan.status, plan.plannedEnd));
            return (
              <tr key={plan.planCode} className="table-row">
                <td className="table-cell whitespace-nowrap">
                  <EntityCodeLink
                    code={plan.planCode}
                    to={`/purchasing/plans/${encodeURIComponent(plan.planCode)}`}
                  />
                </td>
                <td className="table-cell whitespace-nowrap">
                  {plan.kind === 'adhoc' ? 'Mua phát sinh' : 'Kế hoạch mua hàng'}
                </td>
                <td className="table-cell whitespace-nowrap tabular-nums">
                  {formatDateCell(plan.plannedStart)}
                </td>
                <td className="table-cell whitespace-nowrap tabular-nums">
                  {formatDateCell(plan.plannedEnd)}
                </td>
                <td className="table-cell text-right whitespace-nowrap tabular-nums">
                  {fmtStockQty(plan.received)} / {fmtStockQty(plan.ordered)}
                </td>
                <td className="table-cell text-right whitespace-nowrap tabular-nums font-semibold">
                  {plan.percentComplete}%
                </td>
                <td className="table-cell text-center whitespace-nowrap">
                  <Badge status={progressToneToStatus(meta.tone)} label={meta.label} />
                </td>
              </tr>
            );
          })}
        </TableShell>
      </div>

      {/* Orders table */}
      <div className="space-y-2.5">
        <h3 className="text-base font-semibold text-[var(--md-on-surface)] flex items-center gap-2 m-0">
          <ShoppingCart size={18} className="text-[var(--md-primary)]" aria-hidden />
          <span>Đơn đặt hàng (PO)</span>
        </h3>

        <TableShell
          tableClassName="wms-inventory-table"
          colSpan={7}
          loading={progressQ.isLoading}
          skeletonRows={4}
          error={errorMessage}
          isEmpty={orders.length === 0}
          emptyIcon={ShoppingCart}
          emptyMessage={`Dự án ${projectCode} chưa có đơn đặt hàng (PO).`}
          header={(
            <tr>
              <th className="table-header-cell whitespace-nowrap">Mã PO</th>
              <th className="table-header-cell whitespace-nowrap">KHMH gốc</th>
              <th className="table-header-cell">Nhà cung cấp</th>
              <th className="table-header-cell whitespace-nowrap">Hạn giao hàng</th>
              <th className="table-header-cell text-right whitespace-nowrap">Đã giao / Đặt</th>
              <th className="table-header-cell text-right whitespace-nowrap">Tiến độ</th>
              <th className="table-header-cell text-center whitespace-nowrap">Trạng thái</th>
            </tr>
          )}
        >
          {orders.map(order => {
            const meta = purchasingProgressMeta(dueAwareStatus(order.status, order.plannedEnd));
            return (
              <tr key={order.poCode} className="table-row">
                <td className="table-cell whitespace-nowrap">
                  <EntityCodeLink
                    code={order.poCode}
                    to={`/purchasing/orders/${encodeURIComponent(order.poCode)}`}
                  />
                </td>
                <td className="table-cell whitespace-nowrap">
                  {order.planCode ? (
                    <EntityCodeLink
                      code={order.planCode}
                      to={`/purchasing/plans/${encodeURIComponent(order.planCode)}`}
                    />
                  ) : (
                    <span className="hrm-empty-cell">-</span>
                  )}
                </td>
                <td className="table-cell">
                  {order.supplierName?.trim() || <span className="hrm-empty-cell">-</span>}
                </td>
                <td className="table-cell whitespace-nowrap tabular-nums">
                  {formatDateCell(order.plannedEnd)}
                </td>
                <td className="table-cell text-right whitespace-nowrap tabular-nums">
                  {fmtStockQty(order.received)} / {fmtStockQty(order.ordered)}
                </td>
                <td className="table-cell text-right whitespace-nowrap tabular-nums font-semibold">
                  {order.percentComplete}%
                </td>
                <td className="table-cell text-center whitespace-nowrap">
                  <Badge status={progressToneToStatus(meta.tone)} label={meta.label} />
                </td>
              </tr>
            );
          })}
        </TableShell>
      </div>
    </div>
  );
}
