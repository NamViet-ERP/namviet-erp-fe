import {
  Banknote,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  FolderKanban,
  RotateCcw,
  ShoppingCart,
} from 'lucide-react';
import HrmDatePicker from '../../../components/hr/HrmDatePicker';
import PoAutocomplete from '../../../components/purchasing/PoAutocomplete';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import FormField from '../../../components/ui/FormField';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { formatDateCell } from '../../../lib/hrm/formatters';
import type {
  PurchaseOrderApiDto,
  PurchaseOrderDetailApiDto,
  PurchasePaymentApiDto,
  PurchasePaymentNextStageApiDto,
  PurchasePaymentVatScope,
} from '../../../types/api/purchasingApi';
import { amountToVietnameseWords } from '../../../utils/amountToVietnameseWords';
import { formatCurrency, formatCurrencyFull, formatCurrencyInput } from '../../../utils/formatCurrency';
import PurchasePaymentStageBanners from './PurchasePaymentStageBanners';
import type { CannotCreateReason, StageVatStatus } from './usePurchasePaymentDetail';
import type { VatLineRow, VatRateGroup } from './vatCalculation';

const VAT_PRESETS = [0, 5, 8, 10] as const;

interface PurchasePaymentEditorCardProps {
  isCreate: boolean;
  poCode: string;
  onPoChange: (next: string) => void;
  orders: PurchaseOrderApiDto[];
  hasPoContext: boolean;
  order?: PurchaseOrderDetailApiDto;
  payment?: PurchasePaymentApiDto;
  nextStage?: PurchasePaymentNextStageApiDto | null;
  nextStageLoading: boolean;
  docsGateBlocked: boolean;
  missingDocTypes: string[];
  poHasNoApprovedImport: boolean;
  cannotCreateReason: CannotCreateReason | null;
  onViewPayment: (code: string) => void;
  invoiceNo: string;
  onInvoiceNoChange: (v: string) => void;
  dueDate: string;
  onDueDateChange: (v: string) => void;
  amount: string;
  amountNum: number;
  preVatAmountNum: number;
  vatBaseAmountNum?: number;
  vatPercent: number | null;
  vatAmountInput: string;
  vatAmountNum: number;
  vatCustomMode: boolean;
  vatScope: PurchasePaymentVatScope;
  selectedVatStages: number[];
  customVatBasePercentInput: string;
  stageVatStatuses: StageVatStatus[];
  vatLinesExpanded: boolean;
  vatLineRows: VatLineRow[];
  vatGroups: VatRateGroup[];
  onToggleVatLinesExpanded: () => void;
  onVatScopeChange: (scope: PurchasePaymentVatScope) => void;
  onToggleVatStage: (stageNumber: number) => void;
  onCustomVatBasePercentChange: (raw: string) => void;
  onLineVatOverrideChange: (poItemId: number, rate: number | null) => void;
  onSelectVatPreset: (preset: number | 'custom') => void;
  onVatPercentChange: (raw: string) => void;
  onVatAmountChange: (raw: string) => void;
  note: string;
  onNoteChange: (v: string) => void;
  orderError: unknown;
  isOrderError: boolean;
  isOrderFetching: boolean;
}

