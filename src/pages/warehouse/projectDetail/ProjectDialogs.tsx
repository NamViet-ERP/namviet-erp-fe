import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info } from 'lucide-react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import FormField from '../../../components/ui/FormField';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import WarehouseKeeperMultiSelect from '../../../components/warehouse/WarehouseKeeperMultiSelect';
import { MAX_MATERIAL_BUDGET, MAX_MATERIAL_BUDGET_LABEL } from '../../../constants/wmsLimits';
import {
  useCloseProject,
  useDeleteProject,
  useUpdateProjectWarehouseConfig,
} from '../../../hooks/useProjects';
import { getApiErrorMessage, getApiFieldErrors } from '../../../lib/apiClient';
import { GENERAL_WAREHOUSE_LABEL_LOWER } from '../../../lib/wms/stockTerminology';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import type {
  ProjectWarehouseKeeperDto,
  WarehouseProjectApiDto,
  WarehouseProjectInventoryApiDto,
  WarehouseProjectLedgerEntryApiDto,
} from '../../../types/wms';

function validateWarehouseConfigForm(form: {
  materialBudget: string;
  warehouseKeepers: ProjectWarehouseKeeperDto[];
}): Record<string, string> {
  const errs: Record<string, string> = {};
  if (form.warehouseKeepers.length < 1) {
    errs.warehouseKeepers = 'Chọn ít nhất 1 thủ kho phụ trách';
  }
  const budget = parseCurrencyInput(form.materialBudget);
  if (budget <= 0) {
    errs.materialBudget = 'Vui lòng nhập ngân sách vật tư';
  } else if (budget > MAX_MATERIAL_BUDGET) {
    errs.materialBudget = `Ngân sách tối đa ${MAX_MATERIAL_BUDGET_LABEL} VNĐ`;
  }
  return errs;
}

function createInitialEditForm(project: WarehouseProjectApiDto) {
  return {
    materialBudget: project.materialBudget > 0 ? String(project.materialBudget) : '',
    warehouseKeepers: [...(project.warehouseKeepers ?? [])],
  };
}

function ProjectEditModal({
  code,
  project,
  onClose,
}: {
  code: string;
  project: WarehouseProjectApiDto;
  onClose: () => void;
}) {
  const [editForm, setEditForm] = useState(() => createInitialEditForm(project));
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const updateConfigMutation = useUpdateProjectWarehouseConfig();

  const handleSaveEdit = async () => {
    const clientErrors = validateWarehouseConfigForm(editForm);
    if (Object.keys(clientErrors).length > 0) {
      setEditErrors(clientErrors);
      return;
    }

    setEditErrors({});
    try {
      await updateConfigMutation.mutateAsync({
        code,
        body: {
          warehouseKeepers: editForm.warehouseKeepers,
          materialBudget: parseCurrencyInput(editForm.materialBudget),
        },
      });
      onClose();
      showToast('success', 'Đã cập nhật cấu hình kho dự án.');
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) {
        setEditErrors(fieldErrors);
      } else {
        showToast('error', getApiErrorMessage(err, 'Không thể cập nhật cấu hình kho dự án'));
      }
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Chỉnh sửa kho dự án"
      size="xl"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button
            type="button"
            className="btn btn-filled"
            disabled={updateConfigMutation.isPending}
            onClick={() => void handleSaveEdit()}
          >
            Lưu thay đổi
          </button>
        </>
      }
    >
      <div className="space-y-4 modal-form-bordered">
        <div className="rounded-lg border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-3 flex items-start gap-2.5 text-xs text-[var(--md-on-surface-variant)]">
          <Info size={15} className="text-[var(--md-primary)] shrink-0 mt-0.5" aria-hidden />
          <span>
            Tên công trình, Chỉ huy trưởng (PIC/PM) và Khách hàng được quản lý tập trung tại{' '}
            <Link
              to={`/operations/project-list/${encodeURIComponent(project.projectCode)}`}
              className="font-semibold text-[var(--md-primary)] hover:underline"
              onClick={onClose}
            >
              Hồ sơ Dự án EPC
            </Link>
            . Tại đây chỉ cấu hình Thủ kho phụ trách và Ngân sách vật tư kho công trình.
          </span>
        </div>

        <FormField label="Mã kho dự án">
          <input className="form-input font-mono" value={project.projectCode} readOnly disabled />
        </FormField>

        <FormField label="Tên công trình">
          <input className="form-input" value={project.projectName} readOnly disabled />
        </FormField>

        <FormField label="Thủ kho phụ trách" required error={editErrors.warehouseKeepers}>
          <WarehouseKeeperMultiSelect
            value={editForm.warehouseKeepers}
            onChange={warehouseKeepers => {
              setEditForm({ ...editForm, warehouseKeepers });
              if (editErrors.warehouseKeepers) {
                setEditErrors(prev => {
                  const next = { ...prev };
                  delete next.warehouseKeepers;
                  return next;
                });
              }
            }}
            placeholder="Chọn ≥1 thủ kho…"
          />
        </FormField>

        <FormField label="Ngân sách vật tư" required error={editErrors.materialBudget}>
          <CurrencyInput
            className="tabular-nums"
            value={editForm.materialBudget}
            onChange={(_raw, numeric) => {
              setEditForm({ ...editForm, materialBudget: numeric > 0 ? String(numeric) : '' });
              if (editErrors.materialBudget) {
                setEditErrors(prev => {
                  const next = { ...prev };
                  delete next.materialBudget;
                  return next;
                });
              }
            }}
            placeholder="0"
          />
        </FormField>
      </div>
    </Modal>
  );
}

