import { Link } from 'react-router-dom';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import EmptyState from '../../../components/ui/EmptyState';
import QtyStepper from '../../../components/ui/QtyStepper';
import SelectField from '../../../components/ui/SelectField';
import TableSkeletonRows from '../../../components/ui/TableSkeletonRows';
import {
  lookupCompanyAvailability,
  type CompanyAvailabilityMap,
} from '../../../hooks/useCompanyAvailability';
import { useSupplierPriceSuggest } from '../../../hooks/useSupplierPriceBook';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import type { PurchasePlanLineApiDto } from '../../../types/api/purchasingApi';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import {
  computePoLineAmount,
  computeVatAmount,
  planKgPerUnitOf,
  planUnitPriceOf,
  unitPriceOf,
} from './poDetailHelpers';

const WARRANTY_ANCHOR_OPTIONS = [
  { value: 'delivery', label: 'Giao hàng' },
  { value: 'acceptance', label: 'Nghiệm thu' },
] as const;

function PoLinePriceBookHint({
  materialCode,
  supplierId,
  disabled,
  onApply,
}: {
  materialCode?: string | null;
  supplierId?: number;
  disabled: boolean;
  onApply: (unitPrice: number) => void;
}) {
  const code = materialCode?.trim() ?? '';
  const { data } = useSupplierPriceSuggest(code, supplierId, undefined, Boolean(code));
  const best = data?.find(entry => entry.status === 'Active') ?? data?.[0];
  if (!best) return null;

  return (
    <div className="mt-1 flex items-center justify-end gap-1.5 text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
      <span title={`Giá tham chiếu từ Sổ giá NCC (${best.supplierName || 'Tham chiếu chung'})`}>
        Sổ giá NCC: <strong className="font-mono text-[var(--md-primary)]">{formatCurrencyFull(best.unitPrice)}</strong>
      </span>
      {!disabled ? (
        <button
          type="button"
          className="px-1.5 py-0.5 rounded bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] hover:opacity-90 font-medium whitespace-nowrap"
          onClick={e => {
            e.stopPropagation();
            onApply(best.unitPrice);
          }}
        >
          Áp dụng
        </button>
      ) : null}
    </div>
  );
}

type Props = {
  planCode: string;
  planLoading: boolean;
  supplierName: string;
  supplierId?: number;
  canViewPriceBook?: boolean;
  availabilityByCode?: CompanyAvailabilityMap;
  supplierLines: PurchasePlanLineApiDto[];
  visibleSupplierLines: PurchasePlanLineApiDto[];
  productSearch: string;
  onProductSearchChange: (value: string) => void;
  selectedLineIds: number[];
  qtyByLine: Record<number, string>;
  onQtyChange: (updater: (prev: Record<number, string>) => Record<number, string>) => void;
  unitPriceByLine: Record<number, string>;
  onUnitPriceChange: (updater: (prev: Record<number, string>) => Record<number, string>) => void;
  vatPercentByLine?: Record<number, string>;
  onVatPercentChange?: (updater: (prev: Record<number, string>) => Record<number, string>) => void;
  warrantyMonthsByLine: Record<number, string>;
  onWarrantyMonthsChange: (updater: (prev: Record<number, string>) => Record<number, string>) => void;
  warrantyAnchorByLine: Record<number, string>;
  onWarrantyAnchorChange: (updater: (prev: Record<number, string>) => Record<number, string>) => void;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleLine: (id: number, checked: boolean) => void;
  onToggleSelectAllVisible: (checked: boolean) => void;
};

