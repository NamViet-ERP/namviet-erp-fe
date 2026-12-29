import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightLeft, FileCheck2, FileText, Pencil, Trash2 } from 'lucide-react';
import type { Import } from '../../../types';
import AdminUnapproveAction from '../../../components/shared/AdminUnapproveAction';
import Button from '../../../components/ui/Button';
import StatusBadge from '../../../components/ui/StatusBadge';
import { showToast } from '../../../components/ui/Toast';
import VoucherDetailModal from '../../../components/warehouse/VoucherDetailModal';
import { useUpdateImportInvoice } from '../../../hooks/useImports';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { usePermission } from '../../../hooks/usePermission';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { formatDateCell, formatDateTimeVi } from '../../../lib/hrm/formatters';
import { printVoucherWithFeedback } from '../../../lib/wms/printVoucher';
import { buildImportPrintPayload } from '../../../lib/wms/voucherPrintBuilders';
import { importsService } from '../../../services/importsService';
import { queryKeys } from '../../../services/queryKeys';
import {
  buildImportDetailFields,
  importDetailStatusHint,
  isIssueFromGeneralWarehouse,
  missingReceiptEvidence,
} from './importUtils';
import {
  applyReceiveLinePatch,
  buildReceiveLineDrafts,
  hasPoReference,
  missingReasonLineIds,
  savedSettlementTotals,
  settlementTotals,
  toApproveSettlementPayload,
  validateReceiveSettlement,
  type ImportApproveSettlementPayload,
  type ReceiveLineDraft,
} from './importReceiveSettlement';
import ImportDetailSettlementTable from './ImportDetailSettlementTable';
import ImportDetailEvidenceBlock from './ImportDetailEvidenceBlock';
import PoCommentsPanel from '../../../components/purchasing/PoCommentsPanel';

function parseDnttCodes(raw: string): string[] {
  return raw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

function toggleDnttCode(current: string, code: string): string {
  const trimmed = code.trim();
  if (!trimmed) return current;
  const list = parseDnttCodes(current);
  const existingIdx = list.findIndex(item => item.toLowerCase() === trimmed.toLowerCase());
  if (existingIdx >= 0) {
    list.splice(existingIdx, 1);
  } else {
    list.push(trimmed);
  }
  return list.join(', ');
}

interface ImportDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  selected: Import | null;
  projectName: (code?: string) => string;
  onEdit?: (imp: Import) => void;
  onDeleteDraft?: (imp: Import) => void;
  onConvertToDirect?: (imp: Import) => void;
  onApprove?: (imp: Import, payload: ImportApproveSettlementPayload) => void;
  onUnapprove?: (imp: Import) => Promise<void> | void;
  onDownloadAttachment?: (imp: Import, attachmentId: string, fileName: string) => Promise<void>;
  canUpdateEvidence?: boolean;
  isEvidencePending?: boolean;
  onUploadAttachment?: (
    imp: Import,
    file: File,
    kind: 'document' | 'photo' | 'defect_photo',
  ) => Promise<void>;
  onDeleteAttachment?: (imp: Import, attachmentId: string) => Promise<void>;
  onSaveEvaluation?: (imp: Import, evaluation: string) => Promise<void>;
  onInvoiceUpdated?: (updated: Import) => void;
  showPrices?: boolean;
  isApproving?: boolean;
  isUnapproving?: boolean;
  canBypassEvidence?: boolean;
}

