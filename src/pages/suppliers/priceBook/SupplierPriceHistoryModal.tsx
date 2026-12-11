import { Check, History, X } from 'lucide-react';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import {
  useApproveSupplierPriceEntry,
  useSupplierPriceHistory,
} from '../../../hooks/useSupplierPriceBook';
import { getApiErrorMessage } from '../../../lib/apiClient';
import type { SupplierPriceEntryDto } from '../../../services/supplierPriceBookService';
import {
  formatEntryUnitPrice,
  formatPriceSource,
  formatShortDate,
  PriceStatusBadge,
} from './supplierPriceBookHelpers';

interface SupplierPriceHistoryModalProps {
  target: {
    materialCode: string;
    materialName?: string;
    supplierId: number | null;
    supplierName: string | null;
  } | null;
  canApprove: boolean;
  onClose: () => void;
  onRequestReject: (entry: SupplierPriceEntryDto) => void;
}

export default function SupplierPriceHistoryModal({
  target,
  canApprove,
  onClose,
  onRequestReject,
}: SupplierPriceHistoryModalProps) {
  const { data: history = [], isLoading, isError, error } = useSupplierPriceHistory(
    target?.materialCode ?? '',
    target?.supplierId,
    Boolean(target),
  );
  const approveMutation = useApproveSupplierPriceEntry();

  const handleApprove = async (entry: SupplierPriceEntryDto) => {
    try {
      await approveMutation.mutateAsync(entry.id);
      showToast('success', `Đã duyệt đơn giá ${entry.materialCode}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể duyệt đơn giá.'));
    }
  };

  return (
    <Modal
      isOpen={target !== null}
      onClose={onClose}
      title={
        target
          ? `Lịch sử giá · ${target.materialCode}`
          : 'Lịch sử thay đổi giá'
      }
      size="lg"
      footer={
        <Button type="button" variant="outlined" size="sm" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      {target ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3 py-2.5 text-[length:var(--fs-xs)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[var(--md-on-surface-variant)]">Vật tư: </span>
              <strong className="font-mono">{target.materialCode}</strong>
              {target.materialName ? <span> — {target.materialName}</span> : null}
            </div>
            <div>
              <span className="text-[var(--md-on-surface-variant)]">NCC: </span>
              <strong>{target.supplierName || 'Tham chiếu chung'}</strong>
            </div>
          </div>

          {isLoading ? (
            <div className="py-8 text-center text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
              Đang tải lịch sử giá…
            </div>
          ) : isError ? (
            <EmptyState message={getApiErrorMessage(error, 'Không tải được lịch sử giá.')} />
          ) : history.length === 0 ? (
            <EmptyState icon={History} message="Chưa có lịch sử giá nào cho cặp Vật tư / NCC này." />
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {history.map(item => {
                const { main, perKgLabel } = formatEntryUnitPrice(item);
                const isPending = item.status === 'Pending';
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <PriceStatusBadge status={item.status} />
                        <span className="font-mono font-semibold text-[length:var(--fs-sm)] text-[var(--md-on-surface)]">
                          {main} / {item.unit}
                        </span>
                        {perKgLabel ? (
                          <span className="text-[length:var(--fs-xs)] text-[var(--md-primary)] font-mono">
                            ({perKgLabel})
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                        Hiệu lực: {formatShortDate(item.validFrom)} → {item.validTo ? formatShortDate(item.validTo) : 'Không giới hạn'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                      <span>Nguồn: {formatPriceSource(item.source)}</span>
                      {item.kgPerUnit ? <span>Barem: {item.kgPerUnit} kg/{item.unit}</span> : null}
                      {item.minQty ? <span>MOQ: {item.minQty}</span> : null}
                      {item.leadTimeDays ? <span>Lead time: {item.leadTimeDays} ngày</span> : null}
                      <span>Người tạo: {item.createdByName || '—'}</span>
                      {item.approvedByName ? <span>Duyệt: {item.approvedByName}</span> : null}
                    </div>

                    {item.priceDeviationReason ? (
                      <div className="text-[length:var(--fs-xs)] text-[var(--md-on-warning-container)] bg-[var(--md-warning-container)] rounded-md px-2.5 py-1">
                        Lý do chênh lệch &gt;30%: {item.priceDeviationReason}
                      </div>
                    ) : null}

                    {item.rejectReason ? (
                      <div className="text-[length:var(--fs-xs)] text-[var(--md-on-error-container)] bg-[var(--md-error-container)] rounded-md px-2.5 py-1">
                        Lý do từ chối: {item.rejectReason}
                      </div>
                    ) : null}

                    {item.note ? (
                      <div className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)] italic">
                        Ghi chú: {item.note}
                      </div>
                    ) : null}

                    {isPending && canApprove ? (
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--md-outline-variant)]">
                        <Button
                          type="button"
                          variant="outlined"
                          size="sm"
                          leftIcon={X}
                          onClick={() => onRequestReject(item)}
                        >
                          Từ chối
                        </Button>
                        <Button
                          type="button"
                          variant="filled"
                          size="sm"
                          leftIcon={Check}
                          disabled={approveMutation.isPending}
                          onClick={() => void handleApprove(item)}
                        >
                          Duyệt
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
