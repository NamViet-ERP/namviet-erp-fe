import { useEffect, useMemo, useState } from 'react';
import { Check, Send, Trash2, XCircle } from 'lucide-react';
import Button from '../../../components/ui/Button';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import Modal from '../../../components/ui/Modal';
import QtyStepper from '../../../components/ui/QtyStepper';
import StatusBadge from '../../../components/ui/StatusBadge';
import { showToast } from '../../../components/ui/Toast';
import {
  useApprovePoRevisionL1,
  useApprovePoRevisionL2,
  useDeletePoRevision,
  useRejectPoRevision,
  useSubmitPoRevision,
  useUpdatePoRevision,
} from '../../../hooks/usePurchaseOrders';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import type {
  PurchaseOrderRevisionApiDto,
  PurchaseOrderRevisionLineApiDto,
  UpdatePurchaseOrderRevisionLineRequest,
} from '../../../types/api/purchasingApi';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { computePoLineAmount, computeVatAmount } from './poDetailHelpers';
import {
  poRevisionChangeLabel,
  poRevisionChangeTone,
  poRevisionStatusLabel,
  poRevisionStatusTone,
} from './poRevisionHelpers';

type EditableLineState = {
  key: string;
  poItemId?: number | null;
  planLineId?: number | null;
  materialCode?: string | null;
  sku?: string | null;
  name: string;
  spec?: string | null;
  unit: string;
  qty: string;
  unitPrice: string;
  vatPercent: string;
  received: number;
  defected: number;
  acceptedServiceQty: number;
  kgPerUnit?: number | null;
  expectedDeliveryDate: string;
  warrantyMonths: number;
  warrantyAnchorType: string;
  note: string;
  prevOrdered?: number | null;
  prevPoPrice?: number | null;
  prevVatPercent?: number | null;
  prevLineAmount?: number | null;
  changeType: string;
  removed: boolean;
};

function toLineKey(line: PurchaseOrderRevisionLineApiDto, idx: number): string {
  if (line.poItemId != null) return `po-${line.poItemId}`;
  if (line.planLineId != null) return `pl-${line.planLineId}-${idx}`;
  return `idx-${idx}`;
}

function toEditableLines(lines: readonly PurchaseOrderRevisionLineApiDto[]): EditableLineState[] {
  return lines.map((line, idx) => ({
    key: toLineKey(line, idx),
    poItemId: line.poItemId,
    planLineId: line.planLineId,
    materialCode: line.materialCode,
    sku: line.sku,
    name: line.name,
    spec: line.spec,
    unit: line.unit,
    qty: String(line.ordered),
    unitPrice: String(line.poPrice),
    vatPercent: String(line.vatPercent ?? 0),
    received: line.received ?? 0,
    defected: line.defected ?? 0,
    acceptedServiceQty: line.acceptedServiceQty ?? 0,
    kgPerUnit: line.kgPerUnit,
    expectedDeliveryDate: line.expectedDeliveryDate
      ? String(line.expectedDeliveryDate).slice(0, 10)
      : '',
    warrantyMonths: line.warrantyMonths ?? 0,
    warrantyAnchorType: line.warrantyAnchorType || 'delivery',
    note: line.note ?? '',
    prevOrdered: line.prevOrdered,
    prevPoPrice: line.prevPoPrice,
    prevVatPercent: line.prevVatPercent ?? null,
    prevLineAmount: line.prevLineAmount,
    changeType: line.changeType || 'unchanged',
    removed: (line.changeType ?? '').toLowerCase() === 'removed',
  }));
}

function formatQty(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
}

function resolveMaterialCode(line: { materialCode?: string | null; sku?: string | null }): string {
  const mat = (line.materialCode ?? '').trim();
  if (mat) return mat;
  const sku = (line.sku ?? '').trim();
  return sku || '—';
}

function computeEffectiveChangeType(line: EditableLineState): string {
  if (line.removed) return 'removed';
  if ((line.changeType ?? '').toLowerCase() === 'added') return 'added';
  if (line.prevOrdered == null && line.prevPoPrice == null && line.prevVatPercent == null) {
    return line.changeType || 'unchanged';
  }
  const qty = Number(String(line.qty).replace(',', '.')) || 0;
  const price = parseCurrencyInput(line.unitPrice);
  const vatPct = Number(String(line.vatPercent).replace(',', '.')) || 0;
  const qtyChanged = line.prevOrdered != null && Math.abs(qty - line.prevOrdered) > 1e-6;
  const priceChanged = line.prevPoPrice != null && Math.abs(price - line.prevPoPrice) > 1e-6;
  const vatChanged = line.prevVatPercent != null && Math.abs(vatPct - line.prevVatPercent) > 1e-6;
  return qtyChanged || priceChanged || vatChanged ? 'modified' : 'unchanged';
}

