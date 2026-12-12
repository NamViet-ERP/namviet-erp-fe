import {
  Banknote,
  Building2,
  CalendarDays,
  ClipboardList,
  FileText,
  FolderKanban,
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
} from '../../../types/api/purchasingApi';
import { amountToVietnameseWords } from '../../../utils/amountToVietnameseWords';
import { formatCurrency, formatCurrencyFull, formatCurrencyInput } from '../../../utils/formatCurrency';
import PurchasePaymentStageBanners from './PurchasePaymentStageBanners';
import type { CannotCreateReason } from './usePurchasePaymentDetail';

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
  vatPercent: number | null;
  vatAmountInput: string;
  vatAmountNum: number;
  vatCustomMode: boolean;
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
  vatPercent,
  vatAmountInput,
  vatAmountNum,
  vatCustomMode,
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

          <FormField label="Tiền hàng đợt (trước VAT)" className="pur-dntt__ff">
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
            </div>
          ) : (
            <div className="pur-dntt__grid2">
              <FormField label="Thuế suất VAT" className="pur-dntt__ff">
                <input
                  className="form-input form-input-md tabular-nums"
                  readOnly
                  value={payment?.vatPercent != null ? `${payment.vatPercent}%` : '—'}
                  aria-label="Thuế suất VAT"
                />
              </FormField>
              <FormField label="Tiền VAT" className="pur-dntt__ff">
                <input
                  className="form-input form-input-md tabular-nums"
                  readOnly
                  value={formatCurrencyFull(Math.round(vatAmountNum))}
                  aria-label="Tiền VAT"
                />
              </FormField>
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
