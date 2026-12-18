import { Plus, Trash2 } from 'lucide-react';
import type { Material } from '../../../types';
import type {
  FactoryProjectPlanLineApiDto,
  FactoryStockItemApiDto,
} from '../../../types/api/purchasingApi';
import type { WarehouseProjectApiDto, WarehouseProjectInventoryApiDto } from '../../../types/wms';
import Modal from '../../../components/ui/Modal';
import FormField from '../../../components/ui/FormField';
import QtyStepper from '../../../components/ui/QtyStepper';
import MaterialAutocomplete from '../../../components/ui/MaterialAutocomplete';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import {
  FACTORY_WAREHOUSE_FULL_LABEL,
  FACTORY_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL_LOWER,
} from '../../../lib/wms/stockTerminology';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import type { MaterialQtyPhaseLine } from '../voucher/voucherFormTypes';
import { emptyQtyPhaseLine } from '../voucher/voucherFormTypes';
import {
  availableFactoryQty,
  availableReturnQty,
  factoryStockRow,
  type TransferMode,
} from './transferUtils';
import type { TransferFormFieldErrors } from '../../../lib/wms/transferFormSchema';
import { isProjectFrozen, type FrozenProjectMap } from '../../../lib/wms/stocktakeFreeze';
import ProjectWarehouseSelect from '../../../components/warehouse/ProjectWarehouseSelect';
import { findDuplicateMaterialLineIndex } from '../../../lib/wms/voucherDuplicateMaterial';

interface TransferCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPending: boolean;
  projects: WarehouseProjectApiDto[];
  targetProjects: WarehouseProjectApiDto[];
  stockMaterials: Material[];
  projectInventory: WarehouseProjectInventoryApiDto[];
  factoryStock?: FactoryStockItemApiDto[];
  factoryProjectPlanLines?: FactoryProjectPlanLineApiDto[];
  factoryPlanLinesLoading?: boolean;
  canViewPrices?: boolean;
  transferMode: TransferMode;
  onTransferModeChange: (mode: TransferMode) => void;
  isFactoryDirectIssue?: boolean;
  onIsFactoryDirectIssueChange?: (direct: boolean) => void;
  projectCode: string;
  onProjectCodeChange: (code: string) => void;
  toProjectCode: string;
  onToProjectCodeChange: (code: string) => void;
  note: string;
  onNoteChange: (note: string) => void;
  items: MaterialQtyPhaseLine[];
  onItemsChange: (items: MaterialQtyPhaseLine[]) => void;
  onDuplicateMaterialAttempt?: (lineIndex: number) => void;
  errors?: TransferFormFieldErrors;
  frozenByProjectCode: FrozenProjectMap;
  onCreate: (status: 'draft' | 'pending') => void;
  onSave?: () => void;
  editVoucher?: { code: string } | null;
  materialUnit: (code: string) => string;
  inventoryLoadError?: string | null;
}

