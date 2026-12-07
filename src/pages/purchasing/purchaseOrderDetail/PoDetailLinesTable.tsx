import CurrencyInput from '../../../components/ui/CurrencyInput';
import EmptyState from '../../../components/ui/EmptyState';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import type { PurchaseOrderLineApiDto } from '../../../types/api/purchasingApi';
import type { PoEditLineDraft } from './usePurchaseOrderDetail';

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
  return (
    <section className="pur-detail__card" aria-label="Dòng hàng">
      <h2 className="purchasing-section-title">Dòng hàng</h2>
      {lines.length === 0 ? (
        <EmptyState message="Đơn hàng chưa có dòng." />
      ) : (
        <div className="pur-detail__table-wrap overflow-x-auto table-scroll">
          <table className="pur-erp__table pur-detail__lines-table pur-detail__lines-table--po">
            <colgroup>
              <col className="pur-po-col pur-po-col--name" />
              <col className="pur-po-col pur-po-col--spec" />
              <col className="pur-po-col pur-po-col--unit" />
              <col className="pur-po-col pur-po-col--qty" />
              <col className="pur-po-col pur-po-col--price" />
              <col className="pur-po-col pur-po-col--price" />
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
                <th className="pur-detail__th pur-detail__th--base">Tên hàng</th>
                <th className="pur-detail__th pur-detail__th--base">Quy cách</th>
                <th className="pur-detail__th pur-detail__th--base">ĐVT</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">SL</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Đơn giá kế hoạch</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Đơn giá PO</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Thành tiền</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">Chênh lệch</th>
                <th className="pur-detail__th pur-detail__th--track">Ngày DK giao</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Đã nhận</th>
                <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Tháng BH</th>
                <th className="pur-detail__th pur-detail__th--track">Mốc BH</th>
                <th className="pur-detail__th pur-detail__th--track">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(line => {
                const draft = editLines[line.id];
                const qty = editing
                  ? (Number(String(draft?.qty ?? line.ordered).replace(',', '.')) || 0)
                  : line.ordered;
                const price = editing
                  ? parseCurrencyInput(draft?.unitPrice ?? String(line.poPrice))
                  : line.poPrice;
                const amount = Number.isFinite(qty * price) ? qty * price : line.lineAmount;
                const planUnitPrice = line.planUnitPrice ?? line.estPrice ?? 0;
                const planLineAmount = editing
                  ? (Number.isFinite(qty * planUnitPrice) ? qty * planUnitPrice : (line.planLineAmount ?? 0))
                  : (line.planLineAmount ?? qty * planUnitPrice);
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
                    <td>{line.name}</td>
                    <td>{line.spec || '—'}</td>
                    <td>{line.unit || '—'}</td>
                    <td className="pur-erp__td-num">
                      {editing ? (
                        <input
                          className="form-input text-right"
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`Số lượng ${line.name}`}
                          value={draft?.qty ?? ''}
                          onChange={e => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, qty: e.target.value },
                          }))}
                        />
                      ) : line.ordered}
                    </td>
                    <td
                      className="pur-erp__td-num tabular-nums font-mono text-[var(--md-on-surface-variant)]"
                      title={budgetTooltip}
                    >
                      {planUnitPrice > 0 ? formatCurrencyFull(planUnitPrice) : '—'}
                    </td>
                    <td className="pur-erp__td-num">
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
                    <td className="pur-erp__td-num">{formatCurrencyFull(amount)}</td>
                    <td className="pur-erp__td-num tabular-nums font-mono">
                      {hasVariance ? (
                        <div
                          className={
                            variance < 0
                              ? 'text-[var(--md-success)] font-medium'
                              : 'text-[var(--md-error)] font-medium'
                          }
                        >
                          <div>{`${variance > 0 ? '+' : '-'}${formatCurrencyFull(Math.abs(variance))}`}</div>
                          {formattedPct ? <div className="text-xs">{formattedPct}</div> : null}
                        </div>
                      ) : (
                        <span className="text-[var(--md-on-surface-variant)]">—</span>
                      )}
                    </td>
                    <td>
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
                    <td className="pur-erp__td-num">{line.received}</td>
                    <td className="pur-erp__td-num">
                      {editing ? (
                        <input
                          className="form-input text-center"
                          type="number"
                          min={0}
                          max={120}
                          aria-label={`Tháng bảo hành ${line.name}`}
                          value={draft?.warrantyMonths ?? ''}
                          onChange={e => onEditLinesChange(prev => ({
                            ...prev,
                            [line.id]: { ...prev[line.id]!, warrantyMonths: e.target.value },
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
                    <td>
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
      )}
    </section>
  );
}