export default function ImportDetailModal({
  isOpen,
  onClose,
  selected,
  projectName,
  onEdit,
  onDeleteDraft,
  onConvertToDirect,
  onApprove,
  onUnapprove,
  onDownloadAttachment,
  canUpdateEvidence = false,
  isEvidencePending = false,
  onUploadAttachment,
  onDeleteAttachment,
  onSaveEvaluation,
  onInvoiceUpdated,
  showPrices = true,
  isApproving = false,
  isUnapproving = false,
  canBypassEvidence: canBypassEvidenceProp,
}: ImportDetailModalProps) {
  const [evaluationDraft, setEvaluationDraft] = useState('');
  const [shortageReport, setShortageReport] = useState('');
  const [defectReason, setDefectReason] = useState('');
  const [lineDrafts, setLineDrafts] = useState<ReceiveLineDraft[]>([]);
  const [showEvidenceErrors, setShowEvidenceErrors] = useState(false);
  const [settlementError, setSettlementError] = useState<string | null>(null);
  const [reasonErrorLineIds, setReasonErrorLineIds] = useState<number[]>([]);
  const [invoiceNumberDraft, setInvoiceNumberDraft] = useState('');
  const [invoiceDateDraft, setInvoiceDateDraft] = useState('');
  const [dnttNumberDraft, setDnttNumberDraft] = useState('');
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [savedInvoiceState, setSavedInvoiceState] = useState<{
    id: string;
    invoiceNumber?: string | null;
    invoiceDate?: string | null;
    dnttNumber?: string | null;
    isInvoiced?: boolean;
    invoicedBy?: string | null;
    invoicedAt?: string | null;
  } | null>(null);
  const updateInvoiceMutation = useUpdateImportInvoice();
  const reasonInputRefs = useRef<Map<number, HTMLInputElement | null>>(new Map());
  const tableScrollRef = useRef<HTMLDivElement>(null);

  const selectedId = selected?.id ?? null;
  const detailQuery = useQuery({
    queryKey: queryKeys.imports.detail(selectedId ?? ''),
    queryFn: async () => {
      if (!selectedId || typeof importsService?.getById !== 'function') return null;
      return (await importsService.getById(selectedId)) ?? null;
    },
    enabled: Boolean(
      isOpen
      && selectedId
      && selected?.status === 'approved'
      && selected?.referenceCode?.trim()
      && selected?.suggestedDnttNumbers === undefined
      && typeof importsService?.getById === 'function',
    ),
    staleTime: 30_000,
  });

  const effectiveSelected = useMemo(() => {
    if (!selected) return null;
    if (!detailQuery.data || detailQuery.data.id !== selected.id) return selected;
    return {
      ...detailQuery.data,
      ...selected,
      invoiceDate: selected.invoiceDate ?? detailQuery.data.invoiceDate,
      dnttNumber: selected.dnttNumber ?? detailQuery.data.dnttNumber,
      suggestedDnttNumbers:
        selected.suggestedDnttNumbers ?? detailQuery.data.suggestedDnttNumbers,
    };
  }, [selected, detailQuery.data]);
  const effectiveSelectedRef = useRef(effectiveSelected);
  useEffect(() => {
    effectiveSelectedRef.current = effectiveSelected;
  });

  const selectedInvoiceNumber = effectiveSelected?.invoiceNumber ?? '';
  const selectedInvoiceDate = effectiveSelected?.invoiceDate ?? '';
  const selectedDnttNumber = effectiveSelected?.dnttNumber ?? '';
  const selectedIsInvoiced = Boolean(effectiveSelected?.isInvoiced);
  useEffect(() => {
    const current = effectiveSelectedRef.current;
    if (!isOpen || !current) {
      setShowEvidenceErrors(false);
      setSettlementError(null);
      setInvoiceError(null);
      setSavedInvoiceState(null);
      return;
    }
    setEvaluationDraft(current.receiptEvaluation ?? '');
    setShortageReport(current.shortageReport ?? '');
    setDefectReason('');
    setLineDrafts(buildReceiveLineDrafts(current.items));
    setShowEvidenceErrors(false);
    setSettlementError(null);
    setReasonErrorLineIds([]);
    setInvoiceNumberDraft(current.invoiceNumber ?? '');
    setInvoiceDateDraft((current.invoiceDate ?? '').slice(0, 10));
    setDnttNumberDraft(current.dnttNumber ?? '');
    setInvoiceError(null);
    setSavedInvoiceState(null);
  }, [
    isOpen,
    selectedId,
    selectedInvoiceNumber,
    selectedInvoiceDate,
    selectedDnttNumber,
    selectedIsInvoiced,
  ]);

  const canReceiveHere = Boolean(onApprove) && effectiveSelected?.status === 'pending';
  const settlementEditable = canReceiveHere;
  const totals = useMemo(
    () => (settlementEditable
      ? settlementTotals(lineDrafts)
      : savedSettlementTotals(effectiveSelected?.items ?? [])),
    [settlementEditable, lineDrafts, effectiveSelected?.items],
  );
  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canBypassEvidence =
    canBypassEvidenceProp ??
    (isAdmin
      || has('wms.imports.approve_without_evidence')
      || (Boolean(effectiveSelected?.isDirectProcurement) && has('wms.exports.approve_without_evidence')));

  if (!effectiveSelected) return null;

  const currentSelected = effectiveSelected;
  const isDirect = Boolean(currentSelected.isDirectProcurement);
  const displayPrices = showPrices && !isIssueFromGeneralWarehouse(currentSelected);
  const effectiveInvoiceState =
    savedInvoiceState?.id === currentSelected.id
      ? savedInvoiceState
      : {
          invoiceNumber: currentSelected.invoiceNumber,
          invoiceDate: currentSelected.invoiceDate,
          dnttNumber: currentSelected.dnttNumber,
          isInvoiced: Boolean(currentSelected.isInvoiced),
          invoicedBy: currentSelected.invoicedBy,
          invoicedAt: currentSelected.invoicedAt,
        };
  const suggestedDnttNumbers = currentSelected.suggestedDnttNumbers ?? [];
  const selectedDnttSet = new Set(parseDnttCodes(dnttNumberDraft).map(c => c.toLowerCase()));
  const canEditInvoiceNumber = isAdmin || has('wms.imports.invoice');
  const canConfirmInvoice = isAdmin || has('wms.imports.invoice_confirm');
  const canManageInvoice = canEditInvoiceNumber || canConfirmInvoice;
  const canEditInvoiceInput =
    canEditInvoiceNumber && (!effectiveInvoiceState.isInvoiced || canConfirmInvoice);
  const showInvoicePanel = currentSelected.status === 'approved' && (!isDirect || canManageInvoice);
  const hasInvoiceActions =
    canConfirmInvoice || (canEditInvoiceNumber && !effectiveInvoiceState.isInvoiced);

  const handleSaveInvoice = async (isInvoicedTarget: boolean) => {
    const effectiveNumber = canEditInvoiceInput
      ? invoiceNumberDraft.trim()
      : (effectiveInvoiceState.invoiceNumber ?? '').trim();
    const effectiveInvoiceDate = canEditInvoiceInput
      ? (invoiceDateDraft.trim() || null)
      : (effectiveInvoiceState.invoiceDate ?? null);
    const effectiveDnttNumber = canEditInvoiceInput
      ? (dnttNumberDraft.trim() || null)
      : (effectiveInvoiceState.dnttNumber ?? null);
    if (isInvoicedTarget && !effectiveNumber) {
      setInvoiceError(
        canEditInvoiceInput
          ? 'Vui lòng nhập số hóa đơn trước khi xác nhận đã xuất hóa đơn.'
          : 'Phiếu chưa có số hóa đơn. Cần nhập số hóa đơn trước khi xác nhận.',
      );
      return;
    }
    setInvoiceError(null);
    const wasInvoiced = effectiveInvoiceState.isInvoiced;
    try {
      const updated = await updateInvoiceMutation.mutateAsync({
        id: currentSelected.id,
        invoiceNumber: effectiveNumber || null,
        invoiceDate: effectiveInvoiceDate,
        dnttNumber: effectiveDnttNumber,
        isInvoiced: isInvoicedTarget,
      });
      setSavedInvoiceState({
        id: updated.id,
        invoiceNumber: updated.invoiceNumber,
        invoiceDate: updated.invoiceDate,
        dnttNumber: updated.dnttNumber,
        isInvoiced: Boolean(updated.isInvoiced),
        invoicedBy: updated.invoicedBy,
        invoicedAt: updated.invoicedAt,
      });
      setInvoiceNumberDraft(updated.invoiceNumber ?? '');
      setInvoiceDateDraft((updated.invoiceDate ?? '').slice(0, 10));
      setDnttNumberDraft(updated.dnttNumber ?? '');
      onInvoiceUpdated?.(updated);
      showToast(
        'success',
        isInvoicedTarget
          ? `Đã xác nhận xuất hóa đơn ${updated.invoiceNumber ?? effectiveNumber} cho ${currentSelected.voucherCode}.`
          : wasInvoiced
            ? `Đã đánh dấu chưa xuất hóa đơn cho ${currentSelected.voucherCode}.`
            : updated.invoiceNumber
              ? `Đã lưu số hóa đơn ${updated.invoiceNumber} cho ${currentSelected.voucherCode}.`
              : `Đã cập nhật thông tin hóa đơn cho ${currentSelected.voucherCode}.`,
      );
    } catch (err) {
      showApiErrorToast(err, 'Không thể cập nhật thông tin hóa đơn GTGT');
    }
  };
  const canEditDraft = Boolean(onEdit) && currentSelected.status === 'draft';
  const canDeleteDraft = Boolean(onDeleteDraft) && currentSelected.status === 'draft';
  const canCancelPending = Boolean(onDeleteDraft) && (isAdmin || has('wms.imports.cancel_pending')) && currentSelected.status === 'pending';
  const showDeleteAction = canDeleteDraft || canCancelPending;
  const canConvertToDirect =
    Boolean(onConvertToDirect)
    && !isDirect
    && (currentSelected.status === 'draft' || currentSelected.status === 'pending');
  const evidenceEditable = canUpdateEvidence && currentSelected.status === 'pending';
  const attachments = currentSelected.attachments ?? [];
  const hasPhoto = attachments.some(a => a.kind === 'photo');
  const hasDocument = attachments.some(a => a.kind === 'document');
  const hasDefectPhoto = attachments.some(a => a.kind === 'defect_photo');
  const evidenceErrors = showEvidenceErrors && !canBypassEvidence
    ? {
        evaluation: !evaluationDraft.trim() ? 'Vui lòng nhập đánh giá nhận hàng' : undefined,
        photo: !hasPhoto ? 'Vui lòng chọn ít nhất 1 ảnh nhận hàng' : undefined,
        document: !hasDocument ? 'Vui lòng chọn ít nhất 1 file chứng từ' : undefined,
      }
    : undefined;

  const showSettlement = canReceiveHere || currentSelected.status === 'approved';

  const handleApproveClick = () => {
    if (missingReceiptEvidence({ canBypassEvidence, evaluation: evaluationDraft, hasPhoto, hasDocument })) {
      setShowEvidenceErrors(true);
      return;
    }
    const err = validateReceiveSettlement(lineDrafts, shortageReport, hasDefectPhoto, hasPoReference(currentSelected));
    if (err) {
      setSettlementError(err);
      const missing = missingReasonLineIds(lineDrafts);
      setReasonErrorLineIds(missing);
      requestAnimationFrame(() => {
        if (missing.length > 0) {
          const el = reasonInputRefs.current.get(missing[0]);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el?.focus();
        } else {
          tableScrollRef.current
            ?.closest('.md-dialog__body')
            ?.querySelector('[data-settlement-error]')
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
      return;
    }
    setSettlementError(null);
    setReasonErrorLineIds([]);
    onApprove?.(currentSelected, toApproveSettlementPayload(lineDrafts, evaluationDraft, shortageReport, defectReason));
  };

  const persistEvaluation = () => {
    if (!onSaveEvaluation) return;
    if (evaluationDraft.trim() === (currentSelected.receiptEvaluation ?? '').trim()) return;
    void onSaveEvaluation(currentSelected, evaluationDraft);
  };

  const patchLine = (lineId: number, patch: Partial<ReceiveLineDraft>) => {
    setLineDrafts(prev => applyReceiveLinePatch(prev, lineId, patch));
    setSettlementError(null);
    if (patch.lineReason !== undefined) {
      setReasonErrorLineIds(prev => prev.filter(id => id !== lineId));
    }
  };

  const statusHint = importDetailStatusHint(currentSelected.status, isDirect, evidenceEditable);
  const refCode = currentSelected.referenceCode?.trim() ?? '';
  const isLinkedPoCode = /^PO[-_]\S+/i.test(refCode);

  const handlePrint = () => {
    const projectLabel = currentSelected.project ? projectName(currentSelected.project) : '-';
    printVoucherWithFeedback(buildImportPrintPayload(currentSelected, projectLabel, { showPrices: displayPrices }));
  };

  const unapproveMessage = effectiveInvoiceState.isInvoiced ? (
    <div className="space-y-2.5 text-sm">
      <p>
        Xác nhận hủy duyệt <strong>{currentSelected.voucherCode}</strong>? Tồn kho sẽ được hoàn tác (giảm lại số lượng đã nhập) và cập nhật lại số lượng đã nhận trên PO/KHMH.
      </p>
      <div
        role="alert"
        className="rounded-lg border border-[var(--md-warning)] bg-[var(--md-warning-container)] p-3 text-xs text-[var(--md-on-warning-container)] space-y-1.5"
      >
        <div className="font-semibold">
          Cảnh báo: Phiếu nhập này đã xác nhận xuất hóa đơn GTGT
        </div>
        <ul className="list-disc pl-4 space-y-0.5">
          <li>
            Số hóa đơn: <strong>{effectiveInvoiceState.invoiceNumber?.trim() || '—'}</strong>
          </li>
          <li>
            Ngày hóa đơn:{' '}
            <strong>
              {effectiveInvoiceState.invoiceDate
                ? (formatDateCell(effectiveInvoiceState.invoiceDate) ?? effectiveInvoiceState.invoiceDate)
                : '—'}
            </strong>
          </li>
          <li>
            Số ĐNTT: <strong>{effectiveInvoiceState.dnttNumber?.trim() || '—'}</strong>
          </li>
          <li>
            Người xác nhận: <strong>{effectiveInvoiceState.invoicedBy?.trim() || 'Kế toán'}</strong>
          </li>
        </ul>
        <p className="m-0 pt-1">
          Khi hủy duyệt, trạng thái hóa đơn sẽ tự động đặt lại thành <strong>Chưa xuất hóa đơn</strong> (giữ nội dung nháp) và gửi thông báo cho Kế toán đối chiếu lại.
        </p>
      </div>
    </div>
  ) : (
    `Xác nhận hủy duyệt ${currentSelected.voucherCode}? Tồn kho sẽ được hoàn tác (giảm lại số lượng đã nhập) và cập nhật lại số lượng đã nhận trên PO/KHMH.`
  );

  return (
    <VoucherDetailModal
      isOpen={isOpen}
      onClose={onClose}
      voucherCode={currentSelected.voucherCode}
      status={currentSelected.status}
      voucherKind={isDirect ? 'export' : 'import'}
      size={showSettlement ? 'wide' : 'full'}
      className={showSettlement ? 'wms-voucher-detail--receive' : 'wms-voucher-detail--lines'}
      statusHint={statusHint}
      approvedBy={currentSelected.approvedBy}
      approvedAt={currentSelected.approvedAt}
      fields={buildImportDetailFields(currentSelected, projectName, { showPrices: displayPrices })}
      itemsTitle={`Danh sách vật tư (${currentSelected.items.length})`}
      footer={
        <div className="flex w-full items-center justify-between gap-3 flex-wrap">
          <Button type="button" variant="outlined" size="sm" leftIcon={FileText} onClick={handlePrint}>
            In phiếu
          </Button>
          <div className="flex items-center gap-2 flex-wrap">
            {showDeleteAction && (
              <Button type="button" variant="danger" size="sm" leftIcon={Trash2} onClick={() => onDeleteDraft?.(currentSelected)}>
                {currentSelected.status === 'pending' ? 'Hủy phiếu dự kiến' : 'Xóa nháp'}
              </Button>
            )}
            {canConvertToDirect && (
              <Button type="button" variant="outlined" size="sm" leftIcon={ArrowRightLeft} onClick={() => onConvertToDirect?.(currentSelected)}>
                Chuyển sang xuất thẳng
              </Button>
            )}
            {canEditDraft && (
              <Button type="button" variant="filled" leftIcon={Pencil} onClick={() => onEdit?.(currentSelected)}>
                Sửa phiếu
              </Button>
            )}
            {canReceiveHere && (
              <Button type="button" variant="filled" disabled={isApproving || isEvidencePending} onClick={handleApproveClick}>
                Duyệt thực tế
              </Button>
            )}
            {onUnapprove ? (
              <AdminUnapproveAction
                visible={currentSelected.status === 'approved'}
                allowed={has('wms.imports.unapprove') || (isDirect && has('wms.exports.unapprove'))}
                label="Hủy duyệt thực tế"
                title={`Hủy duyệt ${currentSelected.voucherCode}?`}
                message={unapproveMessage}
                disabled={isApproving || isEvidencePending}
                isLoading={isUnapproving}
                onConfirm={() => onUnapprove(currentSelected)}
              />
            ) : null}
          </div>
        </div>
      }
    >
      <ImportDetailSettlementTable
        items={currentSelected.items}
        totalValue={currentSelected.totalValue}
        lineDrafts={lineDrafts}
        totals={totals}
        showSettlement={showSettlement}
        settlementEditable={settlementEditable}
        displayPrices={displayPrices}
        reasonErrorLineIds={reasonErrorLineIds}
        reasonInputRefs={reasonInputRefs}
        tableScrollRef={tableScrollRef}
        onPatchLine={patchLine}
      />
      <ImportDetailEvidenceBlock
        selected={currentSelected}
        totals={totals}
        settlementEditable={settlementEditable}
        evidenceEditable={evidenceEditable}
        isEvidencePending={isEvidencePending}
        evaluationDraft={evaluationDraft}
        onEvaluationChange={value => {
          setEvaluationDraft(value);
          if (showEvidenceErrors) setShowEvidenceErrors(false);
        }}
        onEvaluationBlur={persistEvaluation}
        evidenceErrors={evidenceErrors}
        evidenceOptional={canBypassEvidence}
        defectReason={defectReason}
        onDefectReasonChange={setDefectReason}
        shortageReport={shortageReport}
        onShortageReportChange={value => {
          setShortageReport(value);
          setSettlementError(null);
        }}
        settlementError={settlementError}
        onUploadAttachment={onUploadAttachment}
        onDeleteAttachment={onDeleteAttachment}
        onDownloadAttachment={onDownloadAttachment}
      />
      {showInvoicePanel ? (
        <section
          className="mt-4 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-4 space-y-3"
          aria-label="Thông tin hóa đơn GTGT"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 size={16} className="text-[var(--md-primary)] shrink-0" aria-hidden />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-on-surface)] m-0">
                Thông tin hóa đơn GTGT
              </h3>
            </div>
            <StatusBadge
              tone={effectiveInvoiceState.isInvoiced ? 'success' : 'warning'}
              label={effectiveInvoiceState.isInvoiced ? 'Đã xuất hóa đơn' : 'Chưa xuất hóa đơn'}
            />
          </div>

          {effectiveInvoiceState.isInvoiced && (effectiveInvoiceState.invoicedBy || effectiveInvoiceState.invoicedAt) ? (
            <p className="text-xs text-[var(--md-on-surface-variant)] m-0">
              Xác nhận bởi{' '}
              <strong className="text-[var(--md-on-surface)]">
                {effectiveInvoiceState.invoicedBy || 'Kế toán'}
              </strong>
              {effectiveInvoiceState.invoicedAt
                ? ` lúc ${formatDateTimeVi(effectiveInvoiceState.invoicedAt) ?? effectiveInvoiceState.invoicedAt}`
                : ''}
              .
            </p>
          ) : null}

          {canEditInvoiceInput ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="import-invoice-number"
                    className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
                  >
                    Số hóa đơn GTGT
                  </label>
                  <input
                    id="import-invoice-number"
                    type="text"
                    className="form-input w-full text-sm"
                    aria-label="Số hóa đơn GTGT"
                    placeholder="Nhập số hóa đơn GTGT (VD: HD-0001234)..."
                    maxLength={100}
                    value={invoiceNumberDraft}
                    disabled={updateInvoiceMutation.isPending}
                    onChange={e => {
                      setInvoiceNumberDraft(e.target.value);
                      if (invoiceError) setInvoiceError(null);
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="import-invoice-date"
                    className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
                  >
                    Ngày hóa đơn
                  </label>
                  <input
                    id="import-invoice-date"
                    type="date"
                    className="form-input w-full text-sm"
                    aria-label="Ngày hóa đơn"
                    value={invoiceDateDraft}
                    disabled={updateInvoiceMutation.isPending}
                    onChange={e => {
                      setInvoiceDateDraft(e.target.value);
                      if (invoiceError) setInvoiceError(null);
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="import-dntt-number"
                    className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
                  >
                    Số ĐNTT
                  </label>
                  <input
                    id="import-dntt-number"
                    type="text"
                    className="form-input w-full text-sm"
                    aria-label="Số ĐNTT"
                    placeholder="VD: DNTT-2026-001, DNTT-2026-002..."
                    maxLength={200}
                    value={dnttNumberDraft}
                    disabled={updateInvoiceMutation.isPending}
                    onChange={e => {
                      setDnttNumberDraft(e.target.value);
                      if (invoiceError) setInvoiceError(null);
                    }}
                  />
                </div>
              </div>

              {suggestedDnttNumbers.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5" aria-label="Gợi ý số ĐNTT từ PO">
                  <span className="text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">
                    ĐNTT gợi ý:
                  </span>
                  {suggestedDnttNumbers.map(code => {
                    const active = selectedDnttSet.has(code.toLowerCase());
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        disabled={updateInvoiceMutation.isPending}
                        onClick={() => setDnttNumberDraft(prev => toggleDnttCode(prev, code))}
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
                          active
                            ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] border-[var(--md-primary)]'
                            : 'bg-[var(--md-surface)] text-[var(--md-on-surface)] border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container-high)]'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {hasInvoiceActions ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {!effectiveInvoiceState.isInvoiced ? (
                    <>
                      {canEditInvoiceNumber ? (
                        <Button
                          type="button"
                          variant={canConfirmInvoice ? 'outlined' : 'filled'}
                          size="sm"
                          className="whitespace-nowrap"
                          disabled={updateInvoiceMutation.isPending}
                          onClick={() => { void handleSaveInvoice(false); }}
                        >
                          Lưu số hóa đơn
                        </Button>
                      ) : null}
                      {canConfirmInvoice ? (
                        <Button
                          type="button"
                          variant="filled"
                          size="sm"
                          className="whitespace-nowrap"
                          disabled={updateInvoiceMutation.isPending}
                          onClick={() => { void handleSaveInvoice(true); }}
                        >
                          Xác nhận đã xuất hóa đơn
                        </Button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="filled"
                        size="sm"
                        className="whitespace-nowrap"
                        disabled={updateInvoiceMutation.isPending}
                        onClick={() => { void handleSaveInvoice(true); }}
                      >
                        Lưu số hóa đơn
                      </Button>
                      {canConfirmInvoice ? (
                        <Button
                          type="button"
                          variant="outlined"
                          size="sm"
                          className="whitespace-nowrap"
                          disabled={updateInvoiceMutation.isPending}
                          onClick={() => { void handleSaveInvoice(false); }}
                        >
                          Đánh dấu chưa xuất HĐ
                        </Button>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--md-on-surface-variant)]">
                  <span>
                    Số hóa đơn:{' '}
                    <strong className="font-mono text-[var(--md-on-surface)]">
                      {effectiveInvoiceState.invoiceNumber?.trim() || 'Chưa cập nhật'}
                    </strong>
                  </span>
                  <span>
                    Ngày hóa đơn:{' '}
                    <strong className="tabular-nums text-[var(--md-on-surface)]">
                      {effectiveInvoiceState.invoiceDate
                        ? (formatDateCell(effectiveInvoiceState.invoiceDate) ?? effectiveInvoiceState.invoiceDate)
                        : 'Chưa cập nhật'}
                    </strong>
                  </span>
                  <span>
                    Số ĐNTT:{' '}
                    <strong className="font-mono text-[var(--md-on-surface)]">
                      {effectiveInvoiceState.dnttNumber?.trim() || 'Chưa cập nhật'}
                    </strong>
                  </span>
                </div>
                {canEditInvoiceNumber && effectiveInvoiceState.isInvoiced && !canConfirmInvoice ? (
                  <p className="text-xs text-[var(--md-on-surface-variant)] m-0">
                    Phiếu đã xác nhận xuất hóa đơn — cần quyền xác nhận hóa đơn để mở khóa chỉnh sửa.
                  </p>
                ) : null}
              </div>
              {canConfirmInvoice ? (
                <div className="flex flex-wrap items-center gap-2">
                  {!effectiveInvoiceState.isInvoiced ? (
                    <Button
                      type="button"
                      variant="filled"
                      size="sm"
                      className="whitespace-nowrap"
                      disabled={updateInvoiceMutation.isPending}
                      onClick={() => { void handleSaveInvoice(true); }}
                    >
                      Xác nhận đã xuất hóa đơn
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outlined"
                      size="sm"
                      className="whitespace-nowrap"
                      disabled={updateInvoiceMutation.isPending}
                      onClick={() => { void handleSaveInvoice(false); }}
                    >
                      Đánh dấu chưa xuất HĐ
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {invoiceError ? (
            <p className="text-xs text-[var(--md-error)] m-0" role="alert">
              {invoiceError}
            </p>
          ) : null}
        </section>
      ) : null}
      {isLinkedPoCode ? (
        <section
          className="mt-4 pt-4 border-t border-[var(--md-outline-variant)]"
          aria-label={`Trao đổi với Cung ứng (${refCode})`}
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-on-surface-variant)] mb-2">
            Trao đổi với Cung ứng ({refCode})
          </h3>
          <PoCommentsPanel
            poCode={refCode}
            canComment={
              isAdmin
              || has('purchasing.orders.update')
              || has('purchasing.orders.view')
              || has('wms.imports.approve')
              || has('wms.imports.update')
              || has('wms.imports.create')
              || (isDirect && (has('wms.exports.approve') || has('wms.exports.update')))
            }
          />
        </section>
      ) : null}
    </VoucherDetailModal>
  );
}
