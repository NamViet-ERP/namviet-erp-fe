import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Button from '../../../components/ui/Button';
import { showToast } from '../../../components/ui/Toast';
import { useAcceptPoServices } from '../../../hooks/usePurchaseOrders';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import type { PurchaseOrderDetailApiDto, PurchaseOrderLineApiDto } from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';

interface PoServiceAcceptanceSectionProps {
  poCode: string;
  order: PurchaseOrderDetailApiDto;
  canUpdate: boolean;
}

function isServiceOrExpenseLine(line: PurchaseOrderLineApiDto): boolean {
  const lt = (line.lineType ?? '').toLowerCase();
  return lt === 'service' || lt === 'expense';
}

export function PoServiceAcceptanceSection({
  poCode,
  order,
  canUpdate,
}: PoServiceAcceptanceSectionProps) {
  const serviceLines = useMemo(
    () => (order.lines ?? []).filter(isServiceOrExpenseLine),
    [order.lines],
  );
  const isApprovedAndPlaced =
    order.approvalStatus === 'approved' && order.orderPlacementStatus === 'placed';

  const acceptMutation = useAcceptPoServices();
  const [qtyDrafts, setQtyDrafts] = useState<Record<number, string>>({});
  const [note, setNote] = useState('');

  useEffect(() => {
    const initial: Record<number, string> = {};
    for (const line of serviceLines) {
      initial[line.id] = String(line.acceptedServiceQty ?? 0);
    }
    setQtyDrafts(initial);
    const existingNote = serviceLines.find(l => l.serviceAcceptanceNote)?.serviceAcceptanceNote ?? '';
    setNote(existingNote);
  }, [serviceLines]);

  if (!isApprovedAndPlaced || serviceLines.length === 0) return null;

  const fullyAcceptedCount = serviceLines.filter(
    l => (l.acceptedServiceQty ?? 0) >= l.ordered && l.ordered > 0,
  ).length;

  const handleSubmit = async () => {
    const payloadItems: Array<{ poItemId: number; acceptedQty: number }> = [];
    for (const line of serviceLines) {
      const raw = (qtyDrafts[line.id] ?? '').trim().replace(',', '.');
      const parsed = raw === '' ? 0 : Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > line.ordered) {
        showToast(
          'warning',
          `Số lượng nghiệm thu cho "${line.name}" phải từ 0 đến ${line.ordered}.`,
        );
        return;
      }
      payloadItems.push({ poItemId: line.id, acceptedQty: parsed });
    }

    try {
      await acceptMutation.mutateAsync({
        code: poCode,
        body: {
          items: payloadItems,
          note: note.trim() || null,
        },
      });
      showToast('success', `Đã cập nhật nghiệm thu dịch vụ/chi phí cho ${poCode}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không nghiệm thu được dịch vụ/chi phí.'));
    }
  };

  return (
    <section
      id="po-service-acceptance"
      className="pur-detail__card"
      aria-label="Nghiệm thu Dịch vụ / Chi phí"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
        <div>
          <h2 className="purchasing-section-title mb-0">
            Nghiệm thu Dịch vụ / Chi phí
            <span className="ml-2 text-xs font-normal text-[var(--md-on-surface-variant)]">
              ({fullyAcceptedCount}/{serviceLines.length} dòng hoàn tất)
            </span>
          </h2>
          <p className="text-xs text-[var(--md-on-surface-variant)] mt-1 text-pretty">
            Nhập số lượng nghiệm thu lũy kế (từ 0 đến SL đặt) để ghi nhận hoàn thành dịch vụ/chi phí ngoài và tính vào chi phí thực tế dự án.
          </p>
        </div>
        {canUpdate ? (
          <Button
            type="button"
            variant="filled"
            size="sm"
            leftIcon={CheckCircle2}
            disabled={acceptMutation.isPending}
            onClick={() => { void handleSubmit(); }}
          >
            {acceptMutation.isPending ? 'Đang lưu…' : 'Xác nhận nghiệm thu'}
          </Button>
        ) : null}
      </div>

      <div className="pur-detail__table-wrap overflow-x-auto table-scroll">
        <table className="pur-erp__table">
          <thead>
            <tr>
              <th className="pur-detail__th">Dịch vụ / Chi phí</th>
              <th className="pur-detail__th">Loại</th>
              <th className="pur-detail__th text-center">ĐVT</th>
              <th className="pur-erp__th-num pur-detail__th">SL đặt</th>
              <th className="pur-erp__th-num pur-detail__th">Đã nghiệm thu</th>
              <th className="pur-erp__th-num pur-detail__th">SL nghiệm thu lũy kế</th>
              <th className="pur-erp__th-num pur-detail__th">Giá trị nghiệm thu</th>
              <th className="pur-detail__th">Cập nhật gần nhất</th>
            </tr>
          </thead>
          <tbody>
            {serviceLines.map(line => {
              const draftVal = qtyDrafts[line.id] ?? String(line.acceptedServiceQty ?? 0);
              const numericDraft = Number(draftVal.replace(',', '.'));
              const previewQty = Number.isFinite(numericDraft) && numericDraft >= 0
                ? numericDraft
                : (line.acceptedServiceQty ?? 0);
              const acceptedValue = previewQty * line.poPrice;
              const isExpense = (line.lineType ?? '').toLowerCase() === 'expense';

              return (
                <tr key={line.id}>
                  <td className="font-medium">{line.name}</td>
                  <td>
                    <span className={`pur-erp__pill ${isExpense ? 'pur-erp__pill--warn' : 'pur-erp__pill--info'}`}>
                      {isExpense ? 'Chi phí' : 'Dịch vụ'}
                    </span>
                  </td>
                  <td className="text-center">{line.unit || '—'}</td>
                  <td className="pur-erp__td-num tabular-nums">{line.ordered}</td>
                  <td className="pur-erp__td-num tabular-nums font-semibold">
                    {line.acceptedServiceQty ?? 0}
                  </td>
                  <td className="pur-erp__td-num">
                    {canUpdate ? (
                      <input
                        type="number"
                        min={0}
                        max={line.ordered}
                        step="any"
                        aria-label={`SL nghiệm thu ${line.name}`}
                        className="form-input text-right w-28 ml-auto"
                        disabled={acceptMutation.isPending}
                        value={draftVal}
                        onChange={e =>
                          setQtyDrafts(prev => ({
                            ...prev,
                            [line.id]: e.target.value,
                          }))
                        }
                      />
                    ) : (
                      <span className="tabular-nums">{line.acceptedServiceQty ?? 0}</span>
                    )}
                  </td>
                  <td className="pur-erp__td-num tabular-nums font-semibold">
                    {formatCurrencyFull(acceptedValue)}
                  </td>
                  <td className="text-xs text-[var(--md-on-surface-variant)]">
                    {line.serviceAcceptedByName ? (
                      <div>
                        <span className="font-medium text-[var(--md-on-surface)]">
                          {line.serviceAcceptedByName}
                        </span>
                        {line.serviceAcceptedAt ? (
                          <span className="block tabular-nums">
                            {formatDateTimeVi(line.serviceAcceptedAt) ?? line.serviceAcceptedAt}
                          </span>
                        ) : null}
                        {line.serviceAcceptanceNote ? (
                          <span className="block italic">{line.serviceAcceptanceNote}</span>
                        ) : null}
                      </div>
                    ) : (
                      'Chưa nghiệm thu'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canUpdate ? (
        <div className="mt-3">
          <label className="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">
            Ghi chú nghiệm thu (tùy chọn)
          </label>
          <input
            type="text"
            className="form-input w-full text-sm"
            placeholder="VD: Nghiệm thu giai đoạn 1 theo biên bản..."
            aria-label="Ghi chú nghiệm thu"
            disabled={acceptMutation.isPending}
            value={note}
            onChange={e => setNote(e.target.value)}
          />
        </div>
      ) : null}
    </section>
  );
}
