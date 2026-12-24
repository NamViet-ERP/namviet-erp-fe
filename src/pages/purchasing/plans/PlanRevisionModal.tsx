import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Search, Send, Trash2, XCircle } from 'lucide-react';
import PurchaseItemAutocomplete, {
  type UnifiedPurchaseItem,
} from '../../../components/purchasing/PurchaseItemAutocomplete';
import PurchasePlanLineDetailRow from '../../../components/purchasing/PurchasePlanLineDetailRow';
import {
  currencyToDraft,
  dateToDraft,
  emptyLine,
  numToDraft,
  parseOptionalCurrency,
  resolveDraftStageAmount,
  type DraftLine,
  type PurchasePlanLineType,
} from '../../../components/purchasing/createPurchasePlanDraft';
import { applyDraftLinePatch } from '../../../components/purchasing/useCreatePurchasePlanForm';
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
import { useSuppliers } from '../../../hooks/useSuppliers';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import type {
  PurchasePlanRevisionApiDto,
  PurchasePlanRevisionLineApiDto,
  PurchasePlanRevisionLineDiffApiDto,
  SupplierMaterialRiskApiDto,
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
  materialGroup: string;
  materialCode: string;
  productName: string;
  spec: string;
  description: string;
  unit: string;
  quantity: string;
  kgPerUnit: string;
  budgetUnitPrice: string;
  proposalKgPerUnit: string;
  proposalUnitPrice: string;
  proposalAmount: string;
  proposalSupplierName: string;
  proposalNote: string;
  proposalStatus: string;
  purchaseKgPerUnit: string;
  purchaseUnitPrice: string;
  purchaseAmount: string;
  purchaseSupplierName: string;
  purchaseNote: string;
  selectedUnitPrice: string;
  selectedKgPerUnit: string;
  selectedAmount: string;
  selectedSupplierName: string;
  selectionReason: string;
  lockProposalAmount: boolean;
  lockPurchaseAmount: boolean;
  lockSelectedAmount: boolean;
  purchaseStatus: string;
  actualReceiptDate: string;
  requiredDate: string;
  expectedDeliveryDate: string;
  lineNote: string;
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
  generalIssuedQty: number;
  beforeQuantity?: number | null;
  beforeBudgetUnitPrice?: number | null;
  beforeBudgetAmount?: number | null;
  changeType: string;
  removed: boolean;
  initialSignature?: string | null;
  serverDetailModified?: boolean;
};

const EMPTY_RISKS: SupplierMaterialRiskApiDto[] = [];

