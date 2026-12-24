import { useEffect, useMemo, useRef, useState } from 'react';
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
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { printVoucherWithFeedback } from '../../../lib/wms/printVoucher';
import { buildImportPrintPayload } from '../../../lib/wms/voucherPrintBuilders';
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
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [savedInvoiceState, setSavedInvoiceState] = useState<{
    id: string;
    invoiceNumber?: string | null;
    isInvoiced?: boolean;
    invoicedBy?: string | null;
    invoicedAt?: string | null;
  } | null>(null);
  const updateInvoiceMutation = useUpdateImportInvoice();
  const reasonInputRefs = useRef<Map<number, HTMLInputElement | null>>(new Map());
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selected);

  useEffect(() => {
    selectedRef.current = selected;
  });

  const selectedId = selected?.id ?? null;
  const selectedInvoiceNumber = selected?.invoiceNumber ?? '';
  const selectedIsInvoiced = Boolean(selected?.isInvoiced);
  useEffect(() => {
    const current = selectedRef.current;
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
    setInvoiceError(null);
    setSavedInvoiceState(null);
  }, [isOpen, selectedId, selectedInvoiceNumber, selectedIsInvoiced]);

  const canReceiveHere = Boolean(onApprove) && selected?.status === 'pending';
  const settlementEditable = canReceiveHere;
  const totals = useMemo(
    () => (settlementEditable ? settlementTotals(lineDrafts) : savedSettlementTotals(selected?.items ?? [])),
    [settlementEditable, lineDrafts, selected?.items],
  );
  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canBypassEvidence =
    canBypassEvidenceProp ??
    (isAdmin
      || has('wms.imports.approve_without_evidence')
      || (Boolean(selected?.isDirectProcurement) && has('wms.exports.approve_without_evidence')));

  if (!selected) return null;

  const isDirect = Boolean(selected.isDirectProcurement);
  const displayPrices = showPrices && !isIssueFromGeneralWarehouse(selected);
  const effectiveInvoiceState =
    savedInvoiceState?.id === selected.id
      ? savedInvoiceState
      : {
          invoiceNumber: selected.invoiceNumber,
          isInvoiced: Boolean(selected.isInvoiced),
          invoicedBy: selected.invoicedBy,
          invoicedAt: selected.invoicedAt,
        };
  const canEditInvoiceNumber = isAdmin || has('wms.imports.invoice');
  const canConfirmInvoice = isAdmin || has('wms.imports.invoice_confirm');
  const canManageInvoice = canEditInvoiceNumber || canConfirmInvoice;
  const canEditInvoiceInput =
    canEditInvoiceNumber && (!effectiveInvoiceState.isInvoiced || canConfirmInvoice);
  const showInvoicePanel = selected.status === 'approved' && (!isDirect || canManageInvoice);
  const hasInvoiceActions =
    canConfirmInvoice || (canEditInvoiceNumber && !effectiveInvoiceState.isInvoiced);

  const handleSaveInvoice = async (isInvoicedTarget: boolean) => {
    const effectiveNumber = canEditInvoiceInput
      ? invoiceNumberDraft.trim()
      : (effectiveInvoiceState.invoiceNumber ?? '').trim();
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
        id: selected.id,
        invoiceNumber: effectiveNumber || null,
        isInvoiced: isInvoicedTarget,
      });
      setSavedInvoiceState({
        id: updated.id,
        invoiceNumber: updated.invoiceNumber,
        isInvoiced: Boolean(updated.isInvoiced),
        invoicedBy: updated.invoicedBy,
        invoicedAt: updated.invoicedAt,
      });
      setInvoiceNumberDraft(updated.invoiceNumber ?? '');
      onInvoiceUpdated?.(updated);
      showToast(
        'success',
        isInvoicedTarget
          ? `Đã xác nhận xuất hóa đơn ${updated.invoiceNumber ?? effectiveNumber} cho ${selected.voucherCode}.`
          : wasInvoiced
            ? `Đã đánh dấu chưa xuất hóa đơn cho ${selected.voucherCode}.`
            : updated.invoiceNumber
              ? `Đã lưu số hóa đơn ${updated.invoiceNumber} cho ${selected.voucherCode}.`
              : `Đã cập nhật số hóa đơn cho ${selected.voucherCode}.`,
      );
    } catch (err) {
      showApiErrorToast(err, 'Không thể cập nhật thông tin hóa đơn GTGT');
    }
  };
  const canEditDraft = Boolean(onEdit) && selected.status === 'draft';
  const canDeleteDraft = Boolean(onDeleteDraft) && selected.status === 'draft';
  const canCancelPending = Boolean(onDeleteDraft) && (isAdmin || has('wms.imports.cancel_pending')) && selected.status === 'pending';
  const showDeleteAction = canDeleteDraft || canCancelPending;
  const canConvertToDirect =
    Boolean(onConvertToDirect)
    && !isDirect
    && (selected.status === 'draft' || selected.status === 'pending');
  const evidenceEditable = canUpdateEvidence && selected.status === 'pending';
  const attachments = selected.attachments ?? [];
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

  const showSettlement = canReceiveHere || selected.status === 'approved';

  const handleApproveClick = () => {
    if (missingReceiptEvidence({ canBypassEvidence, evaluation: evaluationDraft, hasPhoto, hasDocument })) {
      setShowEvidenceErrors(true);
      return;
    }
    const err = validateReceiveSettlement(lineDrafts, shortageReport, hasDefectPhoto, hasPoReference(selected));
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
    onApprove?.(selected, toApproveSettlementPayload(lineDrafts, evaluationDraft, shortageReport, defectReason));
  };

  const persistEvaluation = () => {
    if (!onSaveEvaluation) return;
    if (evaluationDraft.trim() === (selected.receiptEvaluation ?? '').trim()) return;
    void onSaveEvaluation(selected, evaluationDraft);
  };

  const patchLine = (lineId: number, patch: Partial<ReceiveLineDraft>) => {
    setLineDrafts(prev => applyReceiveLinePatch(prev, lineId, patch));
    setSettlementError(null);
    if (patch.lineReason !== undefined) {
      setReasonErrorLineIds(prev => prev.filter(id => id !== lineId));
    }
  };

  const statusHint = importDetailStatusHint(selected.status, isDirect, evidenceEditable);
  const refCode = selected.referenceCode?.trim() ?? '';
  const isLinkedPoCode = /^PO[-_]\S+/i.test(refCode);

  const handlePrint = () => {
    const projectLabel = selected.project ? projectName(selected.project) : '-';
    printVoucherWithFeedback(buildImportPrintPayload(selected, projectLabel, { showPrices: displayPrices }));
  };

  return (
    <VoucherDetailModal
      isOpen={isOpen}
      onClose={onClose}
      voucherCode={selected.voucherCode}
      status={selected.status}
      voucherKind={isDirect ? 'export' : 'import'}
      size={showSettlement ? 'wide' : 'full'}
      className={showSettlement ? 'wms-voucher-detail--receive' : 'wms-voucher-detail--lines'}
      statusHint={statusHint}
      approvedBy={selected.approvedBy}
      approvedAt={selected.approvedAt}
      fields={buildImportDetailFields(selected, projectName)}
      itemsTitle={`Danh sách vật tư (${selected.items.length})`}
      footer={
        <div className="flex w-full items-center justify-between gap-3 flex-wrap">
          <Button type="button" variant="outlined" size="sm" leftIcon={FileText} onClick={handlePrint}>
            In phiếu
          </Button>
          <div className="flex items-center gap-2 flex-wrap">
            {showDeleteAction && (
              <Button type="button" variant="danger" size="sm" leftIcon={Trash2} onClick={() => onDeleteDraft?.(selected)}>
                {selected.status === 'pending' ? 'Hủy phiếu dự kiến' : 'Xóa nháp'}
              </Button>
            )}
            {canConvertToDirect && (
              <Button type="button" variant="outlined" size="sm" leftIcon={ArrowRightLeft} onClick={() => onConvertToDirect?.(selected)}>
                Chuyển sang xuất thẳng
              </Button>
            )}
            {canEditDraft && (
              <Button type="button" variant="filled" leftIcon={Pencil} onClick={() => onEdit?.(selected)}>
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
                visible={selected.status === 'approved'}
                allowed={has('wms.imports.unapprove') || (isDirect && has('wms.exports.unapprove'))}
                label="Hủy duyệt thực tế"
                title={`Hủy duyệt ${selected.voucherCode}?`}
                message={`Xác nhận hủy duyệt ${selected.voucherCode}? Tồn kho sẽ được hoàn tác (giảm lại số lượng đã nhập) và cập nhật lại số lượng đã nhận trên PO/KHMH.`}
                disabled={isApproving || isEvidencePending}
                isLoading={isUnapproving}
                onConfirm={() => onUnapprove(selected)}
              />
            ) : null}
          </div>
        </div>
      }
    >
      <ImportDetailSettlementTable
        items={selected.items}
        totalValue={selected.totalValue}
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
        selected={selected}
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
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[220px]">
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
              {hasInvoiceActions ? (
                <div className="flex flex-wrap items-center gap-2">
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="text-xs text-[var(--md-on-surface-variant)]">
                  Số hóa đơn:{' '}
                  <strong className="font-mono text-[var(--md-on-surface)]">
                    {effectiveInvoiceState.invoiceNumber?.trim() || 'Chưa cập nhật'}
                  </strong>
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