export default function TransferCreateModal({
  isOpen,
  onClose,
  isPending,
  projects,
  targetProjects,
  stockMaterials,
  projectInventory,
  factoryStock = [],
  factoryProjectPlanLines = [],
  factoryPlanLinesLoading = false,
  canViewPrices = false,
  transferMode,
  onTransferModeChange,
  isFactoryDirectIssue = false,
  onIsFactoryDirectIssueChange,
  projectCode,
  onProjectCodeChange,
  toProjectCode,
  onToProjectCodeChange,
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
  materialUnit,
  inventoryLoadError,
}: TransferCreateModalProps) {
  const isFactoryIssue = transferMode === 'factory-issue';
  const resetItems = () => onItemsChange([{ ...emptyQtyPhaseLine }]);
  const submitBlocked =
    (isFactoryIssue
      ? isProjectFrozen(frozenByProjectCode, toProjectCode)
      : isProjectFrozen(frozenByProjectCode, projectCode)
        || (transferMode === 'cross-project' && isProjectFrozen(frozenByProjectCode, toProjectCode)));

  const itemsReadyForDetails = isFactoryIssue ? Boolean(toProjectCode) : Boolean(projectCode);

  const selectedPlanLineIds = new Set(
    items.map(it => it.purchasePlanLineId).filter((id): id is number => id != null),
  );

  const togglePlanLine = (planLine: FactoryProjectPlanLineApiDto) => {
    if (selectedPlanLineIds.has(planLine.planLineId)) {
      const remaining = items.filter(it => it.purchasePlanLineId !== planLine.planLineId);
      onItemsChange(remaining.length > 0 ? remaining : [{ ...emptyQtyPhaseLine }]);
      return;
    }
    const existingMatIdx = items.findIndex(
      it => it.materialCode.trim().toLowerCase() === planLine.materialCode.trim().toLowerCase(),
    );
    const defaultQty = Math.max(
      1,
      Math.min(
        planLine.factoryAvailableQty || 1,
        Math.max(1, planLine.plannedQty - planLine.orderedQty - planLine.factoryIssuedQty),
      ),
    );
    const newLine: MaterialQtyPhaseLine = {
      materialCode: planLine.materialCode,
      qty: String(defaultQty),
      constructionPhase: '',
      purchasePlanLineId: planLine.planLineId,
    };
    if (existingMatIdx >= 0) {
      const next = [...items];
      next[existingMatIdx] = newLine;
      onItemsChange(next);
      return;
    }
    const nonEmpty = items.filter(it => it.materialCode.trim() !== '');
    onItemsChange([...nonEmpty, newLine]);
  };

  const pillClass = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
      active
        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] border-[var(--md-primary)]'
        : 'bg-[var(--md-surface)] text-[var(--md-on-surface)] border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container-high)]'
    }`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editVoucher
          ? `Sửa phiếu chuyển — ${editVoucher.code}`
          : (isFactoryIssue ? 'Xuất vật tư Kho Nhà máy → Dự án' : 'Tạo phiếu chuyển kho dự án')
      }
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
        {/* Segmented Pill Switcher — 4 transfer modes */}
        <div
          className="flex flex-wrap gap-2 p-1.5 rounded-xl bg-[var(--md-surface-container-low)] border border-[var(--md-outline-variant)]"
          role="radiogroup"
          aria-label="Loại phiếu chuyển kho"
        >
          <button
            type="button"
            role="radio"
            aria-checked={transferMode === 'return'}
            className={pillClass(transferMode === 'return')}
            onClick={() => {
              onTransferModeChange('return');
              onToProjectCodeChange('');
              onIsFactoryDirectIssueChange?.(false);
              resetItems();
            }}
          >
            Hoàn trả {GENERAL_WAREHOUSE_LABEL_LOWER}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={transferMode === 'return-factory'}
            className={pillClass(transferMode === 'return-factory')}
            onClick={() => {
              onTransferModeChange('return-factory');
              onToProjectCodeChange('');
              onIsFactoryDirectIssueChange?.(false);
              resetItems();
            }}
          >
            Hoàn trả {FACTORY_WAREHOUSE_LABEL}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={transferMode === 'cross-project'}
            className={pillClass(transferMode === 'cross-project')}
            onClick={() => {
              onTransferModeChange('cross-project');
              onIsFactoryDirectIssueChange?.(false);
              resetItems();
            }}
          >
            Chuyển sang kho dự án khác
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={transferMode === 'factory-issue'}
            className={pillClass(transferMode === 'factory-issue')}
            onClick={() => {
              onTransferModeChange('factory-issue');
              onProjectCodeChange('');
              resetItems();
            }}
          >
            Xuất từ {FACTORY_WAREHOUSE_LABEL} → Dự án
          </button>
        </div>

        {isFactoryIssue ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Kho nguồn">
              <input
                className="form-input bg-[var(--md-surface-variant)]"
                value={FACTORY_WAREHOUSE_FULL_LABEL}
                readOnly
                disabled
              />
            </FormField>
            <FormField label="Kho dự án đích" required error={errors?.toProjectCode}>
              <ProjectWarehouseSelect
                projects={targetProjects}
                frozenByProjectCode={frozenByProjectCode}
                value={toProjectCode}
                onChange={code => {
                  onToProjectCodeChange(code);
                  resetItems();
                }}
                placeholder="— Chọn kho dự án đích —"
              />
            </FormField>
          </div>
        ) : (
          <>
            <FormField label="Kho dự án nguồn" required error={errors?.projectCode}>
              <ProjectWarehouseSelect
                projects={projects}
                frozenByProjectCode={frozenByProjectCode}
                value={projectCode}
                onChange={code => {
                  onProjectCodeChange(code);
                  if (code === toProjectCode) onToProjectCodeChange('');
                  resetItems();
                }}
                placeholder="— Chọn kho dự án —"
              />
            </FormField>
            {transferMode === 'return' ? (
              <FormField label="Đích">
                <input className="form-input bg-[var(--md-surface-variant)]" value={GENERAL_WAREHOUSE_LABEL} readOnly disabled />
                <p className="mt-2 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                  Duyệt phiếu này mới trừ kho dự án và cộng {GENERAL_WAREHOUSE_LABEL_LOWER}. Nhập/xuất không đi đường này.
                </p>
              </FormField>
            ) : transferMode === 'return-factory' ? (
              <FormField label="Đích">
                <input className="form-input bg-[var(--md-surface-variant)]" value={FACTORY_WAREHOUSE_FULL_LABEL} readOnly disabled />
                <p className="mt-2 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                  Duyệt phiếu này sẽ trừ tồn kho dự án nguồn, cộng tồn {FACTORY_WAREHOUSE_LABEL} và ghi nhận hoàn trả chi phí cho dự án.
                </p>
              </FormField>
            ) : (
              <FormField label="Kho dự án đích" required error={errors?.toProjectCode}>
                <ProjectWarehouseSelect
                  projects={targetProjects}
                  frozenByProjectCode={frozenByProjectCode}
                  value={toProjectCode}
                  onChange={onToProjectCodeChange}
                  placeholder="— Chọn kho dự án đích —"
                  disabled={!projectCode}
                />
              </FormField>
            )}
          </>
        )}

        {isFactoryIssue ? (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)]">
              Hình thức giao nhận tại Dự án
            </div>
            {/* Segmented Pill Switcher — Factory destination mode */}
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Hình thức giao nhận tại Dự án"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!isFactoryDirectIssue}
                className={pillClass(!isFactoryDirectIssue)}
                onClick={() => onIsFactoryDirectIssueChange?.(false)}
              >
                Nhập vào Kho Dự án
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isFactoryDirectIssue}
                className={pillClass(isFactoryDirectIssue)}
                onClick={() => onIsFactoryDirectIssueChange?.(true)}
              >
                Xuất thẳng Công trường
              </button>
            </div>
            <p className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
              {isFactoryDirectIssue
                ? 'Xuất thẳng Công trường: Trừ Kho Nhà máy và hạch toán chi phí dự án ngay (không tăng tồn kho dự án).'
                : 'Nhập vào Kho Dự án: Trừ Kho Nhà máy, tăng tồn Kho Dự án đích và ghi nhận chi phí dự án theo giá vốn WAC 3 lô.'}
            </p>
          </div>
        ) : null}

        <FormField label="Ghi chú">
          <textarea className="form-input" rows={2} value={note} onChange={e => onNoteChange(e.target.value)} />
        </FormField>

        {isFactoryIssue && toProjectCode ? (
          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold uppercase text-[var(--md-on-surface-variant)]">
                Chọn nhanh từ KHMH đã duyệt của dự án ({factoryProjectPlanLines.length})
              </div>
              {factoryPlanLinesLoading ? (
                <span className="text-xs text-[var(--md-on-surface-variant)]">Đang tải KHMH…</span>
              ) : null}
            </div>
            {!factoryPlanLinesLoading && factoryProjectPlanLines.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Dự án chưa có dòng KHMH vật tư đã duyệt hoặc không có mã khớp tồn {FACTORY_WAREHOUSE_LABEL}. Bạn vẫn có thể thêm vật tư phát sinh bên dưới.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto overflow-x-auto table-scroll rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                <table className="form-table text-xs w-full">
                  <thead>
                    <tr>
                      <th className="table-header-cell text-center w-10">Chọn</th>
                      <th className="table-header-cell text-left">KHMH</th>
                      <th className="table-header-cell text-left">Mã VT</th>
                      <th className="table-header-cell text-left">Tên vật tư</th>
                      <th className="table-header-cell text-center">ĐVT</th>
                      <th className="table-header-cell text-right">KH</th>
                      <th className="table-header-cell text-right">Đã cấp NM</th>
                      <th className="table-header-cell text-right">Khả dụng NM</th>
                      {canViewPrices ? (
                        <th className="table-header-cell text-right">Giá vốn NM</th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {factoryProjectPlanLines.map(pl => {
                      const checked = selectedPlanLineIds.has(pl.planLineId);
                      const disabledLine = pl.factoryAvailableQty <= 0 && !checked;
                      return (
                        <tr key={pl.planLineId} className="table-row">
                          <td className="table-cell text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabledLine}
                              aria-label={`Chọn dòng KHMH ${pl.materialCode}`}
                              onChange={() => togglePlanLine(pl)}
                            />
                          </td>
                          <td className="table-cell font-mono">{pl.planCode}</td>
                          <td className="table-cell font-mono font-semibold">{pl.materialCode}</td>
                          <td className="table-cell">{pl.productName}</td>
                          <td className="table-cell text-center">{pl.unit}</td>
                          <td className="table-cell text-right tabular-nums">{fmtStockQty(pl.plannedQty)}</td>
                          <td className="table-cell text-right tabular-nums">{fmtStockQty(pl.factoryIssuedQty)}</td>
                          <td className="table-cell text-right font-semibold tabular-nums text-[var(--md-success)]">
                            {fmtStockQty(pl.factoryAvailableQty)}
                          </td>
                          {canViewPrices ? (
                            <td className="table-cell text-right tabular-nums">
                              {pl.factoryWac3Price > 0 ? formatCurrencyFull(pl.factoryWac3Price) : '—'}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold uppercase text-[var(--md-on-surface-variant)]">Chi tiết vật tư</div>
            <button
              type="button"
              className="btn btn-outline btn-sm text-xs whitespace-nowrap"
              onClick={() => onItemsChange([...items, { ...emptyQtyPhaseLine }])}
              disabled={!itemsReadyForDetails}
            >
              <Plus size={12} /> {isFactoryIssue ? 'Thêm vật tư phát sinh (ngoài KHMH)' : 'Thêm vật tư'}
            </button>
          </div>
          {errors?.items && (
            <p className="text-xs text-[var(--md-error)]" role="alert">{errors.items}</p>
          )}
          {inventoryLoadError && (
            <div
              className="rounded-md border border-[var(--md-error)] bg-[var(--md-error-container)] px-3 py-2 text-xs font-medium text-[var(--md-on-error-container)]"
              role="alert"
            >
              {inventoryLoadError}
            </div>
          )}
          {!itemsReadyForDetails ? (
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              {isFactoryIssue
                ? 'Chọn kho dự án đích trước khi thêm vật tư.'
                : 'Chọn kho dự án trước khi thêm vật tư.'}
            </p>
          ) : (
            <div className="overflow-x-auto table-scroll">
              <table className="form-table import-items-table import-items-table--transfer import-items-table--manual text-xs">
                <thead>
                  <tr>
                    <th className="table-header-cell text-center">Mặt hàng</th>
                    <th className="table-header-cell text-center import-manual-col-qty">SL</th>
                    <th className="table-header-cell text-center import-po-col-unit">ĐVT</th>
                    <th
                      className="table-header-cell text-center"
                      title={isFactoryIssue ? 'Tồn khả dụng tại Kho Nhà máy' : 'Tồn thực tế - dự kiến xuất/chuyển'}
                    >
                      {isFactoryIssue ? 'Khả dụng NM' : 'Tồn TT'}
                    </th>
                    {isFactoryIssue && canViewPrices ? (
                      <th className="table-header-cell text-right">Giá vốn NM</th>
                    ) : null}
                    <th className="table-header-cell text-center">Công đoạn (tùy chọn)</th>
                    <th className="table-header-cell text-center import-manual-col-action" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const maxQty = it.materialCode
                      ? (isFactoryIssue
                          ? availableFactoryQty(factoryStock, it.materialCode, items, idx)
                          : availableReturnQty(projectInventory, it.materialCode, items, idx))
                      : undefined;
                    const fStock = isFactoryIssue && it.materialCode
                      ? factoryStockRow(factoryStock, it.materialCode)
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
                              const next = [...items];
                              next[idx] = {
                                ...next[idx],
                                materialCode: code,
                                purchasePlanLineId: code !== it.materialCode ? null : next[idx].purchasePlanLineId,
                              };
                              onItemsChange(next);
                            }}
                            materials={stockMaterials}
                            placeholder="- Vật tư -"
                          />
                          {isFactoryIssue && it.materialCode ? (
                            <span className="inline-block mt-1 text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
                              {it.purchasePlanLineId ? 'Theo KHMH' : 'Ngoài KHMH'}
                            </span>
                          ) : null}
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
                        {isFactoryIssue && canViewPrices ? (
                          <td className="table-cell text-right tabular-nums">
                            {fStock && fStock.wac3Price > 0 ? formatCurrencyFull(fStock.wac3Price) : '—'}
                          </td>
                        ) : null}
                        <td className="table-cell">
                          <input
                            className="form-input text-xs"
                            placeholder="VD: Móng, Thân..."
                            value={it.constructionPhase}
                            onChange={e => {
                              const next = [...items];
                              next[idx] = { ...next[idx], constructionPhase: e.target.value };
                              onItemsChange(next);
                            }}
                          />
                        </td>
                        <td className="table-cell text-center import-manual-col-action">
                          <div className="import-cell-placeholder import-cell-placeholder--center">
                            {items.length > 1 && (
                              <button
                                type="button"
                                className="p-1 text-[var(--md-error)] opacity-80 hover:opacity-100"
                                aria-label="Xóa dòng"
                                onClick={() => onItemsChange(items.filter((_, i) => i !== idx))}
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
