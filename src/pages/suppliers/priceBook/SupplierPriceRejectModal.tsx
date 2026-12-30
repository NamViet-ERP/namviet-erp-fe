import { useEffect, useState, type FormEvent } from 'react';
import Button from '../../../components/ui/Button';
import FormField from '../../../components/ui/FormField';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import { useRejectSupplierPriceEntry } from '../../../hooks/useSupplierPriceBook';
import { getApiErrorMessage } from '../../../lib/apiClient';
import type { SupplierPriceEntryDto } from '../../../services/supplierPriceBookService';

interface SupplierPriceRejectModalProps {
  entry: SupplierPriceEntryDto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function SupplierPriceRejectModal({
  entry,
  onClose,
  onSuccess,
}: SupplierPriceRejectModalProps) {
  const [reason, setReason] = useState('');
  const rejectMutation = useRejectSupplierPriceEntry();

  useEffect(() => {
    if (entry) {
      setReason('');
    }
  }, [entry]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!entry) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      showToast('warning', 'Vui lòng nhập lý do từ chối đơn giá.');
      return;
    }
    try {
      await rejectMutation.mutateAsync({ id: entry.id, rejectReason: trimmed });
      showToast('success', `Đã từ chối đơn giá cho ${entry.materialCode}.`);
      onSuccess?.();
      onClose();
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể từ chối đơn giá.'));
    }
  };

  return (
    <Modal
      isOpen={entry !== null}
      onClose={onClose}
      title="Từ chối đơn giá NCC"
      size="md"
      footer={
        <>
          <Button type="button" variant="outlined" size="sm" onClick={onClose} disabled={rejectMutation.isPending}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="supplier-price-reject-form"
            variant="danger"
            size="sm"
            disabled={rejectMutation.isPending}
          >
            {rejectMutation.isPending ? 'Đang xử lý…' : 'Xác nhận từ chối'}
          </Button>
        </>
      }
    >
      {entry ? (
        <form id="supplier-price-reject-form" onSubmit={e => void handleSubmit(e)} className="space-y-3">
          <div className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-3 text-[length:var(--fs-xs)] space-y-1">
            <div>
              <span className="text-[var(--md-on-surface-variant)]">Vật tư: </span>
              <strong className="font-mono">{entry.materialCode}</strong> — {entry.materialName}
            </div>
            <div>
              <span className="text-[var(--md-on-surface-variant)]">Nhà cung cấp: </span>
              <strong>{entry.supplierName || 'Tham chiếu chung'}</strong>
            </div>
            <div>
              <span className="text-[var(--md-on-surface-variant)]">Đơn giá đề xuất: </span>
              <strong className="font-mono">{entry.unitPrice.toLocaleString('vi-VN')} {entry.currency} / {entry.unit}</strong>
            </div>
          </div>

          <FormField label="Lý do từ chối" required>
            <textarea
              className="form-input min-h-[88px]"
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Nhập lý do từ chối (vd. Giá cao hơn mặt bằng chung, sai quy cách/barem…)"
              autoFocus
            />
          </FormField>
        </form>
      ) : null}
    </Modal>
  );
}