export function CreatePoLinePicker({
  planCode,
  planLoading,
  supplierName,
  supplierId,
  canViewPriceBook = false,
  availabilityByCode,
  supplierLines,
  visibleSupplierLines,
  productSearch,
  onProductSearchChange,
  selectedLineIds,
  qtyByLine,
  onQtyChange,
  unitPriceByLine,
  onUnitPriceChange,
  vatPercentByLine = {},
  onVatPercentChange,
  warrantyMonthsByLine,
  onWarrantyMonthsChange,
  warrantyAnchorByLine,
  onWarrantyAnchorChange,
  allVisibleSelected,
  someVisibleSelected,
  onToggleLine,
  onToggleSelectAllVisible,
}: Props) {
  const serviceLineCount = supplierLines.filter(
    l => l.lineType === 'service' || l.lineType === 'expense',
  ).length;

  return (
    <section className="pur-detail__card">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="purchasing-section-title mb-0">
            Mặt hàng & Dịch vụ {supplierName ? `- ${supplierName}` : ''}
          </h2>
          {supplierLines.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-[var(--md-surface-variant)] text-[var(--md-on-surface-variant)] font-medium">
                {supplierLines.length} dòng
              </span>
              {serviceLineCount > 0 && (
                <span className="pur-item-badge pur-item-badge--service">
                  {serviceLineCount} dịch vụ
                </span>
              )}
            </div>
          )}
        </div>
        {supplierLines.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <input
              className="form-input max-w-xs"
              value={productSearch}
              onChange={e => onProductSearchChange(e.target.value)}
              placeholder="Tìm tên hàng…"
              aria-label="Tìm tên hàng"
            />
          </div>
        ) : null}
      </div>
      {!planCode ? (
        <EmptyState message="Chọn mã kế hoạch mua hàng để xem mặt hàng." />
      ) : planLoading ? (
        <table className="pur-erp__table"><tbody><TableSkeletonRows rows={5} colSpan={4} /></tbody></table>
      ) : !supplierName ? (
        <EmptyState message="Chọn nhà cung cấp còn số lượng đặt được trên kế hoạch này." />
      ) : supplierLines.length === 0 ? (
        <EmptyState message="Nhà cung cấp này không còn số lượng đặt trên kế hoạch mua hàng (đã tạo PO hết hoặc không gắn dòng)." />
      ) : visibleSupplierLines.length === 0 ? (
        <EmptyState message="Không có mặt hàng khớp tìm kiếm." />
      ) : (
        <div className="pur-detail__table-wrap overflow-x-auto table-scroll">
          <table className="pur-erp__table pur-create-po-lines">
            <thead>
              <tr>
                <th className="pur-erp__th-check">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    ref={el => {
                      if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
                    }}
                    onChange={e => onToggleSelectAllVisible(e.target.checked)}
                    aria-label="Chọn tất cả mặt hàng"
                  />
                </th>
                <th>Hệ</th>
                <th>Danh mục</th>
                <th>Tên hàng</th>
                <th>Quy cách</th>
                <th className="whitespace-nowrap">Đơn vị tính</th>
                <th className="pur-erp__th-num whitespace-nowrap">Khả dụng Kho tồn</th>
                <th className="pur-erp__th-num whitespace-nowrap">Khả dụng Kho VT phụ</th>
                <th className="pur-erp__th-num whitespace-nowrap">Còn lại</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-qty whitespace-nowrap">Số lượng đặt</th>
                <th className="pur-erp__th-num whitespace-nowrap" title="Khối lượng trên 1 đơn vị tính (kg)">Khối lượng (kg)</th>
                <th className="pur-erp__th-num whitespace-nowrap" title="Đơn giá chọn nhà cung cấp / đề xuất theo kế hoạch">Đơn giá kế hoạch</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-amount whitespace-nowrap">Thành tiền kế hoạch</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-price whitespace-nowrap">Đơn giá PO</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-amount whitespace-nowrap">Thành tiền PO</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-vat whitespace-nowrap">VAT (%)</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-vat-amt whitespace-nowrap">Tiền VAT</th>
                <th className="pur-erp__th-num pur-create-po-lines__col-amount whitespace-nowrap">Tổng sau VAT</th>
                <th
                  className="pur-erp__th-num pur-create-po-lines__col-warranty whitespace-nowrap"
                  title="Số tháng bảo hành"
                >
                  Tháng bảo hành
                </th>
                <th
                  className="pur-create-po-lines__col-anchor whitespace-nowrap"
                  title="Thời điểm bắt đầu tính bảo hành: giao hàng hoặc nghiệm thu"
                >
                  Mốc bảo hành
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleSupplierLines.map(line => {
                const checked = selectedLineIds.includes(line.id);
                const badgeMod =
                  line.lineType === 'service'
                    ? 'pur-item-badge--service'
                    : line.lineType === 'expense'
                      ? 'pur-item-badge--expense'
                      : 'pur-item-badge--material';
                const badgeLabel =
                  line.lineType === 'service'
                    ? 'Dịch vụ'
                    : line.lineType === 'expense'
                      ? 'Chi phí'
                      : 'Vật tư';
                const planPrice = planUnitPriceOf(line);
                const planKg = planKgPerUnitOf(line);
                const rawPoPrice = unitPriceByLine[line.id] ?? String(unitPriceOf(line));
                const currentPoPrice = parseCurrencyInput(rawPoPrice);
                const qty = Number(String(qtyByLine[line.id] ?? '').replace(',', '.'));
                const planLineAmount = checked && Number.isFinite(qty) && qty >= 0
                  ? computePoLineAmount(qty, planPrice, planKg)
                  : null;
                const poLineAmount = checked && Number.isFinite(qty) && qty >= 0
                  ? computePoLineAmount(qty, currentPoPrice, planKg)
                  : null;
                const rawVatPct = checked ? (vatPercentByLine[line.id] ?? '0') : '0';
                const parsedVatPct = Number(String(rawVatPct).replace(',', '.'));
                const safeVatPct = Number.isFinite(parsedVatPct) && parsedVatPct >= 0 ? Math.min(100, parsedVatPct) : 0;
                const lineVatAmount = poLineAmount !== null
                  ? computeVatAmount(poLineAmount, safeVatPct)
                  : null;
                const lineTotalAfterVat = poLineAmount !== null && lineVatAmount !== null
                  ? Math.round((poLineAmount + lineVatAmount) * 100) / 100
                  : null;
                const priceDiff = currentPoPrice - planPrice;
                const hasPriceDiff = planPrice > 0 && Math.abs(priceDiff) >= 1;
                const priceDiffPct = planPrice > 0 ? (priceDiff / planPrice) * 100 : 0;
                const roundedPct = Math.round(priceDiffPct * 10) / 10;
                const formattedDiffPct = `${roundedPct > 0 ? '+' : '-'}${Math.abs(roundedPct).toLocaleString('vi-VN', {
                  minimumFractionDigits: Number.isInteger(roundedPct) ? 0 : 1,
                  maximumFractionDigits: 1,
                })}%`;
                const isMaterial = (line.lineType || 'material') === 'material';
                const avail = isMaterial
                  ? lookupCompanyAvailability(availabilityByCode, line.materialCode)
                  : undefined;
                const budgetHint =
                  line.budgetUnitPrice != null && Math.abs(line.budgetUnitPrice - planPrice) >= 1
                    ? `Dự toán: ${formatCurrencyFull(line.budgetUnitPrice)}`
                    : undefined;
                return (
                  <tr
                    key={line.id}
                    onClick={() => onToggleLine(line.id, !checked)}
                    {...getInteractiveRowProps(() => onToggleLine(line.id, !checked))}
                    className={
                      checked
                        ? 'is-selected cursor-pointer bg-[var(--tint-primary-soft)]'
                        : 'cursor-pointer'
                    }
                  >
                    <td className="pur-erp__td-check">
                      <input
                        type="checkbox"
                        checked={checked}
                        onClick={e => e.stopPropagation()}
                        onChange={e => onToggleLine(line.id, e.target.checked)}
                        aria-label={`Chọn ${line.productName}`}
                      />
                    </td>
                    <td>{line.systemName || '-'}</td>
                    <td>{line.category || '-'}</td>
                    <td>
                      <div className="flex flex-col gap-1 py-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`pur-item-badge ${badgeMod}`}>
                            {badgeLabel}
                          </span>
                          <span className="font-medium text-[var(--md-on-surface)]">{line.productName}</span>
                        </div>
                        {line.materialCode && (
                          <span className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)] font-mono">
                            Mã: {line.materialCode}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{line.spec || '-'}</td>
                    <td>{line.unit || '-'}</td>
                    <td className="pur-erp__td-num tabular-nums whitespace-nowrap">
                      {isMaterial && line.materialCode?.trim()
                        ? fmtStockQty(avail?.generalAvailableQty ?? 0)
                        : '—'}
                    </td>
                    <td className="pur-erp__td-num tabular-nums whitespace-nowrap">
                      {isMaterial && line.materialCode?.trim()
                        ? fmtStockQty(avail?.factoryAvailableQty ?? 0)
                        : '—'}
                    </td>
                    <td className="pur-erp__td-num">
                      <div>{line.remainingOrderableQty}</div>
                      {line.pos && line.pos.length > 0 ? (
                        <div
                          className="text-xs opacity-75"
                          title={`Đã lên đơn: ${line.pos.map(p => `${p.poCode} (${p.orderedQty})`).join(', ')}`}
                        >
                          <span className="text-[length:var(--fs-micro)]">Đã có: </span>
                          {line.pos.map((p, idx) => (
                            <span key={p.poCode}>
                              {idx > 0 ? ', ' : ''}
                              <Link
                                to={`/purchasing/orders/${encodeURIComponent(p.poCode)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="pur-pay-plan__po-link text-[length:var(--fs-micro)]"
                                onClick={e => e.stopPropagation()}
                              >
                                {p.poCode}
                              </Link>
                              <span className="text-[length:var(--fs-micro)]"> ({p.orderedQty})</span>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </td>
                    <td
                      className="pur-erp__td-num pur-create-po-lines__col-qty"
                      onClick={e => e.stopPropagation()}
                    >
                      <QtyStepper
                        allowDecimal
                        min={0}
                        max={line.remainingOrderableQty}
                        value={checked ? (qtyByLine[line.id] ?? '') : ''}
                        disabled={!checked}
                        className="qty-stepper--compact"
                        ariaLabel={`Số lượng đặt ${line.productName}`}
                        decrementLabel={`Giảm số lượng đặt ${line.productName}`}
                        incrementLabel={`Tăng số lượng đặt ${line.productName}`}
                        onChange={val => onQtyChange(prev => ({ ...prev, [line.id]: val }))}
                      />
                    </td>
                    <td className="pur-erp__td-num tabular-nums font-mono text-[var(--md-on-surface-variant)]">
                      {planKg != null && planKg > 0 ? planKg.toLocaleString('vi-VN', { maximumFractionDigits: 4 }) : '—'}
                    </td>
                    <td
                      className="pur-erp__td-num tabular-nums font-mono text-[var(--md-on-surface-variant)]"
                      title={budgetHint}
                    >
                      {planPrice > 0 ? formatCurrencyFull(planPrice) : '—'}
                    </td>
                    <td className="pur-erp__td-num pur-create-po-lines__col-amount tabular-nums font-mono text-[var(--md-on-surface-variant)]">
                      {planLineAmount !== null ? formatCurrencyFull(planLineAmount) : '—'}
                    </td>
                    <td
                      className="pur-erp__td-num pur-create-po-lines__col-price"
                      onClick={e => e.stopPropagation()}
                    >
                      <CurrencyInput
                        compact
                        suffix="VNĐ"
                        min={0}
                        maxDecimals={6}
                        disabled={!checked}
                        value={rawPoPrice}
                        ariaLabel={`Đơn giá ${line.productName}`}
                        onChange={raw => onUnitPriceChange(prev => ({ ...prev, [line.id]: raw }))}
                      />
                      {canViewPriceBook ? (
                        <PoLinePriceBookHint
                          materialCode={line.materialCode}
                          supplierId={supplierId}
                          disabled={!checked}
                          onApply={price => onUnitPriceChange(prev => ({ ...prev, [line.id]: String(price) }))}
                        />
                      ) : null}
                      {hasPriceDiff ? (
                        <div
                          className={`mt-1 text-xs font-medium tabular-nums ${
                            priceDiff < 0
                              ? 'text-[var(--md-success)]'
                              : 'text-[var(--md-error)]'
                          }`}
                          title={`Chênh lệch so với đơn giá kế hoạch: ${priceDiff > 0 ? '+' : ''}${formatCurrencyFull(priceDiff)}`}
                        >
                          {formattedDiffPct}
                        </div>
                      ) : null}
                    </td>
                    <td className="pur-erp__td-num pur-create-po-lines__col-amount tabular-nums font-mono font-semibold text-[var(--md-on-surface)]">
                      {poLineAmount !== null ? formatCurrencyFull(poLineAmount) : '—'}
                    </td>
                    <td
                      className="pur-erp__td-num pur-create-po-lines__col-vat"
                      onClick={e => e.stopPropagation()}
                    >
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        className="form-input form-input-sm pur-create-po-lines__input-vat"
                        disabled={!checked}
                        value={checked ? (vatPercentByLine[line.id] ?? '0') : '0'}
                        aria-label={`VAT (%) ${line.productName}`}
                        onChange={e => onVatPercentChange?.(prev => ({
                          ...prev,
                          [line.id]: e.target.value,
                        }))}
                      />
                    </td>
                    <td className="pur-erp__td-num pur-create-po-lines__col-vat-amt tabular-nums font-mono text-[var(--md-on-surface-variant)]">
                      {lineVatAmount !== null ? formatCurrencyFull(lineVatAmount) : '—'}
                    </td>
                    <td className="pur-erp__td-num pur-create-po-lines__col-amount tabular-nums font-mono font-semibold text-[var(--md-on-surface)]">
                      {lineTotalAfterVat !== null ? formatCurrencyFull(lineTotalAfterVat) : '—'}
                    </td>
                    <td
                      className="pur-erp__td-num pur-create-po-lines__col-warranty"
                      onClick={e => e.stopPropagation()}
                    >
                      <QtyStepper
                        min={0}
                        max={120}
                        value={checked ? (warrantyMonthsByLine[line.id] ?? '0') : '0'}
                        disabled={!checked}
                        className="qty-stepper--compact pur-create-po-lines__stepper-warranty"
                        ariaLabel={`Tháng bảo hành ${line.productName}`}
                        decrementLabel={`Giảm tháng bảo hành ${line.productName}`}
                        incrementLabel={`Tăng tháng bảo hành ${line.productName}`}
                        onChange={val => onWarrantyMonthsChange(prev => ({
                          ...prev,
                          [line.id]: val,
                        }))}
                      />
                    </td>
                    <td
                      className="pur-create-po-lines__col-anchor"
                      onClick={e => e.stopPropagation()}
                    >
                      <SelectField
                        variant="form"
                        className="m-0 [&_.form-field__error--reserved]:hidden"
                        selectClassName="form-input form-input-sm pur-create-po-lines__select-anchor"
                        disabled={!checked}
                        value={warrantyAnchorByLine[line.id] ?? 'delivery'}
                        onChange={val => onWarrantyAnchorChange(prev => ({
                          ...prev,
                          [line.id]: val,
                        }))}
                        options={WARRANTY_ANCHOR_OPTIONS}
                        aria-label={`Mốc bảo hành ${line.productName}`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {supplierLines.length > 0 && (() => {
        let totalPlanAmount = 0;
        let totalPoAmount = 0;
        let totalVatAmount = 0;
        for (const line of supplierLines) {
          if (!selectedLineIds.includes(line.id)) continue;
          const qty = Number(String(qtyByLine[line.id] ?? '').replace(',', '.'));
          const validQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
          const planPrice = planUnitPriceOf(line);
          const planKg = planKgPerUnitOf(line);
          const rawPoPrice = unitPriceByLine[line.id] ?? String(unitPriceOf(line));
          const currentPoPrice = parseCurrencyInput(rawPoPrice);
          const poLineAmt = computePoLineAmount(validQty, currentPoPrice, planKg);
          const rawVatPct = Number(String(vatPercentByLine[line.id] ?? '0').replace(',', '.'));
          const validVatPct = Number.isFinite(rawVatPct) && rawVatPct > 0 ? Math.min(100, rawVatPct) : 0;
          totalPlanAmount += computePoLineAmount(validQty, planPrice, planKg);
          totalPoAmount += poLineAmt;
          totalVatAmount += computeVatAmount(poLineAmt, validVatPct);
        }
        const totalAfterVat = Math.round((totalPoAmount + totalVatAmount) * 100) / 100;
        const totalVariance = totalPoAmount - totalPlanAmount;
        const isSaving = totalVariance < -0.5;
        const isOver = totalVariance > 0.5;
        return (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-4 py-2.5 text-sm"
            aria-label="Tổng hợp giá trị dòng hàng đã chọn"
          >
            <div className="font-medium text-[var(--md-on-surface)]">
              Đã chọn: <span className="font-bold tabular-nums">{selectedLineIds.length}</span> dòng
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <div className="text-[var(--md-on-surface-variant)]">
                Tổng tiền kế hoạch:{' '}
                <span className="font-mono font-semibold tabular-nums text-[var(--md-on-surface)]">
                  {formatCurrencyFull(totalPlanAmount)}
                </span>
              </div>
              <div className="text-[var(--md-on-surface-variant)]">
                Tổng tiền PO:{' '}
                <span className="font-mono font-bold tabular-nums text-[var(--md-primary)]">
                  {formatCurrencyFull(totalPoAmount)}
                </span>
              </div>
              <div className="text-[var(--md-on-surface-variant)]">
                Tiền VAT:{' '}
                <span className="font-mono font-semibold tabular-nums text-[var(--md-on-surface)]">
                  {formatCurrencyFull(totalVatAmount)}
                </span>
              </div>
              <div className="text-[var(--md-on-surface-variant)]">
                Tổng sau VAT:{' '}
                <span className="font-mono font-bold tabular-nums text-[var(--md-primary)]">
                  {formatCurrencyFull(totalAfterVat)}
                </span>
              </div>
              <div className="text-[var(--md-on-surface-variant)]">
                Chênh lệch:{' '}
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    isSaving
                      ? 'text-[var(--md-success)]'
                      : isOver
                        ? 'text-[var(--md-error)]'
                        : 'text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  {isOver ? '+' : isSaving ? '-' : ''}
                  {formatCurrencyFull(isSaving || isOver ? Math.abs(totalVariance) : 0)}
                </span>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
