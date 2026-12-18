import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Export, Material } from '../../../types';
import type { WarehouseProjectApiDto, WarehouseProjectInventoryApiDto } from '../../../types/wms';
import Modal from '../../../components/ui/Modal';
import FormField from '../../../components/ui/FormField';
import QtyStepper from '../../../components/ui/QtyStepper';
import MaterialAutocomplete from '../../../components/ui/MaterialAutocomplete';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import type { MaterialQtyLine } from '../voucher/voucherFormTypes';
import { emptyQtyLine } from '../voucher/voucherFormTypes';
import { availableExportQty } from './exportUtils';
import type { ExportFormFieldErrors } from '../../../lib/wms/exportFormSchema';
import { findDuplicateMaterialLineIndex } from '../../../lib/wms/voucherDuplicateMaterial';
import { isProjectFrozen, type FrozenProjectMap } from '../../../lib/wms/stocktakeFreeze';
import ProjectWarehouseSelect from '../../../components/warehouse/ProjectWarehouseSelect';

interface ExportCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPending: boolean;
  projects: WarehouseProjectApiDto[];
  stockMaterials: Material[];
  projectInventory: WarehouseProjectInventoryApiDto[];
  projectCode: string;
  onProjectCodeChange: (code: string) => void;
  note: string;
  onNoteChange: (note: string) => void;
  items: MaterialQtyLine[];
  onItemsChange: (items: MaterialQtyLine[]) => void;
  onDuplicateMaterialAttempt?: (lineIndex: number) => void;
  errors?: ExportFormFieldErrors;
  frozenByProjectCode: FrozenProjectMap;
  onCreate: (status: 'draft' | 'pending') => void;
  onSave?: () => void;
  editVoucher?: { code: string } | null;
  originalItems?: Export['items'];
  materialUnit: (code: string) => string;
  inventoryLoadError?: string | null;
}

