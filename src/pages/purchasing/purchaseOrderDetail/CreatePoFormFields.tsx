import FormField from '../../../components/ui/FormField';
import { Link } from 'react-router-dom';
import { ExternalLink, Info } from 'lucide-react';
import PlanAutocomplete from '../../../components/purchasing/PlanAutocomplete';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../../lib/wms/stockTerminology';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { poApprovalStatus, poPlacementStatus, PoStatusPill } from '../../../lib/purchasing/purchaseOrderStatus';
import type { PurchasePlanDetailApiDto, PurchasePlanApiDto, SupplierPayableSnapshotApiDto } from '../../../types/api/purchasingApi';
import type { SupplierApiDto } from '../../../types/wms';

type Props = {
  plans: PurchasePlanApiDto[];
  plansLoading: boolean;
  plan: PurchasePlanDetailApiDto | undefined;
  planLoading: boolean;
  planError: boolean;
  planErr: unknown;
  sourceKind: 'plan' | 'adhoc';
  onSelectSourceKind: (kind: 'plan' | 'adhoc') => void;
  planCode: string;
  supplierName: string;
  suppliers: string[];
  note: string;
  onNoteChange: (value: string) => void;
  onSelectPlan: (code: string) => void;
  onSelectSupplier: (name: string) => void;
  matchedSupplier: SupplierApiDto | null | undefined;
  dueDatePreview: string | null;
  payableSnapshot?: SupplierPayableSnapshotApiDto | null;
  payableSnapshotLoading?: boolean;
};

