import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Search, Send, Trash2, XCircle } from 'lucide-react';
import PurchaseItemAutocomplete, {
  type UnifiedPurchaseItem,
} from '../../../components/purchasing/PurchaseItemAutocomplete';
import Button from '../../../components/ui/Button';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import Modal from '../../../components/ui/Modal';
import Pagination from '../../../components/ui/Pagination';
import QtyStepper from '../../../components/ui/QtyStepper';
import StatusBadge from '../../../components/ui/StatusBadge';
import { showToast } from '../../../components/ui/Toast';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../../constants/pagination';
import { useMaterials } from '../../../hooks/useMaterials';
import {
  useApproveL1PurchasePlanRevision,
  useApproveL2PurchasePlanRevision,
  useDeletePurchasePlanRevision,
  useRejectPurchasePlanRevision,
  useSubmitPurchasePlanRevision,
  useUpdatePurchasePlanRevision,
} from '../../../hooks/usePurchasePlans';
import { useServiceExpenseItems } from '../../../hooks/useServiceExpenseItems';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import type {
  PurchasePlanRevisionApiDto,
  PurchasePlanRevisionLineApiDto,
  PurchasePlanRevisionLineDiffApiDto,
  UpdatePurchasePlanRevisionLineRequest,
} from '../../../types/api/purchasingApi';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import {
  planRevisionChangeLabel,
  planRevisionChangeTone,
  planRevisionStatusLabel,
  planRevisionStatusTone,
} from './planRevisionHelpers';

type EditablePlanLineState = {
  key: string;
  planLineId: number | null;
  lineType: string;
  systemName: string;
  category: string;
  materialCode: string;
  productName: string;
  spec: string;
  description: string;
  unit: string;
  quantity: string;
  kgPerUnit: string;
  budgetUnitPrice: string;
  requiredDate: string;
  expectedDeliveryDate: string;
  lineNote: string;
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
  beforeQuantity?: number | null;
  beforeBudgetUnitPrice?: number | null;
  beforeBudgetAmount?: number | null;
  changeType: string;
  removed: boolean;
};