function parseOptionalPositiveNum(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeLineType(raw?: string | null): PurchasePlanLineType {
  return raw === 'service' || raw === 'expense' ? raw : 'material';
}

function serializeLineDetails(line: EditablePlanLineState): string {
  return JSON.stringify([
    line.lineType,
    line.unit.trim(),
    line.systemName.trim(),
    line.category.trim(),
    line.materialGroup.trim(),
    line.spec.trim(),
    line.description.trim(),
    line.kgPerUnit.trim(),
    line.requiredDate.trim(),
    line.expectedDeliveryDate.trim(),
    line.lineNote.trim(),
    line.proposalKgPerUnit.trim(),
    line.proposalUnitPrice.trim(),
    line.proposalSupplierName.trim(),
    line.proposalNote.trim(),
    line.proposalStatus.trim(),
    line.purchaseKgPerUnit.trim(),
    line.purchaseUnitPrice.trim(),
    line.purchaseSupplierName.trim(),
    line.purchaseNote.trim(),
    line.selectedUnitPrice.trim(),
    line.selectedKgPerUnit.trim(),
    line.selectedSupplierName.trim(),
    line.selectionReason.trim(),
  ]);
}

function toDraftLine(line: EditablePlanLineState): DraftLine {
  const base = emptyLine(normalizeLineType(line.lineType));
  return {
    ...base,
    key: line.key,
    sourcePlanLineId: line.planLineId,
    orderedQty: line.orderedQty,
    materialCode: line.materialCode,
    productName: line.productName,
    unit: line.unit,
    quantity: line.quantity,
    systemName: line.systemName,
    category: line.category,
    materialGroup: line.materialGroup,
    spec: line.spec,
    description: line.description,
    lineNote: line.lineNote,
    kgPerUnit: line.kgPerUnit,
    purchaseStatus: line.purchaseStatus,
    budgetUnitPrice: line.budgetUnitPrice,
    proposalKgPerUnit: line.proposalKgPerUnit,
    proposalUnitPrice: line.proposalUnitPrice,
    proposalAmount: line.proposalAmount,
    proposalSupplierName: line.proposalSupplierName,
    proposalNote: line.proposalNote,
    proposalStatus: line.proposalStatus,
    purchaseKgPerUnit: line.purchaseKgPerUnit,
    purchaseUnitPrice: line.purchaseUnitPrice,
    purchaseAmount: line.purchaseAmount,
    purchaseSupplierName: line.purchaseSupplierName,
    purchaseNote: line.purchaseNote,
    selectedUnitPrice: line.selectedUnitPrice,
    selectedKgPerUnit: line.selectedKgPerUnit,
    selectedAmount: line.selectedAmount,
    selectedSupplierName: line.selectedSupplierName,
    selectionReason: line.selectionReason,
    expectedDeliveryDate: line.expectedDeliveryDate,
    actualReceiptDate: line.actualReceiptDate,
    requiredDate: line.requiredDate,
    lockProposalAmount: line.lockProposalAmount,
    lockPurchaseAmount: line.lockPurchaseAmount,
    lockSelectedAmount: line.lockSelectedAmount,
  };
}

function toDraftLineFromSnapshot(
  matchedLine: PurchasePlanRevisionLineApiDto | undefined,
  diff: PurchasePlanRevisionLineDiffApiDto,
  rowKey: string,
): DraftLine {
  const lineType = normalizeLineType(
    diff.afterLineType ?? diff.beforeLineType ?? matchedLine?.lineType,
  );
  const isMaterial = lineType === 'material';
  const base = emptyLine(lineType);
  return {
    ...base,
    key: rowKey,
    sourcePlanLineId: matchedLine?.planLineId ?? diff.planLineId ?? null,
    orderedQty: matchedLine?.orderedQty ?? 0,
    materialCode: matchedLine?.materialCode ?? diff.materialCode ?? '',
    productName: matchedLine?.productName ?? diff.productName ?? '',
    unit: matchedLine?.unit ?? diff.unit ?? '',
    quantity: String(matchedLine?.quantity ?? diff.afterQuantity ?? diff.beforeQuantity ?? 0),
    systemName: matchedLine?.systemName ?? '',
    category: matchedLine?.category ?? '',
    materialGroup:
      matchedLine?.materialGroup ?? diff.afterMaterialGroup ?? diff.beforeMaterialGroup ?? '',
    spec: matchedLine?.spec ?? '',
    description: matchedLine?.description ?? '',
    lineNote: matchedLine?.lineNote ?? diff.afterLineNote ?? diff.beforeLineNote ?? '',
    kgPerUnit: isMaterial ? numToDraft(matchedLine?.kgPerUnit) : '',
    budgetUnitPrice: currencyToDraft(
      matchedLine?.budgetUnitPrice ?? diff.afterBudgetUnitPrice ?? diff.beforeBudgetUnitPrice,
    ),
    budgetAmount: currencyToDraft(
      matchedLine?.budgetAmount ?? diff.afterBudgetAmount ?? diff.beforeBudgetAmount,
    ),
    proposalKgPerUnit: isMaterial ? numToDraft(matchedLine?.proposalKgPerUnit) : '',
    proposalUnitPrice: currencyToDraft(matchedLine?.proposalUnitPrice),
    proposalAmount: currencyToDraft(matchedLine?.proposalAmount),
    proposalSupplierName: matchedLine?.proposalSupplierName ?? '',
    proposalNote: matchedLine?.proposalNote ?? '',
    proposalStatus: matchedLine?.proposalStatus ?? '',
    purchaseKgPerUnit: isMaterial ? numToDraft(matchedLine?.purchaseKgPerUnit) : '',
    purchaseUnitPrice: currencyToDraft(matchedLine?.purchaseUnitPrice),
    purchaseAmount: currencyToDraft(matchedLine?.purchaseAmount),
    purchaseSupplierName: matchedLine?.purchaseSupplierName ?? '',
    purchaseNote: matchedLine?.purchaseNote ?? '',
    selectedUnitPrice: currencyToDraft(matchedLine?.selectedUnitPrice),
    selectedKgPerUnit: isMaterial ? numToDraft(matchedLine?.selectedKgPerUnit) : '',
    selectedAmount: currencyToDraft(matchedLine?.selectedAmount),
    selectedSupplierName: matchedLine?.selectedSupplierName ?? '',
    selectionReason: matchedLine?.selectionReason ?? '',
    requiredDate: dateToDraft(matchedLine?.requiredDate),
    expectedDeliveryDate: dateToDraft(matchedLine?.expectedDeliveryDate),
    lockBudgetAmount: true,
    lockProposalAmount: matchedLine?.proposalAmount != null,
    lockPurchaseAmount: matchedLine?.purchaseAmount != null,
    lockSelectedAmount: matchedLine?.selectedAmount != null,
  };
}

function applyDraftPatchToEditableLine(
  line: EditablePlanLineState,
  patch: Partial<DraftLine>,
): EditablePlanLineState {
  const nextDraft = applyDraftLinePatch(toDraftLine(line), patch);
  return {
    ...line,
    lineType: nextDraft.lineType,
    materialCode: nextDraft.materialCode,
    productName: nextDraft.productName,
    unit: nextDraft.unit,
    quantity: nextDraft.quantity,
    systemName: nextDraft.systemName,
    category: nextDraft.category,
    materialGroup: nextDraft.materialGroup,
    spec: nextDraft.spec,
    description: nextDraft.description,
    lineNote: nextDraft.lineNote,
    kgPerUnit: nextDraft.kgPerUnit,
    purchaseStatus: nextDraft.purchaseStatus,
    budgetUnitPrice: nextDraft.budgetUnitPrice,
    proposalKgPerUnit: nextDraft.proposalKgPerUnit,
    proposalUnitPrice: nextDraft.proposalUnitPrice,
    proposalAmount: nextDraft.proposalAmount,
    proposalSupplierName: nextDraft.proposalSupplierName,
    proposalNote: nextDraft.proposalNote,
    proposalStatus: nextDraft.proposalStatus,
    purchaseKgPerUnit: nextDraft.purchaseKgPerUnit,
    purchaseUnitPrice: nextDraft.purchaseUnitPrice,
    purchaseAmount: nextDraft.purchaseAmount,
    purchaseSupplierName: nextDraft.purchaseSupplierName,
    purchaseNote: nextDraft.purchaseNote,
    selectedUnitPrice: nextDraft.selectedUnitPrice,
    selectedKgPerUnit: nextDraft.selectedKgPerUnit,
    selectedAmount: nextDraft.selectedAmount,
    selectedSupplierName: nextDraft.selectedSupplierName,
    selectionReason: nextDraft.selectionReason,
    expectedDeliveryDate: nextDraft.expectedDeliveryDate,
    actualReceiptDate: nextDraft.actualReceiptDate,
    requiredDate: nextDraft.requiredDate,
    lockProposalAmount: nextDraft.lockProposalAmount,
    lockPurchaseAmount: nextDraft.lockPurchaseAmount,
    lockSelectedAmount: nextDraft.lockSelectedAmount,
  };
}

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
    const isMaterial = normalizeLineType(line.lineType) === 'material';
    const beforeQuantity = diff?.beforeQuantity ?? (isNew ? null : line.quantity);
    const beforeBudgetUnitPrice = diff?.beforeBudgetUnitPrice ?? (isNew ? null : (line.budgetUnitPrice ?? 0));
    const initialQtyMatchesBefore =
      beforeQuantity == null || Math.abs((line.quantity ?? 0) - beforeQuantity) <= 1e-6;
    const initialPriceMatchesBefore =
      beforeBudgetUnitPrice == null
      || Math.abs((line.budgetUnitPrice ?? 0) - beforeBudgetUnitPrice) <= 1e-6;
    const serverDetailModified =
      (diff?.changeType ?? '').toLowerCase() === 'modified'
      && initialQtyMatchesBefore
      && initialPriceMatchesBefore;

    const state: EditablePlanLineState = {
      key: line.planLineId != null ? `pl-${line.planLineId}` : `new-${idx}`,
      planLineId: line.planLineId ?? null,
      lineType: line.lineType || 'material',
      systemName: line.systemName ?? '',
      category: line.category ?? '',
      materialGroup: line.materialGroup ?? '',
      materialCode: line.materialCode ?? '',
      productName: line.productName ?? '',
      spec: line.spec ?? '',
      description: line.description ?? '',
      unit: line.unit ?? '',
      quantity: String(line.quantity ?? 0),
      kgPerUnit: isMaterial ? numToDraft(line.kgPerUnit) : '',
      budgetUnitPrice: String(line.budgetUnitPrice ?? 0),
      proposalKgPerUnit: isMaterial ? numToDraft(line.proposalKgPerUnit) : '',
      proposalUnitPrice: currencyToDraft(line.proposalUnitPrice),
      proposalAmount: currencyToDraft(line.proposalAmount),
      proposalSupplierName: line.proposalSupplierName ?? '',
      proposalNote: line.proposalNote ?? '',
      proposalStatus: line.proposalStatus ?? '',
      purchaseKgPerUnit: isMaterial ? numToDraft(line.purchaseKgPerUnit) : '',
      purchaseUnitPrice: currencyToDraft(line.purchaseUnitPrice),
      purchaseAmount: currencyToDraft(line.purchaseAmount),
      purchaseSupplierName: line.purchaseSupplierName ?? '',
      purchaseNote: line.purchaseNote ?? '',
      selectedUnitPrice: currencyToDraft(line.selectedUnitPrice),
      selectedKgPerUnit: isMaterial ? numToDraft(line.selectedKgPerUnit) : '',
      selectedAmount: currencyToDraft(line.selectedAmount),
      selectedSupplierName: line.selectedSupplierName ?? '',
      selectionReason: line.selectionReason ?? '',
      lockProposalAmount: line.proposalAmount != null,
      lockPurchaseAmount: line.purchaseAmount != null,
      lockSelectedAmount: line.selectedAmount != null,
      purchaseStatus: '',
      actualReceiptDate: '',
      requiredDate: dateToDraft(line.requiredDate),
      expectedDeliveryDate: dateToDraft(line.expectedDeliveryDate),
      lineNote: line.lineNote ?? '',
      orderedQty: line.orderedQty ?? 0,
      receivedQty: line.receivedQty ?? 0,
      defectQty: line.defectQty ?? 0,
      factoryIssuedQty: line.factoryIssuedQty ?? 0,
      generalIssuedQty: line.generalIssuedQty ?? 0,
      beforeQuantity,
      beforeBudgetUnitPrice,
      beforeBudgetAmount:
        diff?.beforeBudgetAmount
        ?? (isNew
          ? null
          : (line.budgetAmount
            ?? computePlanLineBudgetAmount(line.quantity ?? 0, line.budgetUnitPrice ?? 0, line.kgPerUnit))),
      changeType: diff?.changeType ?? (isNew ? 'added' : 'unchanged'),
      removed: (diff?.changeType ?? '').toLowerCase() === 'removed',
      serverDetailModified,
    };
    state.initialSignature = isNew ? null : serializeLineDetails(state);
    return state;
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
  const detailChanged =
    Boolean(line.serverDetailModified)
    || (line.initialSignature != null && serializeLineDetails(line) !== line.initialSignature);
  return qtyChanged || priceChanged || detailChanged ? 'modified' : 'unchanged';
}

