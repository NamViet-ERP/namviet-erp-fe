import { Ban, Check, History, Pencil, Trash2, X } from 'lucide-react';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import {
  useApproveSupplierPriceEntry,
  useSupplierPriceHistory,
} from '../../../hooks/useSupplierPriceBook';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { resolveMediaUrl } from '../../../lib/hrm/employeeApiMapper';
import type { SupplierPriceEntryDto } from '../../../services/supplierPriceBookService';
import { PriceStatusBadge } from './PriceStatusBadge';
import {
  formatEntryUnitPrice,
  formatPriceSource,
  formatShortDate,
  isExpiringSoon,
} from './supplierPriceBookUtils';

interface SupplierPriceHistoryModalProps {
  entry: SupplierPriceEntryDto | null;
  fallbackImageUrl?: string | null;
  expiringSoonDays?: number;
  canCreate: boolean;
  canApprove: boolean;
  onClose: () => void;
  onRequestEdit: (entry: SupplierPriceEntryDto) => void;
  onRequestReject: (entry: SupplierPriceEntryDto) => void;
  onRequestDeactivate: (entry: SupplierPriceEntryDto) => void;
  onRequestDelete: (entry: SupplierPriceEntryDto) => void;
}

export default function SupplierPriceHistoryModal({
  entry,
  fallbackImageUrl,
  expiringSoonDays = 0,
  canCreate,
  canApprove,
  onClose,
  onRequestEdit,
  onRequestReject,
  onRequestDeactivate,
  onRequestDelete,
}: SupplierPriceHistoryModalProps) {
  const { data: history = [], isLoading, isError, error } = useSupplierPriceHistory(
    entry?.materialCode ?? '',
    entry?.supplierId,
    Boolean(entry),
  );
  const approveMutation = useApproveSupplierPriceEntry();

  const handleApprove = async (targetEntry: SupplierPriceEntryDto) => {
    try {
      await approveMutation.mutateAsync(targetEntry.id);
      showToast('success', `Đã duyệt đơn giá ${targetEntry.materialCode}.`);
      if (entry && targetEntry.id === entry.id) {
        onClose();
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể duyệt đơn giá.'));
    }
  };

  const isPending = entry?.status === 'Pending';
  const isActive = entry?.status === 'Active';
  const canEdit = Boolean(entry && canCreate && (isPending || isActive));
  const canDeactivate = Boolean(entry && canApprove && isActive);
  const canDelete = Boolean(entry && canCreate && (isPending || entry.status === 'Rejected'));
  const expiringSoon = entry ? isExpiringSoon(entry, expiringSoonDays) : false;
  const resolvedImage = (entry?.imageUrl?.trim() || fallbackImageUrl?.trim() || '')
    ? resolveMediaUrl((entry?.imageUrl?.trim() || fallbackImageUrl?.trim())!)
    : '';
  const entryPrice = entry ? formatEntryUnitPrice(entry) : null;

  return (
    <Modal
      isOpen={entry !== null}
      onClose={onClose}
      title={entry ? `Chi tiết đơn giá · ${entry.materialCode}` : 'Chi tiết đơn giá NCC'}
      size="lg"
      footer={
        entry ? (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex flex-wrap items-center gap-2">
              {isPending && canApprove ? (
                <>
                  <Button
                    type="button"
                    variant="filled"
                    size="sm"
                    leftIcon={Check}
                    disabled={approveMutation.isPending}
                    onClick={() => void handleApprove(entry)}
                  >
                    Duyệt
                  </Button>
                  <Button
                    type="button"
                    variant="outlined"
                    size="sm"
                    leftIcon={X}
                    onClick={() => {
                      onClose();
                      onRequestReject(entry);
                    }}
                  >
                    Từ chối
                  </Button>
                </>
              ) : null}
              {canEdit ? (
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  leftIcon={Pencil}
                  onClick={() => {
                    onClose();
                    onRequestEdit(entry);
                  }}
                >
                  Sửa
                </Button>
              ) : null}
              {canDeactivate ? (
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  leftIcon={Ban}
                  onClick={() => {
                    onClose();
                    onRequestDeactivate(entry);
                  }}
                >
                  Ngừng hiệu lực
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  leftIcon={Trash2}
                  onClick={() => {
                    onClose();
                    onRequestDelete(entry);
                  }}
                >
                  Xóa
                </Button>
              ) : null}
            </div>
            <Button type="button" variant="outlined" size="sm" onClick={onClose}>
              Đóng
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outlined" size="sm" onClick={onClose}>
            Đóng
          </Button>
        )
      }
    >
      {entry ? (
        <div className="space-y-5">
          {/* Entry Detail Card */}
          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                {resolvedImage ? (
                  <img
                    src={resolvedImage}
                    alt={entry.materialName}
                    className="w-20 h-20 rounded-xl object-cover border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shrink-0"
                  />
                ) : null}
                <div className="min-w-0 space-y-1">
                  <div className="font-mono font-semibold text-[length:var(--fs-sm)] text-[var(--md-on-surface)]">
                    {entry.materialCode}
                  </div>
                  <div className="text-[length:var(--fs-xs)] text-[var(--md-on-surface)] font-medium">
                    {entry.materialName}
                  </div>
                  <div className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                    Nhà cung cấp:{' '}
                    <strong className="text-[var(--md-on-surface)]">
                      {entry.supplierName || 'Tham chiếu chung'}
                    </strong>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <PriceStatusBadge status={entry.status} />
                {expiringSoon ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[length:var(--fs-micro)] font-medium border border-[var(--tint-warning-border)] bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)]">
                    Sắp hết hạn
                  </span>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--md-outline-variant)] text-[length:var(--fs-xs)]">
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Đơn giá (chưa VAT)</div>
                <div className="font-mono font-semibold text-[length:var(--fs-sm)] text-[var(--md-on-surface)]">
                  {entryPrice?.main} / {entry.unit}
                </div>
                {entryPrice?.perKgLabel ? (
                  <div className="text-[length:var(--fs-micro)] font-mono text-[var(--md-primary)] font-medium">
                    {entryPrice.perKgLabel}
                  </div>
                ) : null}
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">ĐVT / Barem</div>
                <div className="font-medium text-[var(--md-on-surface)]">{entry.unit}</div>
                <div className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)] font-mono">
                  {entry.kgPerUnit && entry.kgPerUnit > 0
                    ? `${entry.kgPerUnit.toLocaleString('vi-VN')} kg/${entry.unit}`
                    : 'Không có barem'}
                </div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Hiệu lực</div>
                <div className="font-medium text-[var(--md-on-surface)]">
                  {formatShortDate(entry.validFrom)} → {entry.validTo ? formatShortDate(entry.validTo) : 'Không giới hạn'}
                </div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Nguồn</div>
                <div className="font-medium text-[var(--md-on-surface)]">{formatPriceSource(entry.source)}</div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Người tạo</div>
                <div className="font-medium text-[var(--md-on-surface)]">{entry.createdByName || '—'}</div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Người duyệt</div>
                <div className="font-medium text-[var(--md-on-surface)]">{entry.approvedByName || '—'}</div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--md-outline-variant)] text-[length:var(--fs-xs)]">
              <span className="text-[var(--md-on-surface-variant)]">Ghi chú: </span>
              <span className="text-[var(--md-on-surface)]">{entry.note || '—'}</span>
            </div>

            {entry.priceDeviationReason ? (
              <div className="text-[length:var(--fs-xs)] text-[var(--md-on-warning-container)] bg-[var(--md-warning-container)] rounded-md px-2.5 py-1.5">
                Lý do chênh lệch &gt;30%: {entry.priceDeviationReason}
              </div>
            ) : null}

            {entry.rejectReason ? (
              <div className="text-[length:var(--fs-xs)] text-[var(--md-on-error-container)] bg-[var(--md-error-container)] rounded-md px-2.5 py-1.5">
                Lý do từ chối: {entry.rejectReason}
              </div>
            ) : null}
          </div>

          {/* Price History Section */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[length:var(--fs-xs)] font-semibold text-[var(--md-on-surface)]">
              <History size={15} className="text-[var(--md-primary)]" />
              <span>Lịch sử thay đổi giá ({history.length})</span>
            </div>

            {isLoading ? (
              <div className="py-6 text-center text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                Đang tải lịch sử giá…
              </div>
            ) : isError ? (
              <EmptyState message={getApiErrorMessage(error, 'Không tải được lịch sử giá.')} />
            ) : history.length === 0 ? (
              <EmptyState icon={History} message="Chưa có lịch sử giá nào cho cặp Vật tư / NCC này." />
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {history.map(item => {
                  const { main, perKgLabel } = formatEntryUnitPrice(item);
                  const isItemPending = item.status === 'Pending';
                  const isCurrent = item.id === entry.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 space-y-2 ${
                        isCurrent
                          ? 'border-[var(--md-primary)] bg-[var(--tint-primary-weak)]'
                          : 'border-[var(--md-outline-variant)] bg-[var(--md-surface)]'
                      }`}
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

                      {isItemPending && canApprove && !isCurrent ? (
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
        </div>
      ) : null}
    </Modal>
  );
}
