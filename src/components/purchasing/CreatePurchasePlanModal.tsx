import { useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useCompanyAvailability } from '../../hooks/useCompanyAvailability';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Modal from '../ui/Modal';
import ProjectAutocomplete from './ProjectAutocomplete';
import PurchasePlanCreateImportBar from './PurchasePlanCreateImportBar';
import PurchasePlanCreateLinesTable from './PurchasePlanCreateLinesTable';
import PurchasePlanReconcilePanel from './PurchasePlanReconcilePanel';
import type { PurchaseTargetScope } from '../../types/api/purchasingApi';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../lib/wms/stockTerminology';
import { useCreatePurchasePlanForm } from './useCreatePurchasePlanForm';

interface CreatePurchasePlanModalProps {
  open: boolean;
  onClose: () => void;
  editCode?: string | null;
  onCreated?: (planCode: string) => void;
  onSaved?: (planCode: string) => void;
  /** plan = KHMH; adhoc = mua hàng phát sinh */
  kind?: 'plan' | 'adhoc';
  /** project = Theo dự án; factory = Mua hàng Kho vật tư phụ */
  targetScope?: PurchaseTargetScope;
}

/** Tạo / sửa KHMH — bảng gọn kiểu kho + mở rộng chi tiết từng dòng. */
export default function CreatePurchasePlanModal({
  open,
  onClose,
  editCode,
  onCreated,
  onSaved,
  kind = 'plan',
  targetScope = 'project',
}: CreatePurchasePlanModalProps) {
  const vm = useCreatePurchasePlanForm({
    open,
    onClose,
    editCode,
    onCreated,
    onSaved,
    kind,
    targetScope,
  });
  const { availabilityByCode } = useCompanyAvailability(open);

  const projectInputId = useId();
  const noteInputId = useId();

  const submitLabel = vm.busy
    ? (vm.isEdit ? 'Đang lưu…' : 'Đang tạo…')
    : (vm.isEdit ? 'Lưu thay đổi' : (vm.isAdhoc ? 'Tạo phiếu' : 'Tạo KHMH'));

  const modalTitle = vm.isFactory
    ? (vm.isEdit
        ? `Sửa ${vm.entityLabel} Kho vật tư phụ ${editCode}`
        : (vm.isAdhoc ? 'Tạo phát sinh Kho vật tư phụ' : 'Tạo KHMH Kho vật tư phụ'))
    : (vm.isEdit
        ? `Sửa ${vm.entityLabel} ${editCode}`
        : (vm.isAdhoc ? 'Tạo mua hàng phát sinh' : 'Tạo kế hoạch mua hàng'));

  return (
    <Modal
      isOpen={open}
      onClose={vm.handleClose}
      title={modalTitle}
      size="wide"
      className="modal-form-bordered pur-create-plan-modal"
      footer={(
        <>
          <Button type="button" variant="text" onClick={vm.handleClose} disabled={vm.busy}>
            Đóng
          </Button>
          <Button
            type="button"
            variant="filled"
            onClick={() => { void vm.saveManual(); }}
            disabled={vm.busy}
          >
            {submitLabel}
          </Button>
        </>
      )}
    >
      <div className="pur-create-plan">
        <div className="pur-create-plan__header-grid">
          {vm.isFactory ? (
            <FormField
              label="Kho nhận"
              htmlFor={projectInputId}
              className="pur-create-plan__field-project"
            >
              <input
                id={projectInputId}
                className="form-input"
                readOnly
                disabled
                value={FACTORY_WAREHOUSE_FULL_LABEL}
                aria-label="Kho nhận"
              />
            </FormField>
          ) : (
            <FormField
              label="Dự án"
              htmlFor={projectInputId}
              required
              className="pur-create-plan__field-project"
            >
              {vm.isEdit ? (
                <input
                  id={projectInputId}
                  className="form-input"
                  readOnly
                  disabled
                  value={vm.selectedProjectLabel}
                  aria-label="Dự án"
                />
              ) : (
                <ProjectAutocomplete
                  id={projectInputId}
                  aria-label="Dự án"
                  projects={vm.projects}
                  value={vm.projectCode}
                  onChange={vm.setProjectCode}
                  placeholder="Tìm mã hoặc tên dự án…"
                  disabled={vm.busy}
                />
              )}
            </FormField>
          )}
          <FormField
            label="Ghi chú"
            htmlFor={noteInputId}
            className="pur-create-plan__field-note"
          >
            <input
              id={noteInputId}
              className="form-input"
              value={vm.note}
              disabled={vm.busy}
              onChange={e => vm.setNote(e.target.value)}
              aria-label="Ghi chú KHMH"
              placeholder="Tuỳ chọn"
            />
          </FormField>
        </div>

        {!vm.isEdit ? (
          <PurchasePlanCreateImportBar
            busy={vm.busy}
            file={vm.file}
            preview={vm.preview}
            fileInputRef={vm.fileInputRef}
            templatePending={vm.templatePending}
            previewPending={vm.previewPending}
            amountSourceMode={vm.amountSourceMode}
            onAmountSourceModeChange={vm.setAmountSourceMode}
            reconciliation={vm.reconciliation}
            onDownloadTemplate={() => { void vm.downloadTemplate(); }}
            onFileChange={vm.handleFileChange}
            onImport={() => { void vm.runPreview(); }}
            onClear={vm.clearFile}
          />
        ) : vm.reconciliation ? (
          <PurchasePlanReconcilePanel
            reconciliation={vm.reconciliation}
            amountSourceMode={vm.amountSourceMode}
            onAmountSourceModeChange={vm.setAmountSourceMode}
            busy={vm.busy}
            context="edit"
            sourceSubtitle={
              editCode ? (
                <>
                  Kế hoạch: <strong>{editCode}</strong>
                </>
              ) : undefined
            }
          />
        ) : null}

        {vm.missingMaterialLines.length > 0 && (
          <div className="pur-create-plan__missing-banner text-xs" role="alert">
            <AlertTriangle size={18} className="pur-create-plan__missing-icon" aria-hidden />
            <div className="pur-create-plan__missing-body">
              <div className="pur-create-plan__missing-title">
                Phát hiện {vm.missingMaterialLines.length} dòng vật tư chưa có trong danh mục hệ thống:
              </div>
              <div className="pur-create-plan__missing-list">
                {vm.missingMaterialLines.map(m => (
                  <span key={m.rowNumber} className="pur-create-plan__missing-chip">
                    <strong>Dòng {m.rowNumber}:</strong> {m.line.materialCode} ({m.line.productName || 'Chưa có tên'})
                  </span>
                ))}
              </div>
              <div className="pur-create-plan__missing-hint">
                * Vui lòng khai báo các mã vật tư này trên hệ thống trước, hoặc chọn mã vật tư đã có trong danh mục.
              </div>
            </div>
          </div>
        )}

        <PurchasePlanCreateLinesTable
          lines={vm.lines}
          expanded={vm.expanded}
          materials={vm.materials}
          serviceItems={vm.serviceItems}
          suppliers={vm.suppliers}
          availabilityByCode={availabilityByCode}
          linesLocked={vm.busy}
          isRevisionDraft={vm.isRevisionDraft}
          totals={vm.totals}
          amountSourceMode={vm.amountSourceMode}
          risksByLineKey={vm.risksByLineKey}
          knownMaterialCodes={vm.knownMaterialCodes}
          knownServiceCodes={vm.knownServiceCodes}
          onAddLine={vm.addLine}
          onUpdateLine={vm.updateLine}
          onRemoveLine={vm.removeLine}
          onToggleExpand={vm.toggleExpand}
        />
      </div>
    </Modal>
  );
}