interface ProjectDialogsProps {
  code: string;
  project: WarehouseProjectApiDto;
  showCloseConfirm: boolean;
  onCloseConfirmCancel: () => void;
  showDeleteConfirm: boolean;
  onDeleteConfirmCancel: () => void;
  onDeleted: () => void;
  showEdit: boolean;
  onEditClose: () => void;
  pendingLedgerEntries: WarehouseProjectLedgerEntryApiDto[];
  pendingStockLines: WarehouseProjectInventoryApiDto[];
  actualStockLines: WarehouseProjectInventoryApiDto[];
  totalActualQty: number;
}

export default function ProjectDialogs({
  code,
  project,
  showCloseConfirm,
  onCloseConfirmCancel,
  showDeleteConfirm,
  onDeleteConfirmCancel,
  onDeleted,
  showEdit,
  onEditClose,
  pendingLedgerEntries,
  pendingStockLines,
  actualStockLines,
  totalActualQty,
}: ProjectDialogsProps) {
  const closeMutation = useCloseProject();
  const deleteMutation = useDeleteProject();
  const hasPendingItems = pendingLedgerEntries.length > 0 || pendingStockLines.length > 0;

  const handleConfirmClose = async () => {
    try {
      await closeMutation.mutateAsync(code);
      onCloseConfirmCancel();
      showToast('success', `Đã đóng kho dự án. Tồn còn lại đã chuyển về ${GENERAL_WAREHOUSE_LABEL_LOWER}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể đóng kho dự án'));
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteMutation.mutateAsync(code);
      showToast('success', `Đã xóa kho dự án ${project.projectCode}.`);
      onDeleted();
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xóa kho dự án'));
    }
  };

  return (
    <>
      <ConfirmDialog
        isOpen={showCloseConfirm}
        onClose={onCloseConfirmCancel}
        onConfirm={() => void handleConfirmClose()}
        title="Đóng kho dự án?"
        confirmLabel={hasPendingItems ? 'Không thể đóng kho' : 'Đóng kho'}
        confirmDisabled={hasPendingItems}
        cancelLabel={hasPendingItems ? 'Đóng thông báo' : 'Hủy'}
        variant={hasPendingItems ? 'default' : 'danger'}
        isLoading={closeMutation.isPending}
        message={
          <div className="space-y-3 text-left text-sm">
            <p>
              Bạn đang yêu cầu đóng kho dự án <strong>{project.projectName}</strong> ({project.projectCode}).
            </p>

            {hasPendingItems ? (
              <div className="p-3 rounded-lg border border-[var(--md-error)] bg-[color-mix(in_srgb,var(--md-error)_8%,transparent)] text-[var(--md-on-surface)] space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[var(--md-error)]">
                  <AlertTriangle size={18} />
                  <span>Chưa thể đóng kho: Còn chứng từ hoặc vật tư chưa xử lý!</span>
                </div>
                {pendingLedgerEntries.length > 0 && (
                  <div>
                    <p className="font-medium text-xs text-[var(--md-on-surface-variant)] mb-1">
                      Chứng từ chưa duyệt ({pendingLedgerEntries.length} phiếu):
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 text-xs font-mono">
                      {pendingLedgerEntries.map(e => (
                        <li key={e.id}>
                          <strong>{e.voucherCode}</strong> ({e.kind === 'import' ? 'Nhập kho' : e.kind === 'export' ? 'Xuất kho' : 'Chuyển kho'} - {e.status === 'draft' ? 'Bản nháp' : 'Chờ duyệt'})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {pendingStockLines.length > 0 && (
                  <div>
                    <p className="font-medium text-xs text-[var(--md-on-surface-variant)] mb-1">
                      Vật tư đang chờ xuất / chờ bảo hành:
                    </p>
                    <ul className="list-disc list-inside space-y-0.5 text-xs">
                      {pendingStockLines.map(r => (
                        <li key={r.materialCode}>
                          <strong>{r.materialName}</strong> ({r.materialCode}):{' '}
                          {r.plannedExportQty > 0 ? `Chờ xuất ${r.plannedExportQty} ${r.unit}` : ''}
                          {r.pendingDefectQty > 0 ? `Chờ bảo hành ${r.pendingDefectQty} ${r.unit}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="text-xs pt-1 border-t border-[color-mix(in_srgb,var(--md-error)_20%,transparent)] leading-relaxed">
                  <strong>Hướng dẫn xử lý:</strong>
                  <ul className="list-disc list-inside mt-1 space-y-1">
                    <li>Nếu vật tư <strong>đã xuất đi sử dụng tại công trình</strong>: Thủ kho cần vào duyệt phiếu xuất trước (vật tư đã xuất dùng sẽ ghi nhận vào công trình, <strong>không</strong> hoàn về kho tổng).</li>
                    <li>Nếu không dùng nữa hoặc tạo nhầm: Vui lòng <strong>Hủy phiếu</strong> treo.</li>
                  </ul>
                </div>
              </div>
            ) : (
              <>
                {actualStockLines.length > 0 ? (
                  <p>
                    <strong>{actualStockLines.length}</strong> mặt hàng (tổng{' '}
                    <strong>{totalActualQty}</strong> đơn vị tồn thực tế còn lại) sẽ được tự động hoàn về <strong>{GENERAL_WAREHOUSE_LABEL_LOWER}</strong>.
                  </p>
                ) : (
                  <p>Kho không còn tồn thực tế — chỉ khóa thao tác nhập/xuất.</p>
                )}
                <p className="text-[var(--md-on-surface-variant)] text-xs">
                  Sau khi đóng, không thể nhập hoặc xuất thêm cho kho dự án này.
                </p>
              </>
            )}
          </div>
        }
      />

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={onDeleteConfirmCancel}
        onConfirm={() => void handleConfirmDelete()}
        title="Xóa kho dự án"
        confirmLabel="Xóa kho"
        cancelLabel="Hủy"
        variant="danger"
        isLoading={deleteMutation.isPending}
        message={
          <div className="space-y-2 text-left">
            <p>
              Bạn có chắc chắn muốn xóa kho dự án <strong>{project.projectName}</strong> ({project.projectCode})?
            </p>
            <p className="text-[var(--md-on-surface-variant)] text-sm">
              Thao tác này chỉ dành cho trường hợp tạo nhầm khi kho chưa có mặt hàng, chứng từ kho hay KHMH/PO phát sinh. Dữ liệu kho dự án và hồ sơ dự án trống tương ứng sẽ bị xóa.
            </p>
          </div>
        }
      />

      {showEdit && (
        <ProjectEditModal
          code={code}
          project={project}
          onClose={onEditClose}
        />
      )}
    </>
  );
}