export default function PurchasePaymentEditorCard({
  isCreate,
  poCode,
  onPoChange,
  orders,
  hasPoContext,
  order,
  payment,
  nextStage,
  nextStageLoading,
  docsGateBlocked,
  missingDocTypes,
  poHasNoApprovedImport,
  cannotCreateReason,
  onViewPayment,
  invoiceNo,
  onInvoiceNoChange,
  dueDate,
  onDueDateChange,
  amount,
  amountNum,
  preVatAmountNum,
  vatBaseAmountNum,
  vatPercent,
  vatAmountInput,
  vatAmountNum,
  vatCustomMode,
  vatScope,
  selectedVatStages,
  customVatBasePercentInput,
  stageVatStatuses,
  vatLinesExpanded,
  vatLineRows,
  vatGroups,
  onToggleVatLinesExpanded,
  onVatScopeChange,
  onToggleVatStage,
  onCustomVatBasePercentChange,
  onLineVatOverrideChange,
  onSelectVatPreset,
  onVatPercentChange,
  onVatAmountChange,
  note,
  onNoteChange,
  orderError,
  isOrderError,
  isOrderFetching,
}: PurchasePaymentEditorCardProps) {
  return (
    <aside className="pur-dntt__editor no-print">
      <section className="pur-dntt__card" aria-label="Thông tin đề nghị">
        <header className="pur-dntt__card-head">
          <div className="pur-dntt__card-head-main">
            <span className="pur-dntt__card-icon" aria-hidden>
              <ClipboardList size={16} strokeWidth={1.75} />
            </span>
            <div>
              <h2>Thông tin đề nghị</h2>
              <p>Chi nhà cung cấp theo đơn hàng PO</p>
            </div>
          </div>
          <span className="pur-dntt__chip">Mẫu 05-TT</span>
        </header>

        <div className="pur-dntt__card-body">
          <FormField label="Đơn hàng PO" required className="pur-dntt__ff">
            <PoAutocomplete
              value={poCode}
              onChange={onPoChange}
              orders={orders}
              disabled={!isCreate}
              placeholder="Tìm mã PO, NCC hoặc KHMH…"
            />
          </FormField>

          {hasPoContext ? (
            <div className="pur-dntt__po-card" aria-label="Tóm tắt PO">
              <div className="pur-dntt__po-tile">
                <Building2 size={14} strokeWidth={1.75} aria-hidden />
                <div>
                  <span>Nhà cung cấp</span>
                  <strong>{order?.supplierName || payment?.supplierName || '—'}</strong>
                </div>
              </div>
              <div className="pur-dntt__po-tile">
                <FolderKanban size={14} strokeWidth={1.75} aria-hidden />
                <div>
                  <span>KHMH</span>
                  <strong>{order?.planCode || '—'}</strong>
                </div>
              </div>
              <div className="pur-dntt__po-tile">
                <ShoppingCart size={14} strokeWidth={1.75} aria-hidden />
                <div>
                  <span>Dự án</span>
                  <strong>
                    {formatProjectNameWithCode(order?.projectCode, order?.projectName)}
                  </strong>
                </div>
              </div>
              <div className="pur-dntt__po-tile pur-dntt__po-tile--money">
                <Banknote size={14} strokeWidth={1.75} aria-hidden />
                <div>
                  <span>Tổng PO</span>
                  <strong>{formatCurrencyFull(order?.totalAmount ?? payment?.amount)}</strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="pur-dntt__empty-po" role="status">
              <FileText size={18} strokeWidth={1.75} aria-hidden />
              <div>
                <strong>Chưa chọn đơn hàng</strong>
                <p>Chọn PO để tự điền NCC, số tiền và nội dung trên giấy.</p>
              </div>
            </div>
          )}

          <PurchasePaymentStageBanners
            isCreate={isCreate}
            poCode={poCode}
            order={order}
            payment={payment}
            nextStage={nextStage}
            nextStageLoading={nextStageLoading}
            docsGateBlocked={docsGateBlocked}
            missingDocTypes={missingDocTypes}
            poHasNoApprovedImport={poHasNoApprovedImport}
            cannotCreateReason={cannotCreateReason}
            onViewPayment={onViewPayment}
          />

          <div className="pur-dntt__grid2">
            <FormField label="Số hóa đơn NCC" className="pur-dntt__ff">
              <input
                className="form-input form-input-md"
                value={invoiceNo}
                readOnly={!isCreate}
                onChange={e => onInvoiceNoChange(e.target.value)}
                placeholder="VD: HD-2607-012"
                aria-label="Số hóa đơn NCC"
              />
            </FormField>
            <FormField label="Hạn thanh toán" required className="pur-dntt__ff">
              {isCreate ? (
                <HrmDatePicker value={dueDate} onChange={onDueDateChange} placeholder="dd/mm/yyyy" />
              ) : (
                <div className="pur-dntt__readonly">
                  <CalendarDays size={14} strokeWidth={1.75} aria-hidden />
                  <input className="form-input form-input-md" readOnly value={formatDateCell(dueDate)} />
                </div>
              )}
            </FormField>
          </div>

          <FormField
            label="Tiền hàng đợt này (trước VAT)"
            className="pur-dntt__ff"
          >
            <div className="pur-dntt__amount-wrap">
              <Banknote size={15} strokeWidth={1.75} className="pur-dntt__amount-icon" aria-hidden />
              <input
                className="form-input form-input-md pur-dntt__amount tabular-nums"
                value={preVatAmountNum > 0 ? formatCurrencyInput(Math.round(preVatAmountNum)) : ''}
                readOnly
                placeholder="0"
                aria-label="Tiền hàng đợt (trước VAT)"
              />
              <span className="pur-dntt__amount-suffix">VNĐ</span>
            </div>
          </FormField>

          {isCreate ? (
            <div className="pur-dntt__ff space-y-2.5 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--md-on-surface)]">Thuế GTGT (VAT)</span>
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn thuế suất VAT">
                  {VAT_PRESETS.map(preset => {
                    const active = !vatCustomMode && vatPercent === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onSelectVatPreset(preset)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                            : 'bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] border border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container-high)]'
                        }`}
                        aria-pressed={active}
                      >
                        {preset}%
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => onSelectVatPreset('custom')}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      vatCustomMode
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] border border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container-high)]'
                    }`}
                    aria-pressed={vatCustomMode}
                  >
                    Tự nhập
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">Phạm vi tính VAT</span>
                <div
                  className="inline-flex items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-0.5"
                  role="group"
                  aria-label="Phạm vi tính VAT"
                >
                  <button
                    type="button"
                    onClick={() => onVatScopeChange('stage')}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      vatScope === 'stage'
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                    aria-pressed={vatScope === 'stage'}
                  >
                    Đợt này
                  </button>
                  <button
                    type="button"
                    onClick={() => onVatScopeChange('custom')}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      vatScope === 'custom'
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                    aria-pressed={vatScope === 'custom'}
                  >
                    Gộp đợt
                  </button>
                  <button
                    type="button"
                    onClick={() => onVatScopeChange('full_po')}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      vatScope === 'full_po'
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                    aria-pressed={vatScope === 'full_po'}
                  >
                    Toàn bộ PO
                  </button>
                </div>
              </div>

              {vatScope !== 'stage' ? (
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--md-on-surface-variant)]">
                  <span className="whitespace-nowrap">
                    Tiền hàng tính VAT ({vatScope === 'full_po' ? 'Toàn bộ PO' : `${customVatBasePercentInput || 0}% PO`})
                  </span>
                  <span className="font-medium text-[var(--md-on-surface)] tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(vatBaseAmountNum ?? preVatAmountNum)}
                  </span>
                </div>
              ) : null}

              {vatScope === 'custom' && stageVatStatuses.length >= 2 ? (() => {
                const selectedStageObjects = stageVatStatuses.filter(s =>
                  selectedVatStages.includes(s.stageNumber),
                );
                const selectedStagesTotalPct = Math.round(
                  selectedStageObjects.reduce((sum, s) => sum + s.percent, 0) * 100,
                ) / 100;
                const parsedCustomPct = Number(customVatBasePercentInput);
                const safeCustomPct = Number.isFinite(parsedCustomPct) && parsedCustomPct >= 0
                  ? Math.min(100, parsedCustomPct)
                  : 0;
                const customBaseAmountVnd = Math.round(
                  ((order?.totalAmount ?? 0) * safeCustomPct) / 100,
                );
                return (
                  <div className="space-y-2 rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5">
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn các đợt gộp VAT">
                      {stageVatStatuses.map(st => {
                        const selected = selectedVatStages.includes(st.stageNumber);
                        if (st.hasPaidVat && !st.isCurrent) {
                          return (
                            <button
                              key={st.stageNumber}
                              type="button"
                              disabled
                              className="px-2 py-1 rounded-full text-xs font-medium bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] opacity-60 cursor-not-allowed whitespace-nowrap"
                            >
                              Đợt {st.stageNumber} · {st.percent}% (Đã tính VAT)
                            </button>
                          );
                        }
                        if (st.isFuture) {
                          return (
                            <button
                              key={st.stageNumber}
                              type="button"
                              disabled
                              className="px-2 py-1 rounded-full text-xs font-medium bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] opacity-60 cursor-not-allowed whitespace-nowrap"
                            >
                              Đợt {st.stageNumber} · {st.percent}% (Chưa đến)
                            </button>
                          );
                        }
                        if (st.isCurrent) {
                          return (
                            <button
                              key={st.stageNumber}
                              type="button"
                              disabled
                              aria-pressed="true"
                              className="px-2.5 py-1 rounded-full text-xs bg-[var(--md-primary)] text-[var(--md-on-primary)] border border-[var(--md-primary)] font-semibold cursor-default whitespace-nowrap"
                            >
                              ✓ Đợt {st.stageNumber} · {st.percent}% (Đợt này)
                            </button>
                          );
                        }
                        const label = `Đợt ${st.stageNumber} · ${st.percent}% (0% VAT)`;
                        return (
                          <button
                            key={st.stageNumber}
                            type="button"
                            onClick={() => onToggleVatStage(st.stageNumber)}
                            aria-pressed={selected}
                            className={`px-2.5 py-1 rounded-full text-xs transition-colors whitespace-nowrap ${
                              selected
                                ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] border border-[var(--md-primary)] font-semibold'
                                : 'bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] border border-[var(--md-outline-variant)] font-medium hover:bg-[var(--md-surface-container-high)]'
                            }`}
                          >
                            {selected ? `✓ ${label}` : label}
                          </button>
                        );
                      })}
                    </div>
                    {selectedStageObjects.length > 0 ? (
                      <p className="text-xs text-[var(--md-on-surface-variant)]">
                        Đang tính VAT cho:{' '}
                        <span className="font-medium text-[var(--md-on-surface)]">
                          {selectedStageObjects.map(s => `Đợt ${s.stageNumber} (${s.percent}%)`).join(' + ')}
                          {' = '}
                          {selectedStagesTotalPct}% PO
                        </span>
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="custom-vat-base-percent"
                        className="text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap"
                      >
                        Tính VAT trên (% giá trị PO)
                      </label>
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <input
                          id="custom-vat-base-percent"
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          className="form-input form-input-sm !w-20 text-right tabular-nums shrink-0"
                          style={{ width: '5.25rem' }}
                          value={customVatBasePercentInput}
                          onChange={e => onCustomVatBasePercentChange(e.target.value)}
                          aria-label="Tính VAT trên (% giá trị PO)"
                        />
                        <span className="text-xs text-[var(--md-on-surface-variant)]">%</span>
                        <span className="text-xs font-medium text-[var(--md-on-surface)] tabular-nums whitespace-nowrap">
                          = {formatCurrencyFull(customBaseAmountVnd)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })() : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Thuế suất VAT (%)">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    className="form-input form-input-md tabular-nums"
                    value={vatPercent ?? ''}
                    onChange={e => onVatPercentChange(e.target.value)}
                    placeholder="VD: 8 hoặc 10"
                    aria-label="Thuế suất VAT (%)"
                  />
                </FormField>
                <FormField label="Tiền VAT (đ)">
                  <CurrencyInput
                    value={vatAmountInput}
                    onChange={raw => onVatAmountChange(raw)}
                    allowDecimals={false}
                    placeholder="0"
                    suffix="đ"
                    ariaLabel="Tiền VAT"
                  />
                </FormField>
              </div>

              {vatLineRows.length > 0 ? (() => {
                const overriddenCount = vatLineRows.filter(r => r.isOverridden).length;
                return (
                <div className="pt-1 border-t border-[var(--md-outline-variant)]">
                  <button
                    type="button"
                    onClick={onToggleVatLinesExpanded}
                    aria-expanded={vatLinesExpanded}
                    className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs font-medium text-[var(--md-primary)] hover:underline"
                  >
                    <span>
                      {overriddenCount > 0
                        ? `Phân bổ VAT riêng theo từng vật tư (Đang chỉnh riêng ${overriddenCount}/${vatLineRows.length} dòng)`
                        : `Phân bổ VAT riêng theo từng vật tư (${vatLineRows.length} dòng đang theo ${vatPercent ?? 0}%)`}
                    </span>
                    {vatLinesExpanded ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
                  </button>

                  {vatLinesExpanded ? (
                    <div className="mt-2 max-h-60 overflow-y-auto rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                      <table className="w-full text-xs">
                        <thead className="sticky top-0 bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]">
                          <tr>
                            <th className="px-2.5 py-1.5 text-left font-medium">Vật tư</th>
                            <th className="px-2.5 py-1.5 text-right font-medium whitespace-nowrap">Trước VAT</th>
                            <th className="px-2.5 py-1.5 text-right font-medium whitespace-nowrap">VAT %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--md-outline-variant)]">
                          {vatLineRows.map(row => (
                            <tr key={row.poItemId}>
                              <td className="px-2.5 py-1.5">
                                <div className="font-medium text-[var(--md-on-surface)]">{row.materialName}</div>
                                {row.materialCode ? (
                                  <div className="text-xs text-[var(--md-on-surface-variant)]">{row.materialCode}</div>
                                ) : null}
                              </td>
                              <td className="px-2.5 py-1.5 text-right tabular-nums whitespace-nowrap text-[var(--md-on-surface)]">
                                {formatCurrencyFull(row.baseAmount)}
                              </td>
                              <td className="px-2.5 py-1.5 text-right">
                                {row.isOverridden ? (
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <span className="px-1.5 py-0.5 rounded-full text-xs font-medium bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] whitespace-nowrap">
                                      Riêng
                                    </span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step="0.1"
                                      value={row.vatRate}
                                      onChange={e => {
                                        const val = e.target.value.trim();
                                        if (val === '') return;
                                        const num = Number(val);
                                        if (Number.isFinite(num)) {
                                          onLineVatOverrideChange(row.poItemId, num);
                                        }
                                      }}
                                      aria-label={`VAT % cho ${row.materialName}`}
                                      className="w-14 rounded border border-[var(--md-outline)] bg-[var(--md-surface)] px-1.5 py-0.5 text-right text-xs tabular-nums"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onLineVatOverrideChange(row.poItemId, null)}
                                      title="Theo phiếu"
                                      aria-label={`Đặt lại VAT mặc định cho ${row.materialName}`}
                                      className="p-0.5 rounded text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)]"
                                    >
                                      <RotateCcw size={12} aria-hidden />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onLineVatOverrideChange(row.poItemId, vatPercent ?? 0)}
                                    className="px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] whitespace-nowrap"
                                  >
                                    Theo phiếu ({vatPercent ?? 0}%)
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
                );
              })() : null}
            </div>
          ) : (
            <div className="pur-dntt__ff space-y-2">
              <div className="pur-dntt__grid2">
                <FormField label="Thuế suất VAT">
                  <input
                    className="form-input form-input-md tabular-nums"
                    readOnly
                    value={
                      vatGroups.length > 1
                        ? 'Nhiều mức'
                        : payment?.vatPercent != null
                          ? `${payment.vatPercent}%`
                          : '—'
                    }
                    aria-label="Thuế suất VAT"
                  />
                </FormField>
                <FormField label="Tiền VAT">
                  <input
                    className="form-input form-input-md tabular-nums"
                    readOnly
                    value={formatCurrencyFull(Math.round(vatAmountNum))}
                    aria-label="Tiền VAT"
                  />
                </FormField>
              </div>
              {payment?.vatScope === 'custom' && payment.vatBasePercent != null ? (
                <div className="flex items-center justify-between text-xs rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-1.5">
                  <span className="text-[var(--md-on-surface-variant)] whitespace-nowrap">Phạm vi tính VAT</span>
                  <span className="font-medium text-[var(--md-primary)] whitespace-nowrap">
                    Gộp {payment.vatBasePercent}% PO
                  </span>
                </div>
              ) : null}
              {vatGroups.length > 1 ? (
                <div className="rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-2 space-y-1">
                  <div className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    Chi tiết theo thuế suất
                  </div>
                  {vatGroups.map(g => (
                    <div key={g.rate} className="flex items-center justify-between text-xs">
                      <span className="text-[var(--md-on-surface)] whitespace-nowrap">
                        VAT {g.rate}% ({g.count} dòng)
                      </span>
                      <span className="font-medium tabular-nums whitespace-nowrap">
                        {formatCurrencyFull(g.vatAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          <FormField label="Tổng đề nghị thanh toán (sau VAT)" className="pur-dntt__ff">
            <div className="pur-dntt__amount-wrap">
              <Banknote size={15} strokeWidth={1.75} className="pur-dntt__amount-icon" aria-hidden />
              <input
                className="form-input form-input-md pur-dntt__amount font-semibold tabular-nums"
                value={amountNum > 0 ? formatCurrencyInput(Math.round(amountNum)) : amount}
                readOnly
                placeholder={nextStage ? formatCurrency(Math.round(nextStage.amount)) : '0'}
                inputMode="decimal"
                aria-label="Số tiền đề nghị"
              />
              <span className="pur-dntt__amount-suffix">VNĐ</span>
            </div>
            {amountNum > 0 ? (
              <p className="pur-dntt__words-live">{amountToVietnameseWords(Math.round(amountNum))}</p>
            ) : isCreate && poCode && !nextStage ? (
              <p className="pur-dntt__words-live text-[var(--md-on-surface-variant)]">
                Chưa có đợt thanh toán khả dụng cho đơn hàng này
              </p>
            ) : null}
          </FormField>

          <FormField label="Nội dung / ghi chú trên giấy" className="pur-dntt__ff pur-dntt__ff--last">
            <textarea
              className="form-input form-input-md pur-dntt__note"
              rows={4}
              value={note}
              readOnly={!isCreate}
              onChange={e => onNoteChange(e.target.value)}
              placeholder="VD: Thanh toán đợt 1 theo hợp đồng…"
              aria-label="Nội dung ghi chú trên giấy"
            />
          </FormField>

          {poCode && isOrderError ? (
            <p className="pur-dntt__error">{getApiErrorMessage(orderError)}</p>
          ) : null}
          {poCode && isOrderFetching ? (
            <p className="pur-dntt__hint">Đang tải chi tiết PO…</p>
          ) : null}
        </div>
      </section>
    </aside>
  );
}