export interface PoRevisionModalProps {
  isOpen: boolean;
  poCode: string;
  revision: PurchaseOrderRevisionApiDto | null;
  canUpdate: boolean;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  canReject: boolean;
  onClose: () => void;
  onRevisionUpdated?: (revision: PurchaseOrderRevisionApiDto) => void;
  onRevisionDeleted?: () => void;
}

export function PoRevisionModal({
  isOpen,
  poCode,
  revision,
  canUpdate,
  canSubmit,
  canApproveL1,
  canApproveL2,
  canReject,
  onClose,
  onRevisionUpdated,
  onRevisionDeleted,
}: PoRevisionModalProps) {
  const updateMutation = useUpdatePoRevision();
  const submitMutation = useSubmitPoRevision();
  const approveL1Mutation = useApprovePoRevisionL1();
  const approveL2Mutation = useApprovePoRevisionL2();
  const rejectMutation = useRejectPoRevision();
  const deleteMutation = useDeletePoRevision();

  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [lineStates, setLineStates] = useState<EditableLineState[]>([]);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (!revision) return;
    setReason(revision.reason ?? '');
    setNote(revision.note ?? '');
    setOrderDate(revision.orderDate ? String(revision.orderDate).slice(0, 10) : '');
    setLineStates(toEditableLines(revision.lines ?? []));
    setRejectOpen(false);
    setRejectReason('');
  }, [revision]);

  const statusKey = (revision?.status ?? '').trim().toLowerCase();
  const isDraftOrRejected = statusKey === 'draft' || statusKey === 'rejected';
  const isPendingL1 = statusKey === 'pending_l1';
  const isPendingL2 = statusKey === 'pending_l2';
  const canEdit = Boolean(revision && canUpdate && isDraftOrRejected);

  const busy =
    updateMutation.isPending
    || submitMutation.isPending
    || approveL1Mutation.isPending
    || approveL2Mutation.isPending
    || rejectMutation.isPending
    || deleteMutation.isPending;

  const computedTotalAfter = useMemo(() => {
    if (!revision) return 0;
    if (!canEdit) return revision.totalAmount ?? 0;
    return lineStates.reduce((sum, line) => {
      if (line.removed) return sum;
      const qty = Number(String(line.qty).replace(',', '.')) || 0;
      const price = parseCurrencyInput(line.unitPrice);
      const amt = computePoLineAmount(qty, price, line.kgPerUnit);
      return sum + (Number.isFinite(amt) ? amt : 0);
    }, 0);
  }, [canEdit, lineStates, revision]);

  const computedVatAfter = useMemo(() => {
    if (!revision) return 0;
    if (!canEdit) return revision.vatAmount ?? 0;
    return lineStates.reduce((sum, line) => {
      if (line.removed) return sum;
      const qty = Number(String(line.qty).replace(',', '.')) || 0;
      const price = parseCurrencyInput(line.unitPrice);
      const amt = computePoLineAmount(qty, price, line.kgPerUnit);
      const rawVat = Number(String(line.vatPercent).replace(',', '.'));
      const vatPct = Number.isFinite(rawVat) && rawVat >= 0 ? Math.min(100, rawVat) : 0;
      return sum + computeVatAmount(Number.isFinite(amt) ? amt : 0, vatPct);
    }, 0);
  }, [canEdit, lineStates, revision]);

  if (!revision) return null;

  const computedTotalAfterVat = !canEdit && revision.totalAfterVat != null
    ? revision.totalAfterVat
    : Math.round((computedTotalAfter + computedVatAfter) * 100) / 100;
  const totalBefore = revision.previousTotalAmount ?? 0;
  const diffAmount = computedTotalAfter - totalBefore;
  const diffPercent = totalBefore > 0
    ? Math.round((diffAmount / totalBefore) * 10000) / 100
    : null;

  const buildUpdatePayload = () => {
    const linesPayload: UpdatePurchaseOrderRevisionLineRequest[] = lineStates
      .filter(l => !l.removed)
      .map(l => {
        const parsedVat = Number(String(l.vatPercent).replace(',', '.'));
        const safeVat = Number.isFinite(parsedVat) ? Math.max(0, Math.min(100, parsedVat)) : 0;
        return {
          poItemId: l.poItemId ?? null,
          planLineId: l.planLineId ?? null,
          qty: Number(String(l.qty).replace(',', '.')) || 0,
          unitPrice: parseCurrencyInput(l.unitPrice),
          vatPercent: safeVat,
          expectedDeliveryDate: l.expectedDeliveryDate.trim() || null,
          note: l.note.trim() || null,
          warrantyMonths: l.warrantyMonths,
          warrantyAnchorType: l.warrantyAnchorType || 'delivery',
          kgPerUnit: l.kgPerUnit ?? null,
        };
      });
    return {
      reason: reason.trim() || null,
      orderDate: orderDate.trim() || null,
      note: note.trim() || null,
      lines: linesPayload,
    };
  };

  const handleSaveDraft = async () => {
    try {
      const updated = await updateMutation.mutateAsync({
        code: poCode,
        revisionId: revision.id,
        body: buildUpdatePayload(),
      });
      showToast('success', `Đã lưu nháp điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, 'Không lưu được bản nháp điều chỉnh PO.');
    }
  };

  const handleSubmit = async () => {
    if (!reason.trim()) {
      showToast('error', 'Vui lòng nhập lý do điều chỉnh trước khi gửi duyệt.');
      return;
    }
    try {
      if (canEdit) {
        await updateMutation.mutateAsync({
          code: poCode,
          revisionId: revision.id,
          body: buildUpdatePayload(),
        });
      }
      const updated = await submitMutation.mutateAsync({
        code: poCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã gửi duyệt điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, 'Không gửi duyệt được điều chỉnh PO.');
    }
  };

  const handleApproveL1 = async () => {
    try {
      const updated = await approveL1Mutation.mutateAsync({
        code: poCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã duyệt cấp 1 điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, 'Không duyệt cấp 1 được điều chỉnh PO.');
    }
  };

  const handleApproveL2 = async () => {
    try {
      const updated = await approveL2Mutation.mutateAsync({
        code: poCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã duyệt cấp 2 và áp dụng v${updated.revisionNumber} vào PO.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, 'Không duyệt cấp 2 được điều chỉnh PO.');
    }
  };

  const handleConfirmReject = async () => {
    try {
      const updated = await rejectMutation.mutateAsync({
        code: poCode,
        revisionId: revision.id,
        reason: rejectReason.trim() || undefined,
      });
      showToast('success', `Đã từ chối điều chỉnh v${updated.revisionNumber}.`);
      setRejectOpen(false);
      setRejectReason('');
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, 'Không từ chối được điều chỉnh PO.');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync({
        code: poCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã xóa bản nháp v${revision.revisionNumber}.`);
      onRevisionDeleted?.();
      onClose();
    } catch (err) {
      showApiErrorToast(err, 'Không xóa được bản nháp điều chỉnh PO.');
    }
  };

  const updateLine = (key: string, patch: Partial<EditableLineState>) => {
    setLineStates(prev => prev.map(l => (l.key === key ? { ...l, ...patch } : l)));
  };

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {isDraftOrRejected && canUpdate ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            leftIcon={Trash2}
            disabled={busy}
            onClick={() => { void handleDelete(); }}
          >
            Xóa bản nháp
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outlined" size="sm" disabled={busy} onClick={onClose}>
          Đóng
        </Button>
        {isDraftOrRejected && canUpdate ? (
          <Button
            type="button"
            variant="outlined"
            size="sm"
            disabled={busy}
            onClick={() => { void handleSaveDraft(); }}
          >
            Lưu nháp
          </Button>
        ) : null}
        {isDraftOrRejected && canSubmit ? (
          <Button
            type="button"
            variant="filled"
            size="sm"
            leftIcon={Send}
            disabled={busy}
            onClick={() => { void handleSubmit(); }}
          >
            Gửi duyệt
          </Button>
        ) : null}
        {isPendingL1 && canReject ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            leftIcon={XCircle}
            disabled={busy}
            onClick={() => setRejectOpen(v => !v)}
          >
            Từ chối
          </Button>
        ) : null}
        {isPendingL1 && canApproveL1 ? (
          <Button
            type="button"
            variant="filled"
            size="sm"
            leftIcon={Check}
            disabled={busy}
            onClick={() => { void handleApproveL1(); }}
          >
            Duyệt cấp 1
          </Button>
        ) : null}
        {isPendingL2 && canReject ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            leftIcon={XCircle}
            disabled={busy}
            onClick={() => setRejectOpen(v => !v)}
          >
            Từ chối
          </Button>
        ) : null}
        {isPendingL2 && canApproveL2 ? (
          <Button
            type="button"
            variant="filled"
            size="sm"
            leftIcon={Check}
            disabled={busy}
            onClick={() => { void handleApproveL2(); }}
          >
            Duyệt cấp 2 (Áp dụng)
          </Button>
        ) : null}
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="wide"
      headerCompact
      title={`Điều chỉnh PO ${revision.poCode || poCode} · v${revision.revisionNumber}`}
      titleAdornment={(
        <StatusBadge
          tone={poRevisionStatusTone(revision.status)}
          label={poRevisionStatusLabel(revision.status)}
        />
      )}
      subtitle={(
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
          <span>
            Tổng trước → Tổng sau:{' '}
            <strong className="text-slate-800">{formatCurrencyFull(totalBefore)}</strong>
            {' → '}
            <strong className="text-slate-900">{formatCurrencyFull(computedTotalAfter)}</strong>
          </span>
          <span
            className={
              diffAmount > 0
                ? 'font-medium text-rose-700'
                : diffAmount < 0
                  ? 'font-medium text-emerald-700'
                  : 'text-slate-500'
            }
          >
            {diffAmount === 0
              ? 'Không đổi'
              : `${diffAmount > 0 ? '+' : '-'}${formatCurrencyFull(Math.abs(diffAmount))}${diffPercent != null ? ` (${diffPercent > 0 ? '+' : ''}${diffPercent}%)` : ''}`}
          </span>
          {(computedVatAfter > 0 || computedTotalAfterVat > computedTotalAfter) ? (
            <span>
              VAT: <strong className="text-slate-800">{formatCurrencyFull(computedVatAfter)}</strong>
              {' · '}
              Sau VAT: <strong className="text-slate-900">{formatCurrencyFull(computedTotalAfterVat)}</strong>
            </span>
          ) : null}
        </div>
      )}
      footer={footer}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="po-rev-reason" className="mb-1 block text-xs font-medium text-slate-700">
              Lý do điều chỉnh {canEdit ? <span className="text-rose-600">*</span> : null}
            </label>
            {canEdit ? (
              <textarea
                id="po-rev-reason"
                className="form-input w-full text-sm"
                rows={2}
                placeholder="Nhập lý do điều chỉnh PO (bắt buộc khi gửi duyệt)"
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
            ) : (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
                {revision.reason || '—'}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="po-rev-order-date" className="mb-1 block text-xs font-medium text-slate-700">
                Ngày đặt hàng
              </label>
              {canEdit ? (
                <input
                  id="po-rev-order-date"
                  type="date"
                  className="form-input w-full text-sm"
                  value={orderDate}
                  onChange={e => setOrderDate(e.target.value)}
                />
              ) : (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 tabular-nums">
                  {orderDate || '—'}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="po-rev-note" className="mb-1 block text-xs font-medium text-slate-700">
                Ghi chú PO
              </label>
              {canEdit ? (
                <input
                  id="po-rev-note"
                  type="text"
                  className="form-input w-full text-sm"
                  placeholder="Ghi chú thêm (tuỳ chọn)"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              ) : (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
                  {revision.note || '—'}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs text-slate-600 sm:grid-cols-3">
          <div>
            <span className="font-medium text-slate-500">Người lập: </span>
            <span className="text-slate-800">{revision.createdByName || '—'}</span>
            {revision.createdAt ? (
              <span className="ml-1 text-slate-400">({formatDateTimeVi(revision.createdAt) ?? revision.createdAt})</span>
            ) : null}
          </div>
          <div>
            <span className="font-medium text-slate-500">Duyệt L1: </span>
            <span className="text-slate-800">{revision.l1ApprovedByName || '—'}</span>
            {revision.l1ApprovedAt ? (
              <span className="ml-1 text-slate-400">({formatDateTimeVi(revision.l1ApprovedAt) ?? revision.l1ApprovedAt})</span>
            ) : null}
          </div>
          <div>
            <span className="font-medium text-slate-500">Duyệt L2: </span>
            <span className="text-slate-800">{revision.l2ApprovedByName || '—'}</span>
            {revision.l2ApprovedAt ? (
              <span className="ml-1 text-slate-400">({formatDateTimeVi(revision.l2ApprovedAt) ?? revision.l2ApprovedAt})</span>
            ) : null}
          </div>
        </div>

        {revision.rejectReason ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
          >
            <strong>Lý do từ chối: </strong>
            {revision.rejectedByName ? `${revision.rejectedByName} — ` : ''}
            {revision.rejectReason}
          </div>
        ) : null}

        {rejectOpen && (isPendingL1 || isPendingL2) && canReject ? (
          <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/70 p-3">
            <label htmlFor="po-rev-reject-reason" className="block text-xs font-medium text-rose-900">
              Lý do từ chối điều chỉnh
            </label>
            <textarea
              id="po-rev-reject-reason"
              className="form-input w-full text-sm"
              rows={2}
              placeholder="Nhập lý do từ chối..."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outlined" size="sm" onClick={() => setRejectOpen(false)}>
                Hủy
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => { void handleConfirmReject(); }}
              >
                Xác nhận từ chối
              </Button>
            </div>
          </div>
        ) : null}

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="pur-erp__table w-full min-w-[960px]">
            <thead>
              <tr>
                <th>Mã vật tư</th>
                <th>Tên hàng</th>
                <th>Quy cách</th>
                <th>ĐVT</th>
                <th className="pur-erp__th-num">SL (Trước → Sau)</th>
                <th className="pur-erp__th-num">Đơn giá (Trước → Sau)</th>
                <th className="pur-erp__th-num">VAT (%) (Trước → Sau)</th>
                <th className="pur-erp__th-num">Thành tiền (Trước → Sau)</th>
                <th className="pur-erp__th-num">Tổng sau VAT</th>
                {canEdit ? <th>Ngày giao dự kiến</th> : null}
                {canEdit ? <th>Ghi chú</th> : null}
                <th className="pur-erp__th-status">Thay đổi</th>
                {canEdit ? <th className="pur-erp__th-actions">Xóa</th> : null}
              </tr>
            </thead>
            <tbody>
              {lineStates.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 13 : 10} className="py-6 text-center text-sm text-slate-500">
                    Không có dòng hàng trong phiên bản điều chỉnh này.
                  </td>
                </tr>
              ) : (
                lineStates.map(line => {
                  const qtyNum = Number(String(line.qty).replace(',', '.')) || 0;
                  const priceNum = parseCurrencyInput(line.unitPrice);
                  const rawVatPct = Number(String(line.vatPercent).replace(',', '.'));
                  const vatNum = Number.isFinite(rawVatPct) && rawVatPct >= 0 ? Math.min(100, rawVatPct) : 0;
                  const vatChanged = line.prevVatPercent != null && Math.abs(vatNum - line.prevVatPercent) > 1e-6;
                  const lineAmountAfter = line.removed
                    ? 0
                    : computePoLineAmount(qtyNum, priceNum, line.kgPerUnit);
                  const lineVatAfter = line.removed ? 0 : computeVatAmount(lineAmountAfter, vatNum);
                  const lineTotalAfterVat = Math.round((lineAmountAfter + lineVatAfter) * 100) / 100;
                  const lineAmountBefore = line.prevLineAmount ?? 0;
                  const minQty = Math.max(0, line.received, line.acceptedServiceQty);
                  const hasExecuted =
                    line.received > 0 || line.defected > 0 || line.acceptedServiceQty > 0;
                  const effectiveChange = computeEffectiveChangeType(line);

                  return (
                    <tr
                      key={line.key}
                      className={line.removed ? 'bg-rose-50/40 line-through opacity-70' : undefined}
                    >
                      <td className="whitespace-nowrap font-mono text-xs">
                        {resolveMaterialCode(line)}
                      </td>
                      <td className="min-w-[160px] text-sm font-medium text-slate-800">{line.name}</td>
                      <td className="text-xs text-slate-600">{line.spec || '—'}</td>
                      <td className="whitespace-nowrap text-xs text-slate-600">{line.unit || '—'}</td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        {canEdit && !line.removed ? (
                          <div className="flex flex-col items-end gap-1">
                            <span className="text-[11px] text-slate-500">
                              {`Trước: ${formatQty(line.prevOrdered ?? 0)}`}
                            </span>
                            <QtyStepper
                              value={line.qty}
                              onChange={val => updateLine(line.key, { qty: val })}
                              min={minQty}
                              allowDecimal
                              ariaLabel={`Số lượng ${line.name}`}
                            />
                            {minQty > 0 ? (
                              <span className="text-[10px] text-amber-700">
                                {`Tối thiểu: ${formatQty(minQty)}`}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span>
                            {line.prevOrdered != null ? `${formatQty(line.prevOrdered)} → ` : ''}
                            <strong>{formatQty(line.removed ? 0 : qtyNum)}</strong>
                          </span>
                        )}
                      </td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        {canEdit && !line.removed ? (
                          <div className="flex flex-col items-end gap-1">
                            <span className="text-[11px] text-slate-500">
                              {`Trước: ${formatCurrencyFull(line.prevPoPrice ?? 0)}`}
                            </span>
                            <CurrencyInput
                              value={line.unitPrice}
                              onChange={raw => updateLine(line.key, { unitPrice: raw })}
                              ariaLabel={`Đơn giá ${line.name}`}
                              compact
                              className="w-36"
                            />
                          </div>
                        ) : (
                          <span>
                            {line.prevPoPrice != null ? `${formatCurrencyFull(line.prevPoPrice)} → ` : ''}
                            <strong>{formatCurrencyFull(line.removed ? 0 : priceNum)}</strong>
                          </span>
                        )}
                      </td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        {canEdit && !line.removed ? (
                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`text-[11px] ${
                                vatChanged ? 'font-medium text-amber-700' : 'text-slate-500'
                              }`}
                            >
                              {`Trước: ${line.prevVatPercent ?? 0}%`}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              className={`form-input w-20 text-right text-xs ${
                                vatChanged ? 'border-amber-400 bg-amber-50/40' : ''
                              }`}
                              aria-label={`VAT (%) ${line.name}`}
                              value={line.vatPercent}
                              onChange={e => updateLine(line.key, { vatPercent: e.target.value })}
                            />
                          </div>
                        ) : (
                          <span className={vatChanged ? 'text-amber-700 font-medium' : undefined}>
                            {line.prevVatPercent != null ? `${line.prevVatPercent}% → ` : ''}
                            <strong>{line.removed ? 0 : vatNum}%</strong>
                          </span>
                        )}
                      </td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        <div className="text-xs text-slate-500">
                          {line.prevLineAmount != null ? `${formatCurrencyFull(lineAmountBefore)} →` : ''}
                        </div>
                        <div className="font-medium text-slate-900">
                          {formatCurrencyFull(Number.isFinite(lineAmountAfter) ? lineAmountAfter : 0)}
                        </div>
                      </td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        <div className="font-medium text-slate-900">
                          {formatCurrencyFull(Number.isFinite(lineTotalAfterVat) ? lineTotalAfterVat : 0)}
                        </div>
                        {!line.removed && lineVatAfter > 0 ? (
                          <div className="text-[11px] text-slate-500">
                            VAT: {formatCurrencyFull(lineVatAfter)}
                          </div>
                        ) : null}
                      </td>
                      {canEdit ? (
                        <td className="whitespace-nowrap">
                          <input
                            type="date"
                            className="form-input text-xs"
                            disabled={line.removed}
                            aria-label={`Ngày giao dự kiến ${line.name}`}
                            value={line.expectedDeliveryDate}
                            onChange={e => updateLine(line.key, { expectedDeliveryDate: e.target.value })}
                          />
                        </td>
                      ) : null}
                      {canEdit ? (
                        <td className="min-w-[120px]">
                          <input
                            type="text"
                            className="form-input w-full text-xs"
                            disabled={line.removed}
                            aria-label={`Ghi chú ${line.name}`}
                            value={line.note}
                            onChange={e => updateLine(line.key, { note: e.target.value })}
                          />
                        </td>
                      ) : null}
                      <td className="pur-erp__td-status whitespace-nowrap">
                        <StatusBadge
                          tone={poRevisionChangeTone(effectiveChange)}
                          label={poRevisionChangeLabel(effectiveChange)}
                        />
                      </td>
                      {canEdit ? (
                        <td className="pur-erp__td-actions whitespace-nowrap text-center">
                          {line.removed ? (
                            <Button
                              type="button"
                              variant="outlined"
                              size="sm"
                              onClick={() => updateLine(line.key, { removed: false })}
                            >
                              Hoàn tác
                            </Button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                              aria-label={`Xóa dòng ${line.name}`}
                              disabled={hasExecuted}
                              title={
                                hasExecuted
                                  ? 'Không thể xóa dòng đã nhập kho, báo lỗi hoặc nghiệm thu dịch vụ'
                                  : 'Xóa dòng hàng khỏi bản điều chỉnh'
                              }
                              onClick={() => updateLine(line.key, { removed: true })}
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