export default function ExportCreateModal({
  isOpen,
  onClose,
  isPending,
  projects,
  stockMaterials,
  projectInventory,
  projectCode,
  onProjectCodeChange,
  note,
  onNoteChange,
  items,
  onItemsChange,
  onDuplicateMaterialAttempt,
  errors,
  frozenByProjectCode,
  onCreate,
  onSave,
  editVoucher,
  originalItems,
  materialUnit,
  inventoryLoadError,
}: ExportCreateModalProps) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen && actionError !== null) {
      setActionError(null);
    }
  }

  const resetItems = () => {
    setActionError(null);
    onItemsChange([{ materialCode: '', qty: '' }]);
  };
  const submitBlocked = isProjectFrozen(frozenByProjectCode, projectCode);

  const handleAddItem = () => {
    if (!projectCode) return;
    const chosenCodes = new Set(items.map(it => it.materialCode).filter(Boolean));
    if (stockMaterials.length === 0) {
      setActionError('Kho dự án hiện không có mặt hàng khả dụng để xuất');
      return;
    }
    if (chosenCodes.size >= stockMaterials.length) {
      setActionError('Đã lấy toàn bộ mặt hàng trong kho');
      return;
    }
    if (items.some(it => !it.materialCode)) {
      setActionError('Vui lòng chọn vật tư cho dòng trống trước khi thêm dòng mới');
      return;
    }
    setActionError(null);
    onItemsChange([...items, { ...emptyQtyLine }]);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editVoucher ? `Sửa phiếu xuất - ${editVoucher.code}` : 'Tạo phiếu xuất kho dự án'}
      size="full"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <div className="md-dialog__footer-actions">
            {editVoucher ? (
              <button type="button" className="btn btn-filled" disabled={isPending} onClick={onSave}>
                Lưu thay đổi
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-outline" disabled={isPending || submitBlocked} onClick={() => onCreate('draft')}>
                  Lưu nháp
                </button>
                <button type="button" className="btn btn-filled" disabled={isPending || submitBlocked} onClick={() => onCreate('pending')}>
                  Chốt dự kiến
                </button>
              </>
            )}
          </div>
        </>
      }
    >
      <div className="space-y-4 modal-form-bordered">
        <FormField label="Kho dự án xuất vật tư" required error={errors?.projectCode}>
          <ProjectWarehouseSelect
            projects={projects}
            frozenByProjectCode={frozenByProjectCode}
            value={projectCode}
            onChange={code => {
              onProjectCodeChange(code);
              resetItems();
            }}
          />
        </FormField>
        <FormField label="Ghi chú">
          <textarea className="form-input" rows={2} value={note} onChange={e => onNoteChange(e.target.value)} />
        </FormField>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold uppercase text-[var(--md-on-surface-variant)]">Chi tiết vật tư</div>
            <button
              type="button"
              className="btn btn-outline btn-sm text-xs"
              onClick={handleAddItem}
              disabled={!projectCode}
            >
              <Plus size={12} /> Thêm vật tư
            </button>
          </div>
          {(errors?.items || actionError) && (
            <p className="text-xs text-[var(--md-error)]" role="alert">{errors?.items || actionError}</p>
          )}
          {inventoryLoadError && (
            <div
              className="rounded-md border border-[var(--md-error)] bg-[var(--md-error-container)] px-3 py-2 text-xs font-medium text-[var(--md-on-error-container)]"
              role="alert"
            >
              {inventoryLoadError}
            </div>
          )}
          {!projectCode ? (
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">Chọn kho dự án trước khi thêm vật tư.</p>
          ) : (
            <div className="overflow-x-auto table-scroll">
              <table className="form-table import-items-table import-items-table--export import-items-table--manual text-xs">
                <thead>
                  <tr>
                    <th className="table-header-cell text-center">Mặt hàng</th>
                    <th className="table-header-cell text-center import-manual-col-qty">SL</th>
                    <th className="table-header-cell text-center import-po-col-unit">ĐVT</th>
                    <th className="table-header-cell text-center" title="Tồn thực tế - dự kiến xuất">Tồn TT</th>
                    <th className="table-header-cell text-center import-manual-col-action" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const maxQty = it.materialCode
                      ? availableExportQty(projectInventory, it.materialCode, items, idx, originalItems)
                      : undefined;
                    const lineErr = errors?.lineErrors?.[idx];
                    return (
                      <tr key={idx} className="table-row">
                        <td className="table-cell align-top">
                          <MaterialAutocomplete
                            compact
                            value={it.materialCode}
                            onChange={code => {
                              if (code.trim()) {
                                const dupIdx = findDuplicateMaterialLineIndex(items, code, idx);
                                if (dupIdx !== null) {
                                  onDuplicateMaterialAttempt?.(idx);
                                  return;
                                }
                              }
                              setActionError(null);
                              const next = [...items];
                              next[idx] = { ...next[idx], materialCode: code };
                              onItemsChange(next);
                            }}
                            materials={stockMaterials}
                            placeholder="- Vật tư -"
                          />
                          {lineErr?.materialCode && (
                            <p className="mt-0.5 text-[length:var(--fs-micro)] text-[var(--md-error)]">
                              {lineErr.materialCode}
                            </p>
                          )}
                        </td>
                        <td className="table-cell text-center import-manual-col-qty">
                          <div className="import-cell-placeholder import-cell-placeholder--center">
                            <QtyStepper
                              value={it.qty}
                              max={maxQty}
                              className="qty-stepper--compact"
                              onChange={qtyVal => {
                                setActionError(null);
                                const next = [...items];
                                next[idx] = { ...next[idx], qty: qtyVal };
                                onItemsChange(next);
                              }}
                            />
                          </div>
                        </td>
                        <td className="table-cell text-center import-po-col-unit">
                          <div className="import-cell-placeholder import-cell-placeholder--center">
                            {it.materialCode ? materialUnit(it.materialCode) : '-'}
                          </div>
                        </td>
                        <td className="table-cell text-center tabular-nums font-semibold">
                          <div className="import-cell-placeholder import-cell-placeholder--center font-semibold">
                            {it.materialCode ? fmtStockQty(maxQty ?? 0) : '-'}
                          </div>
                        </td>
                        <td className="table-cell text-center import-manual-col-action">
                          <div className="import-cell-placeholder import-cell-placeholder--center">
                            {items.length > 1 && (
                              <button
                                type="button"
                                className="p-1 text-[var(--md-error)] opacity-80 hover:opacity-100"
                                aria-label="Xóa dòng"
                                onClick={() => {
                                  setActionError(null);
                                  onItemsChange(items.filter((_, i) => i !== idx));
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