function parseOptionalPositiveNum(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const LINE_TYPE_LABELS: Record<string, string> = {
  material: 'Vật tư kho',
  service: 'Dịch vụ',
  expense: 'Chi phí ngoài',
};

function computePlanLineBudgetAmount(
  qty: number,
  unitPrice: number,
  kgPerUnit?: number | null,
): number {
  if (!Number.isFinite(qty) || !Number.isFinite(unitPrice) || qty <= 0 || unitPrice <= 0) {
    return 0;
  }
  const raw = kgPerUnit != null && kgPerUnit > 0 ? qty * kgPerUnit * unitPrice : qty * unitPrice;
  return Math.round(raw * 100) / 100;
}

function formatQty(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '0';
  return Number.isInteger(value)
    ? String(value)
    : value.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
}

function toEditableLines(
  lines: readonly PurchasePlanRevisionLineApiDto[],
  diffLines: readonly PurchasePlanRevisionLineDiffApiDto[],
): EditablePlanLineState[] {
  const diffByPlanLineId = new Map<number, PurchasePlanRevisionLineDiffApiDto>();
  for (const d of diffLines) {
    if (d.planLineId != null) {
      diffByPlanLineId.set(d.planLineId, d);
    }
  }

  return lines.map((line, idx) => {
    const diff = line.planLineId != null ? diffByPlanLineId.get(line.planLineId) : undefined;
    const isNew = line.planLineId == null;
    return {
      key: line.planLineId != null ? `pl-${line.planLineId}` : `new-${idx}`,
      planLineId: line.planLineId ?? null,
      lineType: line.lineType || 'material',
      systemName: line.systemName ?? '',
      category: line.category ?? '',
      materialCode: line.materialCode ?? '',
      productName: line.productName ?? '',
      spec: line.spec ?? '',
      description: line.description ?? '',
      unit: line.unit ?? '',
      quantity: String(line.quantity ?? 0),
      kgPerUnit: line.kgPerUnit != null ? String(line.kgPerUnit) : '',
      budgetUnitPrice: String(line.budgetUnitPrice ?? 0),
      requiredDate: line.requiredDate ? String(line.requiredDate).slice(0, 10) : '',
      expectedDeliveryDate: line.expectedDeliveryDate
        ? String(line.expectedDeliveryDate).slice(0, 10)
        : '',
      lineNote: line.lineNote ?? '',
      orderedQty: line.orderedQty ?? 0,
      receivedQty: line.receivedQty ?? 0,
      defectQty: line.defectQty ?? 0,
      factoryIssuedQty: line.factoryIssuedQty ?? 0,
      beforeQuantity: diff?.beforeQuantity ?? (isNew ? null : line.quantity),
      beforeBudgetUnitPrice: diff?.beforeBudgetUnitPrice ?? (isNew ? null : (line.budgetUnitPrice ?? 0)),
      beforeBudgetAmount:
        diff?.beforeBudgetAmount
        ?? (isNew
          ? null
          : (line.budgetAmount
            ?? computePlanLineBudgetAmount(line.quantity ?? 0, line.budgetUnitPrice ?? 0, line.kgPerUnit))),
      changeType: diff?.changeType ?? (isNew ? 'added' : 'unchanged'),
      removed: (diff?.changeType ?? '').toLowerCase() === 'removed',
    };
  });
}

function computeEffectiveChangeType(line: EditablePlanLineState): string {
  if (line.removed) return 'removed';
  if (line.planLineId == null || (line.changeType ?? '').toLowerCase() === 'added') return 'added';
  const qty = Number(String(line.quantity).replace(',', '.')) || 0;
  const price = parseCurrencyInput(line.budgetUnitPrice);
  const qtyChanged = line.beforeQuantity != null && Math.abs(qty - line.beforeQuantity) > 1e-6;
  const priceChanged =
    line.beforeBudgetUnitPrice != null && Math.abs(price - line.beforeBudgetUnitPrice) > 1e-6;
  return qtyChanged || priceChanged ? 'modified' : 'unchanged';
}

function getLineMinQty(line: {
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
}): number {
  return Math.max(
    0,
    (line.orderedQty ?? 0) + (line.factoryIssuedQty ?? 0),
    (line.receivedQty ?? 0) + (line.defectQty ?? 0),
  );
}

function hasLineExecution(line: {
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
}): boolean {
  return (
    (line.orderedQty ?? 0)
    + (line.receivedQty ?? 0)
    + (line.defectQty ?? 0)
    + (line.factoryIssuedQty ?? 0)
  ) > 0;
}

export interface PlanRevisionModalProps {
  isOpen: boolean;
  planCode: string;
  kind?: string | null;
  revision: PurchasePlanRevisionApiDto | null;
  canUpdate: boolean;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  canReject: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onRevisionUpdated?: (revision: PurchasePlanRevisionApiDto) => void;
  onRevisionDeleted?: () => void;
}

export function PlanRevisionModal({
  isOpen,
  planCode,
  kind,
  revision,
  canUpdate,
  canSubmit,
  canApproveL1,
  canApproveL2,
  canReject,
  canDelete,
  onClose,
  onRevisionUpdated,
  onRevisionDeleted,
}: PlanRevisionModalProps) {
  const updateMutation = useUpdatePurchasePlanRevision();
  const submitMutation = useSubmitPurchasePlanRevision();
  const approveL1Mutation = useApproveL1PurchasePlanRevision();
  const approveL2Mutation = useApproveL2PurchasePlanRevision();
  const rejectMutation = useRejectPurchasePlanRevision();
  const deleteMutation = useDeletePurchasePlanRevision();

  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [lineStates, setLineStates] = useState<EditablePlanLineState[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (!revision) return;
    setReason(revision.reason ?? '');
    setNote(revision.note ?? '');
    setLineStates(toEditableLines(revision.lines ?? [], revision.diffLines ?? []));
    setExpandedKeys({});
    setSearchText('');
    setPage(1);
    setPageSize(DEFAULT_LIST_PAGE_SIZE);
    setRejectOpen(false);
    setRejectReason('');
  }, [revision]);

  const statusKey = (revision?.status ?? '').trim().toLowerCase();
  const isDraftOrRejected = statusKey === 'draft' || statusKey === 'rejected';
  const isPendingL1 = statusKey === 'pending_l1';
  const isPendingL2 = statusKey === 'pending_l2';
  const canEdit = Boolean(revision && canUpdate && isDraftOrRejected);
  const canDeleteDraft = canDelete ?? canUpdate;

  const { data: materialsPage } = useMaterials({ all: true }, { enabled: isOpen && canEdit });
  const { data: serviceItemsPage } = useServiceExpenseItems(
    { all: true },
    { enabled: isOpen && canEdit },
  );
  const materials = materialsPage?.items ?? [];
  const serviceItems = serviceItemsPage?.items ?? [];

  const busy =
    updateMutation.isPending
    || submitMutation.isPending
    || approveL1Mutation.isPending
    || approveL2Mutation.isPending
    || rejectMutation.isPending
    || deleteMutation.isPending;

  const computedTotalAfter = useMemo(() => {
    if (!revision) return 0;
    if (!canEdit) return revision.budgetTotal ?? 0;
    return lineStates.reduce((sum, line) => {
      if (line.removed) return sum;
      const qty = Number(String(line.quantity).replace(',', '.')) || 0;
      const price = parseCurrencyInput(line.budgetUnitPrice);
      return sum + computePlanLineBudgetAmount(qty, price, parseOptionalPositiveNum(line.kgPerUnit));
    }, 0);
  }, [canEdit, lineStates, revision]);

  const showReadOnlyDiff = Boolean(revision && !canEdit && (revision.diffLines?.length ?? 0) > 0);
  const diffLinesSource = useMemo(() => revision?.diffLines ?? [], [revision?.diffLines]);
  const totalSourceCount = showReadOnlyDiff ? diffLinesSource.length : lineStates.length;

  const filteredDiffLines = useMemo(() => {
    if (!showReadOnlyDiff) return [];
    const q = searchText.trim();
    if (!q) return diffLinesSource;
    return diffLinesSource.filter(d =>
      matchesVietnameseSearch(q, d.materialCode ?? '', d.productName),
    );
  }, [diffLinesSource, searchText, showReadOnlyDiff]);

  const filteredLineStates = useMemo(() => {
    if (showReadOnlyDiff) return [];
    const q = searchText.trim();
    if (!q) return lineStates;
    return lineStates.filter(l =>
      matchesVietnameseSearch(q, l.materialCode, l.productName),
    );
  }, [lineStates, searchText, showReadOnlyDiff]);

  const totalFilteredItems = showReadOnlyDiff
    ? filteredDiffLines.length
    : filteredLineStates.length;
  const totalPages = Math.max(1, Math.ceil(totalFilteredItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const visibleDiffLines = useMemo(
    () => filteredDiffLines.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredDiffLines, pageSize, safePage],
  );

  const visibleLineStates = useMemo(
    () => filteredLineStates.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredLineStates, pageSize, safePage],
  );

  const revisionLineByPlanLineId = useMemo(() => {
    const map = new Map<number, PurchasePlanRevisionLineApiDto>();
    for (const l of revision?.lines ?? []) {
      if (l.planLineId != null) map.set(l.planLineId, l);
    }
    return map;
  }, [revision?.lines]);

  const revisionLineByKey = useMemo(() => {
    const map = new Map<string, PurchasePlanRevisionLineApiDto>();
    for (const l of revision?.lines ?? []) {
      const k = `${(l.materialCode ?? '').trim().toLowerCase()}|${(l.productName ?? '').trim().toLowerCase()}`;
      if (!map.has(k)) map.set(k, l);
    }
    return map;
  }, [revision?.lines]);

  if (!revision) return null;

  const isAdhoc = (kind ?? '').trim().toLowerCase() === 'adhoc';
  const kindLabel = isAdhoc ? 'MHPS' : 'KHMH';
  const totalBefore = revision.previousBudgetTotal ?? 0;
  const diffAmount = computedTotalAfter - totalBefore;
  const diffPercent = totalBefore > 0
    ? Math.round((diffAmount / totalBefore) * 10000) / 100
    : null;

  const validateLines = (): string | null => {
    const activeLines = lineStates.filter(l => !l.removed);
    if (activeLines.length === 0) {
      return 'Kế hoạch phải có ít nhất 1 dòng hàng.';
    }
    for (const line of activeLines) {
      if (!line.productName.trim()) {
        return 'Vui lòng chọn vật tư / dịch vụ cho tất cả các dòng.';
      }
      const qtyNum = Number(String(line.quantity).replace(',', '.')) || 0;
      if (qtyNum <= 0) {
        return `Số lượng của "${line.productName}" phải lớn hơn 0.`;
      }
      const minQty = getLineMinQty(line);
      if (minQty > 0 && qtyNum < minQty) {
        return `Số lượng "${line.productName}" không được nhỏ hơn mức đã thực hiện (${formatQty(minQty)}).`;
      }
    }
    return null;
  };

  const buildUpdatePayload = () => {
    const linesPayload: UpdatePurchasePlanRevisionLineRequest[] = lineStates
      .filter(l => !l.removed)
      .map(l => ({
        planLineId: l.planLineId ?? null,
        lineType: l.lineType || 'material',
        systemName: l.systemName.trim() || null,
        category: l.category.trim() || null,
        materialCode: l.materialCode.trim() || null,
        productName: l.productName.trim(),
        spec: l.spec.trim() || null,
        description: l.description.trim() || null,
        unit: l.unit.trim() || 'Cái',
        quantity: Number(String(l.quantity).replace(',', '.')) || 0,
        kgPerUnit: parseOptionalPositiveNum(l.kgPerUnit),
        budgetUnitPrice: parseCurrencyInput(l.budgetUnitPrice),
        requiredDate: l.requiredDate.trim() || null,
        expectedDeliveryDate: l.expectedDeliveryDate.trim() || null,
        lineNote: l.lineNote.trim() || null,
      }));
    return {
      reason: reason.trim() || null,
      note: note.trim() || null,
      lines: linesPayload,
    };
  };

  const handleSaveDraft = async () => {
    const lineError = validateLines();
    if (lineError) {
      showToast('error', lineError);
      return;
    }
    try {
      const updated = await updateMutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
        body: buildUpdatePayload(),
      });
      showToast('success', `Đã lưu nháp điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, `Không lưu được bản nháp điều chỉnh ${kindLabel}.`);
    }
  };

  const handleSubmit = async () => {
    if (!reason.trim()) {
      showToast('error', 'Vui lòng nhập lý do điều chỉnh trước khi gửi duyệt.');
      return;
    }
    const lineError = validateLines();
    if (lineError) {
      showToast('error', lineError);
      return;
    }
    try {
      if (canEdit) {
        await updateMutation.mutateAsync({
          code: planCode,
          revisionId: revision.id,
          body: buildUpdatePayload(),
        });
      }
      const updated = await submitMutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã gửi duyệt điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, `Không gửi duyệt được điều chỉnh ${kindLabel}.`);
    }
  };

  const handleApproveL1 = async () => {
    try {
      const updated = await approveL1Mutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã duyệt cấp 1 điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, `Không duyệt cấp 1 được điều chỉnh ${kindLabel}.`);
    }
  };

  const handleApproveL2 = async () => {
    try {
      const updated = await approveL2Mutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã duyệt cấp 2 và áp dụng v${updated.revisionNumber} vào ${kindLabel}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, `Không duyệt cấp 2 được điều chỉnh ${kindLabel}.`);
    }
  };

  const handleConfirmReject = async () => {
    try {
      const updated = await rejectMutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
        reason: rejectReason.trim() || undefined,
      });
      showToast('success', `Đã từ chối điều chỉnh v${updated.revisionNumber}.`);
      setRejectOpen(false);
      setRejectReason('');
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, `Không từ chối được điều chỉnh ${kindLabel}.`);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã xóa bản nháp v${revision.revisionNumber}.`);
      onRevisionDeleted?.();
      onClose();
    } catch (err) {
      showApiErrorToast(err, `Không xóa được bản nháp điều chỉnh ${kindLabel}.`);
    }
  };

  const updateLine = (key: string, patch: Partial<EditablePlanLineState>) => {
    setLineStates(prev => prev.map(l => (l.key === key ? { ...l, ...patch } : l)));
  };

  const handleSelectItem = (key: string, item: UnifiedPurchaseItem) => {
    setLineStates(prev =>
      prev.map(l => {
        if (l.key !== key) return l;
        const currentPrice = parseCurrencyInput(l.budgetUnitPrice);
        return {
          ...l,
          materialCode: item.code,
          productName: item.name,
          unit: item.unit || l.unit || 'Cái',
          lineType: item.lineType,
          budgetUnitPrice:
            currentPrice === 0 && item.referencePrice != null
              ? String(item.referencePrice)
              : l.budgetUnitPrice,
        };
      }),
    );
  };

  const handleAddLine = () => {
    const newKey = `added-${Date.now()}-${lineStates.length}`;
    const nextLength = lineStates.length + 1;
    setLineStates(prev => [
      ...prev,
      {
        key: newKey,
        planLineId: null,
        lineType: 'material',
        systemName: '',
        category: '',
        materialCode: '',
        productName: '',
        spec: '',
        description: '',
        unit: '',
        quantity: '1',
        kgPerUnit: '',
        budgetUnitPrice: '0',
        requiredDate: '',
        expectedDeliveryDate: '',
        lineNote: '',
        orderedQty: 0,
        receivedQty: 0,
        defectQty: 0,
        factoryIssuedQty: 0,
        beforeQuantity: null,
        beforeBudgetUnitPrice: null,
        beforeBudgetAmount: null,
        changeType: 'added',
        removed: false,
      },
    ]);
    setExpandedKeys(prev => ({ ...prev, [newKey]: true }));
    setSearchText('');
    setPage(Math.max(1, Math.ceil(nextLength / pageSize)));
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {isDraftOrRejected && canDeleteDraft ? (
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
      size="full"
      className="!max-w-[min(1520px,calc(100vw-24px))] !w-[min(1520px,calc(100vw-24px))]"
      headerCompact
      title={`Điều chỉnh ${kindLabel} ${revision.planCode || planCode} · v${revision.revisionNumber}`}
      titleAdornment={(
        <StatusBadge
          tone={planRevisionStatusTone(revision.status)}
          label={planRevisionStatusLabel(revision.status)}
        />
      )}
      subtitle={(
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
          <span>
            Tổng dự toán trước → sau:{' '}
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
        </div>
      )}
      footer={footer}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="plan-rev-reason" className="mb-1 block text-xs font-medium text-slate-700">
              Lý do điều chỉnh {canEdit ? <span className="text-rose-600">*</span> : null}
            </label>
            {canEdit ? (
              <textarea
                id="plan-rev-reason"
                className="form-input w-full text-sm"
                rows={2}
                placeholder={`Nhập lý do điều chỉnh ${kindLabel} (bắt buộc khi gửi duyệt)`}
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
            ) : (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
                {revision.reason || '—'}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="plan-rev-note" className="mb-1 block text-xs font-medium text-slate-700">
              Ghi chú điều chỉnh
            </label>
            {canEdit ? (
              <textarea
                id="plan-rev-note"
                className="form-input w-full text-sm"
                rows={2}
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
            <label htmlFor="plan-rev-reject-reason" className="block text-xs font-medium text-rose-900">
              Lý do từ chối điều chỉnh
            </label>
            <textarea
              id="plan-rev-reject-reason"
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

        {(totalSourceCount > 0 || canEdit) ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {totalSourceCount > 0 ? (
                <div className="relative">
                  <Search
                    size={14}
                    aria-hidden
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    className="form-input w-64 pl-8 text-xs"
                    placeholder="Tìm mã vật tư, tên hàng..."
                    aria-label="Tìm mã vật tư, tên hàng"
                    value={searchText}
                    onChange={e => {
                      setSearchText(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              ) : null}
              <span className="text-xs font-medium text-slate-600">
                {showReadOnlyDiff
                  ? `Hiển thị ${visibleDiffLines.length} / ${totalFilteredItems} dòng`
                  : `Danh sách dòng điều chỉnh (${lineStates.filter(l => !l.removed).length} dòng)`}
              </span>
            </div>
            {canEdit ? (
              <Button
                type="button"
                variant="outlined"
                size="sm"
                leftIcon={Plus}
                disabled={busy}
                onClick={handleAddLine}
              >
                Thêm dòng hàng
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="pur-erp__table w-full min-w-[820px]">
            <thead>
              <tr>
                <th className="whitespace-nowrap">Mã vật tư</th>
                <th className="whitespace-nowrap">Tên hàng</th>
                <th className="whitespace-nowrap">ĐVT</th>
                <th className="pur-erp__th-num whitespace-nowrap">SL (Trước → Sau)</th>
                <th className="pur-erp__th-num whitespace-nowrap">Đơn giá DT (Trước → Sau)</th>
                <th className="pur-erp__th-num whitespace-nowrap">Thành tiền (Trước → Sau)</th>
                <th className="whitespace-nowrap">Ghi chú</th>
                <th className="pur-erp__th-status whitespace-nowrap">Thay đổi</th>
                <th className="pur-erp__th-actions sticky right-0 z-10 whitespace-nowrap border-l border-slate-200 bg-slate-50">
                  {canEdit ? 'Thao tác' : 'Chi tiết'}
                </th>
              </tr>
            </thead>
            <tbody>
              {showReadOnlyDiff ? (
                visibleDiffLines.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-sm text-slate-500">
                      Không tìm thấy dòng hàng phù hợp.
                    </td>
                  </tr>
                ) : (
                  visibleDiffLines.flatMap((diff, idx) => {
                    const isRemoved = (diff.changeType ?? '').toLowerCase() === 'removed';
                    const rowKey = `diff-${diff.planLineId ?? 'new'}-${idx}`;
                    const isExpanded = Boolean(expandedKeys[rowKey]);
                    const matchedLine =
                      (diff.planLineId != null ? revisionLineByPlanLineId.get(diff.planLineId) : undefined)
                      ?? revisionLineByKey.get(
                        `${(diff.materialCode ?? '').trim().toLowerCase()}|${(diff.productName ?? '').trim().toLowerCase()}`,
                      );
                    const detailLineType =
                      diff.afterLineType ?? diff.beforeLineType ?? matchedLine?.lineType ?? 'material';

                    const rows: ReactNode[] = [
                      <tr
                        key={rowKey}
                        className={isRemoved ? 'bg-rose-50/40 line-through opacity-70' : undefined}
                      >
                        <td className="whitespace-nowrap font-mono text-xs">
                          {diff.materialCode?.trim() || '—'}
                        </td>
                        <td className="min-w-[180px] text-sm font-medium text-slate-800">
                          {diff.productName}
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-600">
                          {diff.unit || '—'}
                        </td>
                        <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                          {diff.beforeQuantity != null ? `${formatQty(diff.beforeQuantity)} → ` : ''}
                          <strong>{formatQty(diff.afterQuantity ?? 0)}</strong>
                        </td>
                        <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                          {diff.beforeBudgetUnitPrice != null
                            ? `${formatCurrencyFull(diff.beforeBudgetUnitPrice)} → `
                            : ''}
                          <strong>{formatCurrencyFull(diff.afterBudgetUnitPrice ?? 0)}</strong>
                        </td>
                        <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                          {diff.beforeBudgetAmount != null ? (
                            <div className="text-xs text-slate-500">
                              {`${formatCurrencyFull(diff.beforeBudgetAmount)} →`}
                            </div>
                          ) : null}
                          <div className="font-medium text-slate-900">
                            {formatCurrencyFull(diff.afterBudgetAmount ?? 0)}
                          </div>
                        </td>
                        <td className="min-w-[110px] text-xs text-slate-600">
                          {diff.afterLineNote || diff.beforeLineNote || '—'}
                        </td>
                        <td className="pur-erp__td-status whitespace-nowrap">
                          <StatusBadge
                            tone={planRevisionChangeTone(diff.changeType)}
                            label={planRevisionChangeLabel(diff.changeType)}
                          />
                        </td>
                        <td
                          className={`pur-erp__td-actions sticky right-0 z-10 whitespace-nowrap border-l border-slate-200 text-center ${
                            isRemoved ? 'bg-rose-50' : 'bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            className="btn btn-outline btn-sm text-slate-600"
                            aria-expanded={isExpanded}
                            aria-label={`Chi tiết dòng ${diff.productName || rowKey}`}
                            onClick={() => toggleExpand(rowKey)}
                          >
                            {isExpanded ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
                          </button>
                        </td>
                      </tr>,
                    ];

                    if (isExpanded) {
                      rows.push(
                        <tr key={`${rowKey}-detail`} className="bg-slate-50/70">
                          <td colSpan={9} className="p-0">
                            <div className="grid grid-cols-1 gap-3 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Phân loại dòng</div>
                                <div className="text-slate-800">
                                  {LINE_TYPE_LABELS[detailLineType] ?? detailLineType}
                                </div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">ĐVT</div>
                                <div className="text-slate-800">{diff.unit || matchedLine?.unit || '—'}</div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Hệ</div>
                                <div className="text-slate-800">{matchedLine?.systemName || '—'}</div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Danh mục / Nhóm</div>
                                <div className="text-slate-800">{matchedLine?.category || '—'}</div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Quy cách</div>
                                <div className="text-slate-800">{matchedLine?.spec || '—'}</div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Diễn giải</div>
                                <div className="text-slate-800">{matchedLine?.description || '—'}</div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">KG/ĐVT</div>
                                <div className="text-slate-800 tabular-nums">
                                  {matchedLine?.kgPerUnit != null ? formatQty(matchedLine.kgPerUnit) : '—'}
                                </div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Ngày cần hàng</div>
                                <div className="text-slate-800 tabular-nums">
                                  {matchedLine?.requiredDate ? String(matchedLine.requiredDate).slice(0, 10) : '—'}
                                </div>
                              </div>
                              <div>
                                <div className="mb-1 font-medium text-slate-500">Ngày giao dự kiến</div>
                                <div className="text-slate-800 tabular-nums">
                                  {matchedLine?.expectedDeliveryDate
                                    ? String(matchedLine.expectedDeliveryDate).slice(0, 10)
                                    : '—'}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>,
                      );
                    }

                    return rows;
                  })
                )
              ) : visibleLineStates.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-sm text-slate-500">
                    {lineStates.length === 0
                      ? 'Không có dòng hàng trong phiên bản điều chỉnh này.'
                      : 'Không tìm thấy dòng hàng phù hợp.'}
                  </td>
                </tr>
              ) : (
                visibleLineStates.flatMap(line => {
                  const qtyNum = Number(String(line.quantity).replace(',', '.')) || 0;
                  const priceNum = parseCurrencyInput(line.budgetUnitPrice);
                  const lineAmountAfter = line.removed
                    ? 0
                    : computePlanLineBudgetAmount(qtyNum, priceNum, parseOptionalPositiveNum(line.kgPerUnit));
                  const lineAmountBefore = line.beforeBudgetAmount ?? 0;
                  const minQty = getLineMinQty(line);
                  const executed = hasLineExecution(line);
                  const effectiveChange = computeEffectiveChangeType(line);
                  const isExpanded = Boolean(expandedKeys[line.key]);
                  const canEditLineDetails = canEdit && !line.removed;
                  const canEditUnit =
                    canEditLineDetails && (line.lineType !== 'material' || !line.materialCode.trim());

                  const rows: ReactNode[] = [
                    <tr
                      key={line.key}
                      className={line.removed ? 'bg-rose-50/40 line-through opacity-70' : undefined}
                    >
                      <td className="whitespace-nowrap font-mono text-xs">
                        {line.materialCode.trim() || '—'}
                      </td>
                      <td className="min-w-[180px]">
                        {canEditLineDetails ? (
                          <div className="space-y-1">
                            <PurchaseItemAutocomplete
                              value={line.materialCode}
                              materials={materials}
                              serviceItems={serviceItems}
                              fallbackLabel={line.productName}
                              disabled={executed}
                              onSelect={item => handleSelectItem(line.key, item)}
                            />
                            {executed ? (
                              <div className="flex flex-wrap gap-1">
                                {line.orderedQty > 0 ? (
                                  <span className="pur-erp__pill pur-erp__pill--info whitespace-nowrap text-[11px]">
                                    {`Đã đặt: ${formatQty(line.orderedQty)}`}
                                  </span>
                                ) : null}
                                {line.factoryIssuedQty > 0 ? (
                                  <span className="pur-erp__pill pur-erp__pill--warning whitespace-nowrap text-[11px]">
                                    {`Xuất NM: ${formatQty(line.factoryIssuedQty)}`}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-sm font-medium text-slate-800">
                            {line.productName || '—'}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-600">{line.unit || '—'}</td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        {canEditLineDetails ? (
                          <div className="flex flex-col items-end gap-1">
                            {line.beforeQuantity != null ? (
                              <span className="text-[11px] text-slate-500">
                                {`Trước: ${formatQty(line.beforeQuantity)}`}
                              </span>
                            ) : null}
                            <QtyStepper
                              value={line.quantity}
                              onChange={val => updateLine(line.key, { quantity: val })}
                              min={minQty}
                              allowDecimal
                              ariaLabel={`Số lượng ${line.productName || line.key}`}
                            />
                            {minQty > 0 ? (
                              <span className="text-[10px] text-amber-700">
                                {`Tối thiểu: ${formatQty(minQty)}`}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span>
                            {line.beforeQuantity != null ? `${formatQty(line.beforeQuantity)} → ` : ''}
                            <strong>{formatQty(line.removed ? 0 : qtyNum)}</strong>
                          </span>
                        )}
                      </td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        {canEditLineDetails ? (
                          <div className="flex flex-col items-end gap-1">
                            {line.beforeBudgetUnitPrice != null ? (
                              <span className="text-[11px] text-slate-500">
                                {`Trước: ${formatCurrencyFull(line.beforeBudgetUnitPrice)}`}
                              </span>
                            ) : null}
                            <CurrencyInput
                              value={line.budgetUnitPrice}
                              onChange={raw => updateLine(line.key, { budgetUnitPrice: raw })}
                              ariaLabel={`Đơn giá DT ${line.productName || line.key}`}
                              compact
                              className="w-28"
                            />
                          </div>
                        ) : (
                          <span>
                            {line.beforeBudgetUnitPrice != null
                              ? `${formatCurrencyFull(line.beforeBudgetUnitPrice)} → `
                              : ''}
                            <strong>{formatCurrencyFull(line.removed ? 0 : priceNum)}</strong>
                          </span>
                        )}
                      </td>
                      <td className="pur-erp__td-num whitespace-nowrap tabular-nums">
                        <div className="text-xs text-slate-500">
                          {line.beforeBudgetAmount != null ? `${formatCurrencyFull(lineAmountBefore)} →` : ''}
                        </div>
                        <div className="font-medium text-slate-900">
                          {formatCurrencyFull(Number.isFinite(lineAmountAfter) ? lineAmountAfter : 0)}
                        </div>
                      </td>
                      <td className="min-w-[110px]">
                        {canEditLineDetails ? (
                          <input
                            type="text"
                            className="form-input w-full text-xs"
                            aria-label={`Ghi chú ${line.productName || line.key}`}
                            value={line.lineNote}
                            onChange={e => updateLine(line.key, { lineNote: e.target.value })}
                          />
                        ) : (
                          <span className="text-xs text-slate-600">{line.lineNote || '—'}</span>
                        )}
                      </td>
                      <td className="pur-erp__td-status whitespace-nowrap">
                        <StatusBadge
                          tone={planRevisionChangeTone(effectiveChange)}
                          label={planRevisionChangeLabel(effectiveChange)}
                        />
                      </td>
                      <td
                        className={`pur-erp__td-actions sticky right-0 z-10 whitespace-nowrap border-l border-slate-200 text-center ${
                          line.removed ? 'bg-rose-50' : 'bg-white'
                        }`}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm text-slate-600"
                            aria-expanded={isExpanded}
                            aria-label={`Chi tiết dòng ${line.productName || line.key}`}
                            title={isExpanded ? 'Thu gọn chi tiết dòng' : 'Xem / sửa chi tiết dòng'}
                            onClick={() => toggleExpand(line.key)}
                          >
                            {isExpanded ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
                          </button>
                          {canEdit ? (
                            line.removed ? (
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
                                aria-label={`Xóa dòng ${line.productName || line.key}`}
                                disabled={executed}
                                title={
                                  executed
                                    ? 'Không thể xóa dòng đã đặt hàng, nhập kho hoặc xuất nhà máy'
                                    : 'Xóa dòng hàng khỏi bản điều chỉnh'
                                }
                                onClick={() => updateLine(line.key, { removed: true })}
                              >
                                <Trash2 size={14} aria-hidden />
                              </button>
                            )
                          ) : null}
                        </div>
                      </td>
                    </tr>,
                  ];

                  if (isExpanded) {
                    rows.push(
                      <tr key={`${line.key}-detail`} className="bg-slate-50/70">
                        <td colSpan={9} className="p-0">
                          <div className="grid grid-cols-1 gap-3 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Phân loại dòng
                              </label>
                              {canEditLineDetails ? (
                                <select
                                  className="form-input w-full text-xs"
                                  aria-label={`Phân loại dòng ${line.productName || line.key}`}
                                  disabled={executed}
                                  value={line.lineType}
                                  onChange={e => updateLine(line.key, { lineType: e.target.value })}
                                >
                                  <option value="material">Vật tư kho</option>
                                  <option value="service">Dịch vụ</option>
                                  <option value="expense">Chi phí ngoài</option>
                                </select>
                              ) : (
                                <div className="text-slate-800">
                                  {LINE_TYPE_LABELS[line.lineType] ?? line.lineType}
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                ĐVT
                              </label>
                              {canEditUnit ? (
                                <input
                                  type="text"
                                  className="form-input w-full text-xs"
                                  aria-label={`ĐVT ${line.productName || line.key}`}
                                  value={line.unit}
                                  onChange={e => updateLine(line.key, { unit: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800">{line.unit || '—'}</div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Hệ
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="text"
                                  className="form-input w-full text-xs"
                                  aria-label={`Hệ ${line.productName || line.key}`}
                                  value={line.systemName}
                                  onChange={e => updateLine(line.key, { systemName: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800">{line.systemName || '—'}</div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Danh mục / Nhóm
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="text"
                                  className="form-input w-full text-xs"
                                  aria-label={`Danh mục / Nhóm ${line.productName || line.key}`}
                                  value={line.category}
                                  onChange={e => updateLine(line.key, { category: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800">{line.category || '—'}</div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Quy cách
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="text"
                                  className="form-input w-full text-xs"
                                  aria-label={`Quy cách ${line.productName || line.key}`}
                                  value={line.spec}
                                  onChange={e => updateLine(line.key, { spec: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800">{line.spec || '—'}</div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Diễn giải
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="text"
                                  className="form-input w-full text-xs"
                                  aria-label={`Diễn giải ${line.productName || line.key}`}
                                  value={line.description}
                                  onChange={e => updateLine(line.key, { description: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800">{line.description || '—'}</div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                KG/ĐVT
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  className="form-input w-full text-xs tabular-nums"
                                  aria-label={`KG/ĐVT ${line.productName || line.key}`}
                                  value={line.kgPerUnit}
                                  onChange={e => updateLine(line.key, { kgPerUnit: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800 tabular-nums">
                                  {line.kgPerUnit || '—'}
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Ngày cần hàng
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="date"
                                  className="form-input w-full text-xs tabular-nums"
                                  aria-label={`Ngày cần hàng ${line.productName || line.key}`}
                                  value={line.requiredDate}
                                  onChange={e => updateLine(line.key, { requiredDate: e.target.value })}
                                />
                              ) : (
                                <div className="text-slate-800 tabular-nums">
                                  {line.requiredDate || '—'}
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-slate-600">
                                Ngày giao dự kiến
                              </label>
                              {canEditLineDetails ? (
                                <input
                                  type="date"
                                  className="form-input w-full text-xs tabular-nums"
                                  aria-label={`Ngày giao dự kiến ${line.productName || line.key}`}
                                  value={line.expectedDeliveryDate}
                                  onChange={e =>
                                    updateLine(line.key, { expectedDeliveryDate: e.target.value })
                                  }
                                />
                              ) : (
                                <div className="text-slate-800 tabular-nums">
                                  {line.expectedDeliveryDate || '—'}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>,
                    );
                  }

                  return rows;
                })
              )}
            </tbody>
          </table>
        </div>

        {totalSourceCount > 10 ? (
          <Pagination
            embedded
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            pageSize={pageSize}
            onPageSizeChange={nextSize => {
              setPageSize(nextSize);
              setPage(1);
            }}
            totalItems={totalFilteredItems}
            itemLabel="dòng"
          />
        ) : null}
      </div>
    </Modal>
  );
}