function getLineMinQty(line: {
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
  generalIssuedQty?: number;
}): number {
  return Math.max(
    0,
    (line.orderedQty ?? 0) + (line.factoryIssuedQty ?? 0) + (line.generalIssuedQty ?? 0),
    (line.receivedQty ?? 0) + (line.defectQty ?? 0),
  );
}

function hasLineExecution(line: {
  orderedQty: number;
  receivedQty: number;
  defectQty: number;
  factoryIssuedQty: number;
  generalIssuedQty?: number;
}): boolean {
  return (
    (line.orderedQty ?? 0)
    + (line.receivedQty ?? 0)
    + (line.defectQty ?? 0)
    + (line.factoryIssuedQty ?? 0)
    + (line.generalIssuedQty ?? 0)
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
  const { data: suppliersPage } = useSuppliers({ all: true }, { enabled: isOpen });
  const materials = materialsPage?.items ?? [];
  const serviceItems = serviceItemsPage?.items ?? [];
  const suppliers = useMemo(() => suppliersPage?.items ?? [], [suppliersPage?.items]);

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
      .map(l => {
        const isMaterial = normalizeLineType(l.lineType) === 'material';
        const draft = toDraftLine(l);
        return {
          planLineId: l.planLineId ?? null,
          lineType: l.lineType || 'material',
          systemName: l.systemName.trim() || null,
          category: l.category.trim() || null,
          materialGroup: l.materialGroup.trim() || null,
          materialCode: l.materialCode.trim() || null,
          productName: l.productName.trim(),
          spec: l.spec.trim() || null,
          description: l.description.trim() || null,
          unit: l.unit.trim() || 'Cái',
          quantity: Number(String(l.quantity).replace(',', '.')) || 0,
          kgPerUnit: isMaterial ? parseOptionalPositiveNum(l.kgPerUnit) : null,
          budgetUnitPrice: parseCurrencyInput(l.budgetUnitPrice),
          proposalKgPerUnit: isMaterial ? parseOptionalPositiveNum(l.proposalKgPerUnit) : null,
          proposalUnitPrice: parseOptionalCurrency(l.proposalUnitPrice),
          proposalAmount: resolveDraftStageAmount(draft, 'proposal', 'excel'),
          proposalSupplierName: l.proposalSupplierName.trim() || null,
          proposalNote: l.proposalNote.trim() || null,
          proposalStatus: l.proposalStatus.trim() || null,
          purchaseKgPerUnit: isMaterial ? parseOptionalPositiveNum(l.purchaseKgPerUnit) : null,
          purchaseUnitPrice: parseOptionalCurrency(l.purchaseUnitPrice),
          purchaseAmount: resolveDraftStageAmount(draft, 'purchase', 'excel'),
          purchaseSupplierName: l.purchaseSupplierName.trim() || null,
          purchaseNote: l.purchaseNote.trim() || null,
          selectedUnitPrice: parseOptionalCurrency(l.selectedUnitPrice),
          selectedKgPerUnit: isMaterial ? parseOptionalPositiveNum(l.selectedKgPerUnit) : null,
          selectedAmount: resolveDraftStageAmount(draft, 'selected', 'excel'),
          selectedSupplierName: l.selectedSupplierName.trim() || null,
          selectionReason: l.selectionReason.trim() || null,
          requiredDate: l.requiredDate.trim() || null,
          expectedDeliveryDate: l.expectedDeliveryDate.trim() || null,
          lineNote: l.lineNote.trim() || null,
        };
      });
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
    const trimmedReason = rejectReason.trim() || undefined;
    setRejectOpen(false);
    setRejectReason('');
    try {
      const updated = await rejectMutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
        reason: trimmedReason,
      });
      showToast('success', `Đã từ chối điều chỉnh v${updated.revisionNumber}.`);
      onRevisionUpdated?.(updated);
    } catch (err) {
      showApiErrorToast(err, `Không từ chối được điều chỉnh ${kindLabel}.`);
    }
  };

  const handleDelete = async () => {
    const revNum = revision.revisionNumber;
    onRevisionDeleted?.();
    onClose();
    try {
      await deleteMutation.mutateAsync({
        code: planCode,
        revisionId: revision.id,
      });
      showToast('success', `Đã xóa bản nháp v${revNum}.`);
    } catch (err) {
      showApiErrorToast(err, `Không xóa được bản nháp điều chỉnh ${kindLabel}.`);
    }
  };

  const updateLine = (key: string, patch: Partial<EditablePlanLineState>) => {
    setLineStates(prev =>
      prev.map(l => {
        if (l.key !== key) return l;
        const draftKeys: Partial<DraftLine> = {};
        let hasDraftPatch = false;
        if (patch.quantity !== undefined) {
          draftKeys.quantity = patch.quantity;
          hasDraftPatch = true;
        }
        if (patch.budgetUnitPrice !== undefined) {
          draftKeys.budgetUnitPrice = patch.budgetUnitPrice;
          hasDraftPatch = true;
        }
        if (patch.lineType !== undefined) {
          draftKeys.lineType = normalizeLineType(patch.lineType);
          hasDraftPatch = true;
        }
        const merged = { ...l, ...patch };
        return hasDraftPatch ? applyDraftPatchToEditableLine(merged, draftKeys) : merged;
      }),
    );
  };

  const updateLineFromDraftPatch = (key: string, patch: Partial<DraftLine>) => {
    setLineStates(prev =>
      prev.map(l => (l.key === key ? applyDraftPatchToEditableLine(l, patch) : l)),
    );
  };

  const handleSelectItem = (key: string, item: UnifiedPurchaseItem) => {
    setLineStates(prev =>
      prev.map(l => {
        if (l.key !== key) return l;
        const isDifferent = item.code !== l.materialCode;
        const currentPrice = parseCurrencyInput(l.budgetUnitPrice);
        return {
          ...l,
          materialCode: item.code,
          productName: item.name,
          unit: item.unit || l.unit || 'Cái',
          lineType: item.lineType,
          category: isDifferent ? (item.category ?? '') : (l.category || item.category || ''),
          materialGroup: isDifferent
            ? (item.materialGroup ?? '')
            : (l.materialGroup || item.materialGroup || ''),
          spec: isDifferent ? (item.spec ?? '') : (l.spec || item.spec || ''),
          description: isDifferent
            ? (item.description ?? '')
            : (l.description || item.description || ''),
          budgetUnitPrice:
            currentPrice === 0 && item.referencePrice != null
              ? String(item.referencePrice)
              : l.budgetUnitPrice,
        };
      }),
    );
  };

  const handleClearItem = (key: string) => {
    setLineStates(prev =>
      prev.map(l =>
        l.key === key
          ? {
              ...l,
              materialCode: '',
              productName: '',
              unit: '',
              lineType: 'material',
              category: '',
              materialGroup: '',
              spec: '',
              description: '',
            }
          : l,
      ),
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
        materialGroup: '',
        materialCode: '',
        productName: '',
        spec: '',
        description: '',
        unit: '',
        quantity: '1',
        kgPerUnit: '',
        budgetUnitPrice: '0',
        proposalKgPerUnit: '',
        proposalUnitPrice: '',
        proposalAmount: '',
        proposalSupplierName: '',
        proposalNote: '',
        proposalStatus: '',
        purchaseKgPerUnit: '',
        purchaseUnitPrice: '',
        purchaseAmount: '',
        purchaseSupplierName: '',
        purchaseNote: '',
        selectedUnitPrice: '',
        selectedKgPerUnit: '',
        selectedAmount: '',
        selectedSupplierName: '',
        selectionReason: '',
        lockProposalAmount: false,
        lockPurchaseAmount: false,
        lockSelectedAmount: false,
        purchaseStatus: '',
        actualReceiptDate: '',
        requiredDate: '',
        expectedDeliveryDate: '',
        lineNote: '',
        orderedQty: 0,
        receivedQty: 0,
        defectQty: 0,
        factoryIssuedQty: 0,
        generalIssuedQty: 0,
        beforeQuantity: null,
        beforeBudgetUnitPrice: null,
        beforeBudgetAmount: null,
        changeType: 'added',
        removed: false,
        initialSignature: null,
        serverDetailModified: false,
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
          <table className="pur-erp__table pur-rev-edit__table w-full min-w-[820px]">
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
                        <PurchasePlanLineDetailRow
                          key={`${rowKey}-detail`}
                          colSpan={9}
                          line={toDraftLineFromSnapshot(matchedLine, diff, rowKey)}
                          suppliers={suppliers}
                          linesLocked
                          risks={EMPTY_RISKS}
                          onUpdateLine={() => {}}
                        />,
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
                              onClear={() => handleClearItem(line.key)}
                            />
                            {executed ? (
                              <div className="flex flex-wrap gap-1">
                                {line.orderedQty > 0 ? (
                                  <span className="pur-erp__pill pur-erp__pill--info whitespace-nowrap text-[11px]">
                                    {`Đã đặt: ${formatQty(line.orderedQty)}`}
                                  </span>
                                ) : null}
                                {line.factoryIssuedQty > 0 ? (
                                  <span className="pur-erp__pill pur-erp__pill--warn whitespace-nowrap text-[11px]">
                                    {`Cấp VT phụ: ${formatQty(line.factoryIssuedQty)}`}
                                  </span>
                                ) : null}
                                {line.generalIssuedQty > 0 ? (
                                  <span className="pur-erp__pill pur-erp__pill--ok whitespace-nowrap text-[11px]">
                                    {`Cấp Kho tồn: ${formatQty(line.generalIssuedQty)}`}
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
                      <td className="whitespace-nowrap text-xs text-slate-600">
                        {canEditUnit ? (
                          <input
                            type="text"
                            className="form-input form-input-sm w-20 text-center text-xs"
                            aria-label={`ĐVT ${line.productName || line.key}`}
                            value={line.unit}
                            placeholder={line.lineType === 'material' ? 'Kg' : 'Gói'}
                            onChange={e => updateLine(line.key, { unit: e.target.value })}
                          />
                        ) : (
                          line.unit || '—'
                        )}
                      </td>
                      <td className="pur-erp__td-num min-w-[8.75rem] align-middle whitespace-nowrap tabular-nums">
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
                              className="min-w-[8.25rem]"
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
                                    ? 'Không thể xóa dòng đã đặt hàng, nhập kho, cấp Kho tồn hoặc cấp Kho VT phụ'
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
                      <PurchasePlanLineDetailRow
                        key={`${line.key}-detail`}
                        colSpan={9}
                        line={toDraftLine(line)}
                        suppliers={suppliers}
                        linesLocked={!canEdit || line.removed}
                        risks={EMPTY_RISKS}
                        onUpdateLine={(_k, patch) => updateLineFromDraftPatch(line.key, patch)}
                      />,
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
