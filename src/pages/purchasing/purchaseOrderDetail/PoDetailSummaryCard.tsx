import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatDateCell, formatDateTimeVi } from '../../../lib/hrm/formatters';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../../lib/wms/stockTerminology';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import {
  PoStatusPill,
  type PoPillTone,
} from '../../../lib/purchasing/purchaseOrderStatus';
import type { PurchaseOrderDetailApiDto } from '../../../types/api/purchasingApi';
import type { SupplierApiDto } from '../../../types/wms';
import { PoDetailMeta } from './PoDetailMeta';

type StatusView = { label: string; tone: PoPillTone };

type Props = {
  order: PurchaseOrderDetailApiDto;
  editing: boolean;
  canEdit?: boolean;
  onStartEdit?: () => void;
  editOrderDate: string;
  editNote: string;
  editSupplierId: number | null;
  supplierOptions: SupplierApiDto[];
  onEditOrderDateChange: (value: string) => void;
  onEditNoteChange: (value: string) => void;
  onEditSupplierIdChange: (id: number | null) => void;
  approval: StatusView;
  placement: StatusView;
  delivery: StatusView;
  payment: StatusView;
  paymentWarning: StatusView;
  livePlanTotalAmount?: number;
  liveTotalAmount?: number;
  liveVatAmount?: number;
  liveTotalAfterVat?: number;
  liveVarianceAmount?: number;
  liveVariancePercent?: number | null;
};

type StepState = 'done' | 'active' | 'rejected' | 'pending';