export function CreatePoFormFields({
  plans,
  plansLoading,
  plan,
  planLoading,
  planError,
  planErr,
  sourceKind,
  onSelectSourceKind,
  planCode,
  supplierName,
  suppliers,
  note,
  onNoteChange,
  onSelectPlan,
  onSelectSupplier,
  matchedSupplier,
  dueDatePreview,
  payableSnapshot,
  payableSnapshotLoading,
}: Props) {
  const sourceLabel = sourceKind === 'adhoc' ? 'phiếu phát sinh' : 'kế hoạch mua hàng';
  const sourceLabelTitle = sourceKind === 'adhoc' ? 'Phiếu phát sinh' : 'Kế hoạch mua hàng';
  const projectDisplayValue = plan
    ? (plan.targetScope === 'factory'
        ? FACTORY_WAREHOUSE_FULL_LABEL
        : formatProjectNameWithCode(plan.projectCode, plan.projectName))
    : '';
  return (
    <section className="pur-detail__card">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <FormField label="Nguồn" required className="min-w-0">
          <select
            className="form-input form-input-md w-full min-w-0"
            value={sourceKind}
            onChange={e => onSelectSourceKind(e.target.value as 'plan' | 'adhoc')}
            aria-label="Nguồn phiếu"
          >
            <option value="plan">Kế hoạch mua hàng</option>
            <option value="adhoc">Mua hàng phát sinh</option>
          </select>
        </FormField>
        <FormField label={`Mã ${sourceLabel}`} required className="min-w-0">
          <PlanAutocomplete
            value={planCode}
            onChange={onSelectPlan}
            plans={plans}
            disabled={plansLoading}
            placeholder={plansLoading ? 'Đang tải…' : `Tìm ${sourceLabel} còn đặt được…`}
            ariaLabel={`Mã ${sourceLabel}`}
            emptyMessage={`Không có ${sourceLabel} khớp.`}
          />
        </FormField>
        <FormField label={`Nhà cung cấp (theo ${sourceLabel})`} required className="min-w-0">
          <select
            className="form-input form-input-md w-full min-w-0"
            value={supplierName}
            disabled={!planCode || planLoading}
            onChange={e => onSelectSupplier(e.target.value)}
            aria-label={`Nhà cung cấp theo ${sourceLabel}`}
          >
            <option value="">
              {!planCode
                ? `Chọn ${sourceLabel} trước`
                : suppliers.length === 0
                  ? 'Không còn nhà cung cấp khả dụng'
                  : 'Chọn nhà cung cấp'}
            </option>
            {suppliers.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Dự án" className="lg:col-span-2 min-w-0">
          <input
            className="form-input form-input-md w-full min-w-0"
            readOnly
            value={projectDisplayValue}
            title={projectDisplayValue || undefined}
            aria-label={`Dự án (tự lấy từ ${sourceLabel})`}
          />
        </FormField>
        <FormField label="Ghi chú" className="lg:col-span-1 min-w-0">
          <input
            className="form-input form-input-md w-full min-w-0"
            value={note}
            onChange={e => onNoteChange(e.target.value)}
            aria-label="Ghi chú đơn hàng"
          />
        </FormField>
      </div>
      {planCode && !planLoading && !planError && plan?.relatedOrders && plan.relatedOrders.length > 0 ? (
        <div className="alert-banner alert-banner--info mt-3" role="status">
          <Info size={18} className="alert-banner__icon" aria-hidden />
          <div className="w-full">
            <p className="alert-banner__title">
              {sourceLabelTitle} <strong>{plan.code}</strong> hiện đã có {plan.relatedOrders.length} đơn mua hàng liên kết:
            </p>
            <div className="alert-banner__list flex flex-wrap gap-2 mt-1">
              {plan.relatedOrders.map(order => {
                const approval = poApprovalStatus(order.approvalStatus);
                const placement = poPlacementStatus(order.orderPlacementStatus);
                return (
                  <span
                    key={order.code}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs"
                    style={{
                      background: 'var(--md-surface)',
                      border: '1px solid var(--md-outline-variant02)',
                    }}
                  >
                    <Link
                      to={`/purchasing/orders/${encodeURIComponent(order.code)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="pur-pay-plan__po-link inline-flex items-center gap-0.5"
                      title="Mở đơn mua hàng trong tab mới"
                    >
                      {order.code}
                      <ExternalLink size={10} aria-hidden />
                    </Link>
                    <span>·</span>
                    <span>{order.supplierName || 'Chưa gắn nhà cung cấp'}</span>
                    <span>·</span>
                    <PoStatusPill label={approval.label} tone={approval.tone} />
                    <PoStatusPill label={placement.label} tone={placement.tone} />
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
      {planError ? (
        <p role="alert" className="pur-detail__alert">
          {getApiErrorMessage(planErr, `Không tải được chi tiết ${sourceLabel}.`)}
        </p>
      ) : null}
      {planCode && !planLoading && !planError && suppliers.length === 0 ? (
        <p role="status" className="pur-detail__muted">
          {sourceLabelTitle} này không còn nhà cung cấp nào có số lượng đặt được. Đóng kế hoạch trên danh sách kế hoạch mua hàng nếu đã hoàn tất.
        </p>
      ) : null}
      {supplierName && !matchedSupplier ? (
        <p role="alert" className="pur-detail__alert">
          Không đối chiếu được nhà cung cấp với danh mục. Vào <strong>Nhà cung cấp → Nhà cung cấp</strong> để tạo nhà cung cấp trùng tên và đặt hạn công nợ trước khi lưu đơn hàng.
        </p>
      ) : null}
      {matchedSupplier ? (
        <div
          className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          aria-label="Điều khoản thanh toán nhà cung cấp"
        >
          <div className="lg:col-span-2 h-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
              Nhà cung cấp đối chiếu
            </span>
            <strong className="mt-1 text-sm font-semibold text-[var(--md-on-surface)] break-words">
              {matchedSupplier.supplierName}
            </strong>
          </div>
          <div className="h-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
              Hạn thanh toán
            </span>
            <strong className="mt-1 text-sm font-semibold tabular-nums text-[var(--md-on-surface)]">
              {matchedSupplier.maxDebtDays} ngày
            </strong>
          </div>
          <div className="h-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
              Hạn thanh toán dự kiến
            </span>
            <strong className="mt-1 text-sm font-semibold tabular-nums text-[var(--md-on-surface)]">
              {dueDatePreview ? formatDateCell(dueDatePreview) : '—'}
            </strong>
          </div>
          <div className="h-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
              Công nợ hiện tại
            </span>
            <strong className="mt-1 text-sm font-semibold font-mono tabular-nums text-[var(--md-on-surface)]">
              {payableSnapshotLoading
                ? 'Đang tải…'
                : payableSnapshot
                  ? formatCurrencyFull(payableSnapshot.outstanding)
                  : '—'}
            </strong>
          </div>
          <div className="h-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
              Hạn mức công nợ
            </span>
            <strong className="mt-1 text-sm font-semibold font-mono tabular-nums text-[var(--md-on-surface)]">
              {payableSnapshot?.creditLimit
                ? formatCurrencyFull(payableSnapshot.creditLimit)
                : '—'}
            </strong>
          </div>
        </div>
      ) : (
        <p className="pur-detail__muted">
          Công nợ và điều khoản thanh toán hiển thị trên phiếu đơn hàng sau khi đối chiếu nhà cung cấp.
        </p>
      )}
      {payableSnapshot?.overdueCount ? (
        <p className="pur-detail__alert" role="status">
          {payableSnapshot.overdueCount} đề nghị thanh toán quá hạn ({formatCurrencyFull(payableSnapshot.overdueAmount)}).
        </p>
      ) : payableSnapshot && payableSnapshot.unpaidCount > 0 ? (
        <p className="pur-detail__muted">
          {payableSnapshot.unpaidCount} đề nghị thanh toán chưa thanh toán.
        </p>
      ) : null}
      {payableSnapshot?.overLimit ? (
        <p className="pur-detail__alert" role="alert">
          Công nợ hiện tại ({formatCurrencyFull(payableSnapshot.outstanding)}) đã vượt hạn mức
          ({formatCurrencyFull(payableSnapshot.creditLimit)}). Cân nhắc trước khi đặt thêm hàng từ nhà cung cấp này.
        </p>
      ) : null}
      {matchedSupplier ? (
        <p className="pur-detail__muted">
          <Link to={`/suppliers/debt?supplierId=${matchedSupplier.id}`}>Xem chi tiết công nợ</Link>
        </p>
      ) : null}
    </section>
  );
}
