import { Plus, Trash2 } from 'lucide-react';
import type { Material } from '../../../types';
import type {
  FactoryProjectPlanLineApiDto,
  FactoryStockItemApiDto,
} from '../../../types/api/purchasingApi';
import type {
  CompanyStockAvailabilityApiDto,
  WarehouseProjectApiDto,
  WarehouseProjectInventoryApiDto,
} from '../../../types/wms';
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
  availableGeneralQty,
  availableReturnQty,
  EXPORT_PURPOSE_OPTIONS,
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
  generalAvailability?: CompanyStockAvailabilityApiDto[];
  factoryProjectPlanLines?: FactoryProjectPlanLineApiDto[];
  factoryPlanLinesLoading?: boolean;
  canViewPrices?: boolean;
  transferMode: TransferMode;
  onTransferModeChange: (mode: TransferMode) => void;
  exportPurpose?: string;
  onExportPurposeChange?: (purpose: string) => void;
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
  generalAvailability = [],
  factoryProjectPlanLines = [],
  factoryPlanLinesLoading = false,
  canViewPrices = false,
  transferMode,
  onTransferModeChange,
  exportPurpose = '',
  onExportPurposeChange,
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
  const isGeneralIssue = transferMode === 'general-issue';
  const isCompanyIssue = isFactoryIssue || isGeneralIssue;
  const resetItems = () => onItemsChange([{ ...emptyQtyPhaseLine }]);
  const submitBlocked =
    (isCompanyIssue
      ? isProjectFrozen(frozenByProjectCode, toProjectCode)
      : isProjectFrozen(frozenByProjectCode, projectCode)
        || (transferMode === 'cross-project' && isProjectFrozen(frozenByProjectCode, toProjectCode)));

  const itemsReadyForDetails = isCompanyIssue ? Boolean(toProjectCode) : Boolean(projectCode);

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
    const scopeAvail = planLine.availableQty ?? planLine.factoryAvailableQty ?? 0;
    const remainingOrderable =
      planLine.remainingOrderableQty > 0
        ? planLine.remainingOrderableQty
        : Math.max(
            1,
            planLine.plannedQty - planLine.orderedQty - planLine.factoryIssuedQty - (planLine.generalIssuedQty ?? 0),
          );
    const defaultQty = Math.max(1, Math.min(scopeAvail || 1, remainingOrderable));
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

  const modalTitle = editVoucher
    ? `Sửa phiếu chuyển — ${editVoucher.code}`
    : isFactoryIssue
      ? `Xuất ${FACTORY_WAREHOUSE_LABEL} → Dự án`
      : isGeneralIssue
        ? `${GENERAL_WAREHOUSE_LABEL} → Kho dự án`
        : 'Tạo phiếu chuyển kho dự án';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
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
      <div className="space-y-4 modal-form-bordered [overflow-anchor:none]">
        {/* Segmented Pill Switcher — 5 transfer modes */}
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
              onExportPurposeChange?.('');
              resetItems();
            }}
          >
            Hoàn trả {GENERAL_WAREHOUSE_LABEL}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={transferMode === 'return-factory'}
            className={pillClass(transferMode === 'return-factory')}
            onClick={() => {
              onTransferModeChange('return-factory');
              onToProjectCodeChange('');
              onExportPurposeChange?.('');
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
              onExportPurposeChange?.('');
              resetItems();
            }}
          >
            Chuyển sang Kho dự án khác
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
            Xuất {FACTORY_WAREHOUSE_LABEL} → Dự án
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={transferMode === 'general-issue'}
            className={pillClass(transferMode === 'general-issue')}
            onClick={() => {
              onTransferModeChange('general-issue');
              onProjectCodeChange('');
              onExportPurposeChange?.('');
              resetItems();
            }}
          >
            {GENERAL_WAREHOUSE_LABEL} → Kho dự án
          </button>
        </div>

        {isCompanyIssue ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Kho nguồn">
              <input
                className="form-input bg-[var(--md-surface-variant)]"
                value={isFactoryIssue ? FACTORY_WAREHOUSE_FULL_LABEL : GENERAL_WAREHOUSE_LABEL}
                readOnly
                disabled
              />
            </FormField>
            <FormField label={isFactoryIssue ? 'Dự án thụ hưởng' : 'Kho dự án đích'} required error={errors?.toProjectCode}>
              <ProjectWarehouseSelect
                projects={targetProjects}
                frozenByProjectCode={frozenByProjectCode}
                value={toProjectCode}
                onChange={code => {
                  onToProjectCodeChange(code);
                  resetItems();
                }}
                placeholder={isFactoryIssue ? '— Chọn dự án thụ hưởng —' : '— Chọn kho dự án đích —'}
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
              Mục đích xuất <span className="text-[var(--md-error)]">*</span>
            </div>
            {/* Segmented Pill Switcher — Export Purpose */}
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Mục đích xuất"
            >
              {EXPORT_PURPOSE_OPTIONS.map(opt => {
                const active = exportPurpose === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={pillClass(active)}
                    onClick={() => onExportPurposeChange?.(opt.value)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {errors?.exportPurpose ? (
              <p className="text-xs text-[var(--md-error)]" role="alert">
                {errors.exportPurpose}
              </p>
            ) : null}
            <p className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
              Xuất thẳng 1 bước từ {FACTORY_WAREHOUSE_LABEL} cho Dự án (không qua sổ tồn Kho dự án). Bắt buộc chọn mục đích xuất (CHẾ TẠO / LẮP ĐẶT) và hạch toán chi phí dự án theo giá nhập gần nhất.
            </p>
          </div>
        ) : isGeneralIssue ? (
          <p className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
            Chuyển từ {GENERAL_WAREHOUSE_LABEL} vào Kho dự án đích. Chọn dòng KHMH / MHPS để tự động đối trừ SL đặt NCC, hoặc thêm vật tư ngoài KHMH.
          </p>
        ) : null}

        <FormField label="Ghi chú">
          <textarea className="form-input" rows={2} value={note} onChange={e => onNoteChange(e.target.value)} />
        </FormField>

        {isCompanyIssue && toProjectCode ? (
          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold uppercase text-[var(--md-on-surface-variant)]">
                Chọn nhanh từ KHMH / MHPS đã duyệt của kho dự án ({factoryProjectPlanLines.length})
              </div>
              {factoryPlanLinesLoading ? (
                <span className="text-xs text-[var(--md-on-surface-variant)]">Đang tải KHMH / MHPS…</span>
              ) : null}
            </div>
            {!factoryPlanLinesLoading && factoryProjectPlanLines.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Dự án chưa có dòng KHMH / MHPS vật tư đã duyệt còn số lượng khả dụng. Bạn vẫn có thể thêm vật tư phát sinh bên dưới.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto overflow-x-auto table-scroll rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                <table className="form-table text-xs w-full">
                  <thead>
                    <tr>
                      <th className="table-header-cell text-center w-10">Chọn</th>
                      <th className="table-header-cell text-center whitespace-nowrap">Loại</th>
                      <th className="table-header-cell text-left whitespace-nowrap">Mã KHMH/MHPS</th>
                      <th className="table-header-cell text-left whitespace-nowrap">Mã VT</th>
                      <th className="table-header-cell text-left">Tên vật tư</th>
                      <th className="table-header-cell text-center">ĐVT</th>
                      <th className="table-header-cell text-right whitespace-nowrap">KH</th>
                      <th className="table-header-cell text-right whitespace-nowrap">
                        {isFactoryIssue ? 'Đã cấp VT phụ' : 'Đã cấp Kho tồn'}
                      </th>
                      <th className="table-header-cell text-right whitespace-nowrap">
                        {isFactoryIssue ? 'Khả dụng VT phụ' : 'Khả dụng Kho tồn'}
                      </th>
                      {canViewPrices ? (
                        <th className="table-header-cell text-right whitespace-nowrap">
                          {isFactoryIssue ? 'Giá nhập gần nhất' : 'Đơn giá chuyển'}
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {factoryProjectPlanLines.map(pl => {
                      const checked = selectedPlanLineIds.has(pl.planLineId);
                      const availQty = pl.availableQty ?? pl.factoryAvailableQty ?? 0;
                      const issuedQty = isFactoryIssue ? pl.factoryIssuedQty : (pl.generalIssuedQty ?? 0);
                      const unitPrice = pl.unitPrice ?? pl.factoryLatestPrice ?? 0;
                      const isAdhoc = (pl.planKind ?? '').toLowerCase() === 'adhoc';
                      const disabledLine = availQty <= 0 && !checked;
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
                          <td className="table-cell text-center whitespace-nowrap">
                            <span
                              className={`pur-erp__pill whitespace-nowrap ${
                                isAdhoc ? 'pur-erp__pill--warn' : 'pur-erp__pill--info'
                              }`}
                            >
                              {isAdhoc ? 'MHPS' : 'KHMH'}
                            </span>
                          </td>
                          <td className="table-cell font-mono whitespace-nowrap">{pl.planCode}</td>
                          <td className="table-cell font-mono font-semibold whitespace-nowrap">{pl.materialCode}</td>
                          <td className="table-cell">{pl.productName}</td>
                          <td className="table-cell text-center">{pl.unit}</td>
                          <td className="table-cell text-right tabular-nums">{fmtStockQty(pl.plannedQty)}</td>
                          <td className="table-cell text-right tabular-nums">{fmtStockQty(issuedQty)}</td>
                          <td className="table-cell text-right font-semibold tabular-nums text-[var(--md-success)]">
                            {fmtStockQty(availQty)}
                          </td>
                          {canViewPrices ? (
                            <td className="table-cell text-right tabular-nums whitespace-nowrap">
                              {unitPrice > 0 ? formatCurrencyFull(unitPrice) : '—'}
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
              <Plus size={12} /> {isCompanyIssue ? 'Thêm vật tư phát sinh (ngoài KHMH)' : 'Thêm vật tư'}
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
                ? 'Chọn dự án thụ hưởng trước khi thêm vật tư.'
                : isCompanyIssue
                  ? 'Chọn kho dự án đích trước khi thêm vật tư.'
                  : 'Chọn kho dự án trước khi thêm vật tư.'}
            </p>
          ) : (
            <div className="overflow-x-auto table-scroll">
              <table
                className={`form-table import-items-table import-items-table--transfer import-items-table--manual text-xs${
                  isFactoryIssue && canViewPrices ? ' import-items-table--transfer-priced' : ''
                }`}
              >
                <thead>
                  <tr>
                    <th className="table-header-cell text-center">Mặt hàng</th>
                    <th className="table-header-cell text-center import-manual-col-qty">SL</th>
                    <th className="table-header-cell text-center import-po-col-unit">ĐVT</th>
                    <th
                      className="table-header-cell text-center whitespace-nowrap import-transfer-col-avail"
                      title={
                        isFactoryIssue
                          ? `Tồn khả dụng tại ${FACTORY_WAREHOUSE_LABEL}`
                          : isGeneralIssue
                            ? `Tồn khả dụng tại ${GENERAL_WAREHOUSE_LABEL}`
                            : 'Tồn thực tế - dự kiến xuất/chuyển'
                      }
                    >
                      {isFactoryIssue
                        ? 'Khả dụng Kho VT phụ'
                        : isGeneralIssue
                          ? 'Khả dụng Kho tồn'
                          : 'Tồn TT'}
                    </th>
                    {isFactoryIssue && canViewPrices ? (
                      <th className="table-header-cell text-right whitespace-nowrap import-transfer-col-price">Giá nhập gần nhất</th>
                    ) : null}
                    <th className="table-header-cell text-center whitespace-nowrap import-transfer-col-phase">Công đoạn (tùy chọn)</th>
                    <th className="table-header-cell text-center import-manual-col-action" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const maxQty = it.materialCode
                      ? (isFactoryIssue
                          ? availableFactoryQty(factoryStock, it.materialCode, items, idx)
                          : isGeneralIssue
                            ? availableGeneralQty(generalAvailability, it.materialCode, items, idx)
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
                          {isCompanyIssue && it.materialCode ? (
                            <span className="inline-block mt-1 text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
                              {it.purchasePlanLineId ? 'Theo KHMH / MHPS' : 'Ngoài KHMH'}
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
                        <td className="table-cell text-center tabular-nums font-semibold import-transfer-col-avail">
                          <div className="import-cell-placeholder import-cell-placeholder--center font-semibold">
                            {it.materialCode ? fmtStockQty(maxQty ?? 0) : '-'}
                          </div>
                        </td>
                        {isFactoryIssue && canViewPrices ? (
                          <td className="table-cell text-right tabular-nums whitespace-nowrap import-transfer-col-price">
                            {fStock && fStock.latestPrice > 0 ? formatCurrencyFull(fStock.latestPrice) : '—'}
                          </td>
                        ) : null}
                        <td className="table-cell import-transfer-col-phase">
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