function formatActorTime(name?: string | null, at?: string | null): string | null {
  const parts = [name?.trim() || null, at ? formatDateTimeVi(at) : null].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function formatPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  const abs = Math.abs(rounded).toLocaleString('vi-VN', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${rounded > 0 ? '+' : '-'}${abs}%`;
}

export function PoDetailSummaryCard({
  order,
  editing,
  canEdit = false,
  onStartEdit,
  editOrderDate,
  editNote,
  editSupplierId,
  supplierOptions,
  onEditOrderDateChange,
  onEditNoteChange,
  onEditSupplierIdChange,
  approval,
  placement,
  delivery,
  payment,
  paymentWarning,
  livePlanTotalAmount,
  liveTotalAmount,
  liveVatAmount,
  liveTotalAfterVat,
  liveVarianceAmount,
  liveVariancePercent,
}: Props) {
  const status = (order.approvalStatus ?? '').trim().toLowerCase();
  const isRejected = status === 'rejected';
  const isApproved = status === 'approved';
  const isPendingL1 = status === 'pending_l1';
  const isPendingL2 = status === 'pending_l2';
  const isPlaced = order.orderPlacementStatus === 'placed';

  const l1Text = formatActorTime(order.l1ApprovedByName, order.l1ApprovedAt);
  const l2Text = formatActorTime(order.l2ApprovedByName, order.l2ApprovedAt);
  const hasTwoLevel = Boolean(l1Text || l2Text);
  const legacyApproverText = !hasTwoLevel && isApproved
    ? formatActorTime(order.approvedByName, order.approvedAt)
    : null;

  const steps: Array<{ key: string; title: string; subtitle: string; state: StepState }> = [
    {
      key: 'created',
      title: 'Lập phiếu',
      subtitle: formatActorTime(order.createdByName, order.createdAt) ?? 'Đã tạo',
      state: 'done',
    },
    {
      key: 'l1',
      title: 'Duyệt cấp 1',
      subtitle: l1Text ?? (isPendingL1 ? 'Đang chờ Trưởng cung ứng' : isApproved && legacyApproverText ? 'PO cũ (1 cấp)' : 'Chưa duyệt'),
      state: l1Text || isPendingL2 || isApproved
        ? 'done'
        : isPendingL1
          ? 'active'
          : isRejected
            ? 'rejected'
            : 'pending',
    },
    {
      key: 'l2',
      title: 'Duyệt cấp 2',
      subtitle: l2Text ?? legacyApproverText ?? (isPendingL2 ? 'Đang chờ Trưởng phòng / Ban Giám đốc' : 'Chưa duyệt'),
      state: isApproved
        ? 'done'
        : isPendingL2
          ? 'active'
          : isRejected && Boolean(l1Text)
            ? 'rejected'
            : 'pending',
    },
    {
      key: 'place',
      title: 'Đặt hàng NCC',
      subtitle: formatActorTime(order.placedByName, order.placedAt) ?? (isApproved ? 'Sẵn sàng đặt hàng' : 'Chờ duyệt đủ 2 cấp'),
      state: isPlaced ? 'done' : isApproved ? 'active' : 'pending',
    },
  ];

  const planTotal = editing && livePlanTotalAmount !== undefined
    ? livePlanTotalAmount
    : (order.planTotalAmount ?? 0);
  const actualTotal = editing && liveTotalAmount !== undefined
    ? liveTotalAmount
    : (order.totalAmount ?? 0);
  const actualVatAmount = editing && liveVatAmount !== undefined
    ? liveVatAmount
    : (order.vatAmount ?? 0);
  const actualTotalAfterVat = editing && liveTotalAfterVat !== undefined
    ? liveTotalAfterVat
    : (order.totalAfterVat ?? (actualTotal + actualVatAmount));
  const varianceAmount = editing && liveVarianceAmount !== undefined
    ? liveVarianceAmount
    : (order.priceVarianceAmount ?? (actualTotal - planTotal));
  const variancePercent = editing && liveVariancePercent !== undefined
    ? liveVariancePercent
    : (order.priceVariancePercent
      ?? (planTotal > 0 ? Math.round(((actualTotal - planTotal) / planTotal) * 10000) / 100 : null));
  const isSaving = varianceAmount < -0.5;
  const isOver = varianceAmount > 0.5;

  const varianceHeadline = isSaving
    ? `Tiết kiệm ${formatCurrencyFull(Math.abs(varianceAmount))}`
    : isOver
      ? `Vượt kế hoạch +${formatCurrencyFull(varianceAmount)}`
      : 'Đúng giá kế hoạch';

  const varianceSubtext = variancePercent !== null && (isSaving || isOver)
    ? `${formatPct(variancePercent)} so với kế hoạch`
    : planTotal > 0
      ? '0% chênh lệch'
      : 'Chưa có đơn giá kế hoạch tham chiếu';

  return (
    <section className="pur-detail__card" aria-label="Thông tin đơn hàng">
      {/* 2-Level Approval Progress Strip */}
      <div
        className="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
        aria-label="Tiến trình duyệt 2 cấp"
      >
        {steps.map((step, idx) => {
          const borderClass =
            step.state === 'done'
              ? 'border-[var(--md-success)] bg-[var(--md-surface-container-low)]'
              : step.state === 'active'
                ? 'border-[var(--md-warning)] bg-[var(--md-surface-container-low)]'
                : step.state === 'rejected'
                  ? 'border-[var(--md-error)] bg-[var(--tint-error-soft)]'
                  : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]';
          const icon =
            step.state === 'done' ? (
              <CheckCircle2 size={16} className="text-[var(--md-success)] shrink-0" aria-hidden />
            ) : step.state === 'rejected' ? (
              <XCircle size={16} className="text-[var(--md-error)] shrink-0" aria-hidden />
            ) : (
              <Clock
                size={16}
                className={step.state === 'active' ? 'text-[var(--md-warning)] shrink-0' : 'text-[var(--md-on-surface-variant)] shrink-0'}
                aria-hidden
              />
            );

          return (
            <div
              key={step.key}
              className={`rounded-lg border px-3 py-2 flex items-start gap-2 ${borderClass}`}
            >
              <div className="mt-0.5">{icon}</div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--md-on-surface)]">
                  {idx + 1}. {step.title}
                </div>
                <div className="text-xs text-[var(--md-on-surface-variant)] truncate" title={step.subtitle}>
                  {step.subtitle}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reject Reason Alert Banner */}
      {isRejected ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[var(--md-error)] bg-[var(--tint-error-soft)] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle size={18} className="text-[var(--md-error)] shrink-0 mt-0.5" aria-hidden />
            <div className="text-sm text-[var(--md-on-surface)] space-y-0.5">
              <div className="font-semibold text-[var(--md-error)]">
                Đơn hàng đã bị từ chối
                {order.rejectedByName ? ` bởi ${order.rejectedByName}` : ''}
                {order.rejectedAt ? ` · ${formatDateTimeVi(order.rejectedAt) ?? ''}` : ''}
              </div>
              <div>
                Lý do: <span className="font-medium">{order.rejectReason?.trim() || 'Không ghi lý do'}</span>
              </div>
              <div className="text-xs text-[var(--md-on-surface-variant)]">
                Vui lòng chỉnh sửa lại đơn hàng và bấm Gửi duyệt lại.
              </div>
            </div>
          </div>
          {canEdit && onStartEdit ? (
            <button
              type="button"
              className="btn btn-outline btn-sm shrink-0"
              onClick={onStartEdit}
            >
              Chỉnh sửa ngay
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="pur-detail__meta">
        <PoDetailMeta label="Mã PO" value={order.code} />
        <PoDetailMeta label="KHMH" value={order.planCode} />
        <PoDetailMeta
          label={order.targetScope === 'factory' ? 'Kho nhận' : 'Dự án'}
          value={order.targetScope === 'factory'
            ? FACTORY_WAREHOUSE_FULL_LABEL
            : formatProjectNameWithCode(order.projectCode, order.projectName)}
          span={2}
        />
        <PoDetailMeta
          label="Nhà cung cấp"
          value={
            editing ? (
              <select
                className="form-input form-input-sm"
                aria-label="Nhà cung cấp"
                value={editSupplierId ?? ''}
                onChange={e => onEditSupplierIdChange(e.target.value ? Number(e.target.value) : null)}
              >
                {order.supplierId && !supplierOptions.some(s => s.id === order.supplierId) ? (
                  <option value={order.supplierId}>{order.supplierName || `NCC #${order.supplierId}`}</option>
                ) : null}
                {supplierOptions.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.supplierCode ? `${s.supplierCode} — ${s.supplierName}` : s.supplierName}
                  </option>
                ))}
              </select>
            ) : order.supplierName ? (
              <span>
                {order.supplierName}
                {order.supplierTaxCode && (
                  <span className="ml-2 font-mono text-xs text-[var(--md-on-surface-variant)]">
                    (MST: {order.supplierTaxCode})
                  </span>
                )}
              </span>
            ) : (
              '—'
            )
          }
          span={2}
        />
        <PoDetailMeta label="Ngày tạo" value={formatDateTimeVi(order.createdAt) ?? '—'} />
        <PoDetailMeta label="Người tạo" value={order.createdByName || '—'} />

        <PoDetailMeta
          label="Duyệt"
          value={<PoStatusPill label={approval.label} tone={approval.tone} />}
        />
        {hasTwoLevel || !legacyApproverText ? (
          <>
            <PoDetailMeta
              label="Duyệt cấp 1"
              value={l1Text ?? '—'}
              muted={!l1Text}
            />
            <PoDetailMeta
              label="Duyệt cấp 2"
              value={l2Text ?? '—'}
              muted={!l2Text}
            />
          </>
        ) : (
          <PoDetailMeta
            label="Người duyệt"
            value={legacyApproverText}
          />
        )}
        <PoDetailMeta
          label="Trạng thái đặt"
          value={<PoStatusPill label={placement.label} tone={placement.tone} />}
        />
        <PoDetailMeta
          label="Người đặt NCC"
          value={order.placedByName
            ? `${order.placedByName}${order.placedAt ? ` · ${formatDateTimeVi(order.placedAt) ?? ''}` : ''}`
            : '—'}
          muted={!order.placedByName}
        />
        <PoDetailMeta
          label="Trạng thái giao"
          value={<PoStatusPill label={delivery.label} tone={delivery.tone} />}
        />
        <PoDetailMeta
          label="Thanh toán"
          value={<PoStatusPill label={payment.label} tone={payment.tone} />}
        />

        <PoDetailMeta
          label="Cảnh báo thanh toán"
          value={<PoStatusPill label={paymentWarning.label} tone={paymentWarning.tone} />}
        />
        <PoDetailMeta label="Điều khoản thanh toán" value={`${order.supplierPaymentTermsDays} ngày`} />
        <PoDetailMeta label="Hạn thanh toán" value={formatDateCell(order.paymentDueDate ?? undefined)} />
        {editing ? (
          <>
            <PoDetailMeta
              label="Ngày đơn"
              value={(
                <input
                  className="form-input"
                  type="date"
                  value={editOrderDate}
                  onChange={e => onEditOrderDateChange(e.target.value)}
                />
              )}
            />
            <PoDetailMeta
              label="Ghi chú"
              value={(
                <textarea
                  className="form-input"
                  rows={2}
                  value={editNote}
                  onChange={e => onEditNoteChange(e.target.value)}
                />
              )}
              span="all"
            />
          </>
        ) : (
          <PoDetailMeta
            label="Ghi chú"
            value={order.note || '—'}
            span="all"
            muted={!order.note}
          />
        )}
      </div>

      {/* 3-Card KPI Comparison Strip: KHMH Plan vs Actual PO vs Variance */}
      <div
        className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3"
        aria-label="So sánh giá trị kế hoạch và thực tế PO"
      >
        <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-4 py-3">
          <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
            Giá trị theo kế hoạch
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--md-on-surface)]">
            {formatCurrencyFull(planTotal)}
          </div>
          <div className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
            Mốc đơn giá chọn nhà cung cấp theo kế hoạch
          </div>
        </div>

        <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-4 py-3">
          <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
            Giá trị thực tế PO
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--md-primary)]">
            {formatCurrencyFull(actualTotalAfterVat)}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--md-on-surface-variant)] tabular-nums">
            <span>Trước VAT: <strong className="text-[var(--md-on-surface)]">{formatCurrencyFull(actualTotal)}</strong></span>
            <span>Tiền VAT: <strong className="text-[var(--md-on-surface)]">{formatCurrencyFull(actualVatAmount)}</strong></span>
          </div>
        </div>

        <div
          className={`rounded-xl border px-4 py-3 ${
            isSaving
              ? 'border-[var(--md-success)] bg-[var(--md-surface-container-low)]'
              : isOver
                ? 'border-[var(--md-error)] bg-[var(--tint-error-soft)]'
                : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]'
          }`}
        >
          <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
            Chênh lệch so với kế hoạch
          </div>
          <div
            className={`mt-1 text-lg font-bold font-mono tabular-nums ${
              isSaving
                ? 'text-[var(--md-success)]'
                : isOver
                  ? 'text-[var(--md-error)]'
                  : 'text-[var(--md-on-surface)]'
            }`}
          >
            {varianceHeadline}
          </div>
          <div
            className={`mt-0.5 text-xs ${
              isSaving
                ? 'text-[var(--md-success)]'
                : isOver
                  ? 'text-[var(--md-error)]'
                  : 'text-[var(--md-on-surface-variant)]'
            }`}
          >
            {varianceSubtext}
          </div>
        </div>
      </div>
    </section>
  );
}
