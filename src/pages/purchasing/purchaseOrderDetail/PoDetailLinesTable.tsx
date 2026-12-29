import { useState } from 'react';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import EmptyState from '../../../components/ui/EmptyState';
import Pagination from '../../../components/ui/Pagination';
import QtyStepper from '../../../components/ui/QtyStepper';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../../constants/pagination';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import type { PurchaseOrderLineApiDto } from '../../../types/api/purchasingApi';
import type { PoEditLineDraft } from './usePurchaseOrderDetail';
import { computePoLineAmount, computeVatAmount } from './poDetailHelpers';

type Props = {
  lines: PurchaseOrderLineApiDto[];
  editing: boolean;
  editLines: Record<number, PoEditLineDraft>;
  onEditLinesChange: (
    updater: (prev: Record<number, PoEditLineDraft>) => Record<number, PoEditLineDraft>,
  ) => void;
};

export function PoDetailLinesTable({
  lines,
  editing,
  editLines,
  onEditLinesChange,
}: Props) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);

  const totalPages = Math.max(1, Math.ceil(lines.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleLines = lines.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <section className="pur-detail__card" aria-label="Dòng hàng">
      <h2 className="purchasing-section-title">Dòng hàng</h2>
      {lines.length === 0 ? (
        <EmptyState message="Đơn hàng chưa có dòng." />
      ) : (
        <>
          <div className="pur-detail__table-wrap overflow-x-auto table-scroll">
            <table
              className={`pur-erp__table pur-detail__lines-table pur-detail__lines-table--po${
                editing ? ' pur-detail__lines-table--po-editing' : ''
              }`}
            >
              <colgroup>
                <col className="pur-po-col pur-po-col--code" />
                <col className="pur-po-col pur-po-col--name" />
                <col className="pur-po-col pur-po-col--spec" />
                <col className="pur-po-col pur-po-col--unit" />
                <col className="pur-po-col pur-po-col--qty" />
                <col className="pur-po-col pur-po-col--kg" />
                <col className="pur-po-col pur-po-col--price" />
                <col className="pur-po-col pur-po-col--amount" />
                <col className="pur-po-col pur-po-col--price" />
                <col className="pur-po-col pur-po-col--amount" />
                <col className="pur-po-col pur-po-col--vat" />
                <col className="pur-po-col pur-po-col--vat-amt" />
                <col className="pur-po-col pur-po-col--amount" />
                <col className="pur-po-col pur-po-col--amount" />
                <col className="pur-po-col pur-po-col--date" />
                <col className="pur-po-col pur-po-col--recv" />
                <col className="pur-po-col pur-po-col--warranty" />
                <col className="pur-po-col pur-po-col--anchor" />
                <col className="pur-po-col pur-po-col--note" />
              </colgroup>
            <thead>
              <tr>
                <th className="pur-detail__th pur-detail__th--base">Mã vật tư</th>
                <th className="pur-detail__th pur-detail__th--base pur-po-cell--name">Tên hàng</th>
                <th className="pur-detail__th pur-detail__th--base pur-po-cell--spec">Quy cách</th>
                <th className="pur-detail__th pur-detail__th--base pur-po-cell--unit">Đơn vị tính</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Số lượng</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Khối lượng (kg)</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Đơn giá kế hoạch</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Thành tiền kế hoạch</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Đơn giá PO</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Thành tiền PO</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base pur-po-cell--vat">VAT (%)</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Tiền VAT</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Tổng sau VAT</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Chênh lệch</th>
                <th className="pur-detail__th pur-detail__th--track pur-po-cell--date">Ngày dự kiến giao</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Đã nhận</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Tháng bảo hành</th>
                <th className="pur-detail__th pur-detail__th--track">Mốc bảo hành</th>
                <th className="pur-detail__th pur-detail__th--track pur-po-cell--note">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {visibleLines.map(line => {
                const draft = editLines[line.id];
                const qty = editing
                  ? (Number(String(draft?.qty ?? line.ordered).replace(',', '.')) || 0)
                  : line.ordered;
                const effectiveKg = line.kgPerUnit ?? line.planKgPerUnit ?? null;
                const price = editing
                  ? parseCurrencyInput(draft?.unitPrice ?? String(line.poPrice))
                  : line.poPrice;
                const computedAmount = computePoLineAmount(qty, price, line.kgPerUnit);
                const amount = editing
                  ? (Number.isFinite(computedAmount) ? computedAmount : line.lineAmount)
                  : line.lineAmount;
                const rawVatPct = editing
                  ? (draft?.vatPercent ?? String(line.vatPercent ?? 0))
                  : String(line.vatPercent ?? 0);
                const parsedVatPct = Number(String(rawVatPct).replace(',', '.'));
                const safeVatPct = Number.isFinite(parsedVatPct) && parsedVatPct >= 0
                  ? Math.min(100, parsedVatPct)
                  : 0;
                const lineVatAmount = editing
                  ? computeVatAmount(amount, safeVatPct)
                  : (line.vatAmount ?? computeVatAmount(amount, safeVatPct));
                const lineTotalAfterVat = editing
                  ? Math.round((amount + lineVatAmount) * 100) / 100
                  : (line.totalAfterVat ?? Math.round((amount + lineVatAmount) * 100) / 100);
                const planUnitPrice = line.planUnitPrice ?? line.estPrice ?? 0;
                const computedPlanAmount = computePoLineAmount(
                  qty,
                  planUnitPrice,
                  line.planKgPerUnit ?? line.kgPerUnit,
                );
                const planLineAmount = editing
                  ? (Number.isFinite(computedPlanAmount) ? computedPlanAmount : (line.planLineAmount ?? 0))
                  : (line.planLineAmount ?? computedPlanAmount);
                const variance = editing
                  ? amount - planLineAmount
                  : (line.priceVarianceAmount ?? (amount - planLineAmount));
                const variancePct = planLineAmount > 0 ? (variance / planLineAmount) * 100 : null;
                const hasVariance = Math.abs(variance) >= 1;
                const budgetTooltip =
                  line.budgetUnitPrice != null && Math.abs(line.budgetUnitPrice - planUnitPrice) >= 1
                    ? `Dự toán: ${formatCurrencyFull(line.budgetUnitPrice)}`
                    : undefined;
                const formattedPct = variancePct !== null && Math.abs(variancePct) >= 0.05
                  ? `${variancePct > 0 ? '+' : '-'}${Math.abs(Math.round(variancePct * 10) / 10).toLocaleString('vi-VN', {
                      minimumFractionDigits: Number.isInteger(Math.round(variancePct * 10) / 10) ? 0 : 1,
                      maximumFractionDigits: 1,
                    })}%`
                  : null;
                return (
                  <tr key={line.id}>
                    <td className="tabular-nums">
                      {line.materialCode?.trim() || line.sku?.trim() || '—'}
                    </td>
                    <td className="pur-po-cell--name">{line.name}</td>
                    <td className="pur-po-cell--spec">{line.spec || '—'}</td>
                    <td className="pur-po-cell--unit">{line.unit || '—'}</td>
                    <td className="pur-erp__td-num tabular-nums">
                      {editing ? (
                        <QtyStepper
                          allowDecimal
                          min={0}
                          value={draft?.qty ?? ''}
                          className="qty-stepper--compact"
                          ariaLabel={`Số lượng ${line.name}`}
                          decrementLabel={`Giảm số lượng ${line.name}`}
                          incrementLabel={`Tăng số lượng ${line.name}`}
                          onChange={qty => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, qty },
                          }))}
                        />
                      ) : line.ordered}
                    </td>
                    <td className="pur-erp__td-num tabular-nums">
                      {effectiveKg != null && effectiveKg > 0
                        ? effectiveKg.toLocaleString('vi-VN', { maximumFractionDigits: 4 })
                        : '—'}
                    </td>
                    <td
                      className="pur-erp__td-num tabular-nums"
                      title={budgetTooltip}
                    >
                      {planUnitPrice > 0 ? formatCurrencyFull(planUnitPrice) : '—'}
                    </td>
                    <td className="pur-erp__td-num tabular-nums">
                      {formatCurrencyFull(planLineAmount)}
                    </td>
                    <td className="pur-erp__td-num tabular-nums">
                      {editing ? (
                        <CurrencyInput
                          compact
                          ariaLabel={`Đơn giá ${line.name}`}
                          value={draft?.unitPrice ?? ''}
                          onChange={unitPrice => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, unitPrice },
                          }))}
                        />
                      ) : formatCurrencyFull(line.poPrice)}
                    </td>
                    <td className="pur-erp__td-num tabular-nums">{formatCurrencyFull(amount)}</td>
                    <td className="pur-erp__td-num tabular-nums pur-po-cell--vat">
                      {editing ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          className="form-input"
                          aria-label={`VAT (%) ${line.name}`}
                          value={draft?.vatPercent ?? '0'}
                          onChange={e => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, vatPercent: e.target.value },
                          }))}
                        />
                      ) : `${safeVatPct.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`}
                    </td>
                    <td className="pur-erp__td-num tabular-nums">{formatCurrencyFull(lineVatAmount)}</td>
                    <td className="pur-erp__td-num tabular-nums">{formatCurrencyFull(lineTotalAfterVat)}</td>
                    <td className="pur-erp__td-num tabular-nums">
                      {hasVariance ? (
                        <div
                          className={
                            variance < 0
                              ? 'text-[var(--md-success)]'
                              : 'text-[var(--md-error)]'
                          }
                        >
                          <div>{`${variance > 0 ? '+' : '-'}${formatCurrencyFull(Math.abs(variance))}`}</div>
                          {formattedPct ? <div className="text-xs">{formattedPct}</div> : null}
                        </div>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="pur-po-cell--date">
                      {editing ? (
                        <input
                          className="form-input"
                          type="date"
                          aria-label={`Ngày dự kiến giao ${line.name}`}
                          value={draft?.expectedDeliveryDate ?? ''}
                          onChange={e => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: {
                              ...prev[line.id]!,
                              expectedDeliveryDate: e.target.value,
                            },
                          }))}
                        />
                      ) : formatDateCell(line.expectedDeliveryDate ?? undefined)}
                    </td>
                    <td className="pur-erp__td-num tabular-nums">{line.received}</td>
                    <td className="pur-erp__td-num tabular-nums">
                      {editing ? (
                        <QtyStepper
                          min={0}
                          max={120}
                          value={draft?.warrantyMonths ?? ''}
                          className="qty-stepper--compact"
                          ariaLabel={`Tháng bảo hành ${line.name}`}
                          decrementLabel={`Giảm tháng bảo hành ${line.name}`}
                          incrementLabel={`Tăng tháng bảo hành ${line.name}`}
                          onChange={warrantyMonths => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, warrantyMonths },
                          }))}
                        />
                      ) : (line.warrantyMonths ?? 0)}
                    </td>
                    <td>
                      {editing ? (
                        <select
                          className="form-input"
                          aria-label={`Mốc bảo hành ${line.name}`}
                          value={draft?.warrantyAnchorType ?? 'delivery'}
                          onChange={e => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, warrantyAnchorType: e.target.value },
                          }))}
                        >
                          <option value="delivery">Giao hàng</option>
                          <option value="acceptance">Nghiệm thu</option>
                        </select>
                      ) : (
                        line.warrantyAnchorType === 'acceptance' ? 'Nghiệm thu' : 'Giao hàng'
                      )}
                    </td>
                    <td className="pur-po-cell--note">
                      {editing ? (
                        <input
                          className="form-input"
                          aria-label={`Ghi chú ${line.name}`}
                          value={draft?.note ?? ''}
                          onChange={e => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, note: e.target.value },
                          }))}
                        />
                      ) : (line.note || '—')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <Pagination
            embedded
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={lines.length}
            pageSize={pageSize}
            itemLabel="dòng"
            onPageChange={setPage}
            onPageSizeChange={size => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </>
      )}
    </section>
  );
}
