import { useState, type ChangeEvent } from 'react';
import { Paperclip, Plus, TriangleAlert, X } from 'lucide-react';
import FormField from '../../../components/ui/FormField';
import EmptyState from '../../../components/ui/EmptyState';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { formatDateCell } from '../../../lib/hrm/formatters';
import {
  useCreateWarrantyClaim,
  useUploadWarrantyClaimAttachment,
} from '../../../hooks/usePurchaseWarranties';
import type { PurchaseWarrantyApiDto } from '../../../services/purchaseWarrantiesService';
import WarrantyLotSelect from './WarrantyLotSelect';
import {
  CLAIM_KIND_OPTIONS,
  DEFECT_TYPE_OPTIONS,
  SEVERITY_OPTIONS,
} from './warrantyLabels';

interface SpecLine {
  parameter: string;
  required: string;
  actual: string;
}

const emptySpec = (): SpecLine => ({ parameter: '', required: '', actual: '' });

interface CreateComplaintTicketPanelProps {
  isOpen: boolean;
  onClose: () => void;
  lots: PurchaseWarrantyApiDto[];
  preselectedId: string;
  canCreate: boolean;
  onCreated: () => void;
}

function buildReason(reason: string, defectType: string, specs: SpecLine[]): string {
  const body = reason.trim();
  if (defectType !== 'spec') return body;
  const lines = specs.filter(s => s.parameter.trim() || s.required.trim() || s.actual.trim());
  if (lines.length === 0) return body;
  const block = lines
    .map(s => `- ${s.parameter.trim()}: yêu cầu ${s.required.trim()}; thực đo ${s.actual.trim()}`)
    .join('\n');
  return `${body}\n\nChỉ tiêu không đạt:\n${block}`;
}

export default function CreateComplaintTicketPanel({
  isOpen,
  onClose,
  lots,
  preselectedId,
  canCreate,
  onCreated,
}: CreateComplaintTicketPanelProps) {
  const [warrantyId, setWarrantyId] = useState(preselectedId);
  const [kind, setKind] = useState<'complaint' | 'warranty'>('complaint');
  const [defectType, setDefectType] = useState('physical');
  const [severity, setSeverity] = useState('medium');
  const [affectedQuantity, setAffectedQuantity] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [sentToSupplierDate, setSentToSupplierDate] = useState('');
  const [supplierContact, setSupplierContact] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [specs, setSpecs] = useState<SpecLine[]>([emptySpec()]);
  const [lotError, setLotError] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [qtyError, setQtyError] = useState('');
  const [uploading, setUploading] = useState(false);
  const createMutation = useCreateWarrantyClaim();
  const uploadMutation = useUploadWarrantyClaimAttachment();

  const selected = lots.find(l => l.id === warrantyId);
  const isSubmitting = createMutation.isPending || uploading;
  const canSubmit = canCreate && lots.length > 0 && !isSubmitting;

  const onFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > 0) {
      setFiles(prev => [...prev, ...picked]);
    }
    e.target.value = '';
  };

  const onSubmit = async () => {
    setLotError('');
    setReasonError('');
    setQtyError('');
    if (!warrantyId) {
      setLotError('Chọn lô hàng liên quan.');
      return;
    }
    if (reason.trim().length < 3) {
      setReasonError('Nhập mô tả lỗi (tối thiểu 3 ký tự).');
      return;
    }
    let parsedQty: number | undefined;
    if (affectedQuantity.trim() !== '') {
      const n = Number(affectedQuantity);
      if (!Number.isFinite(n) || n <= 0) {
        setQtyError('Số lượng lỗi phải lớn hơn 0.');
        return;
      }
      if (selected && n > selected.quantity) {
        setQtyError(`Không vượt quá số lượng lô (${selected.quantity}).`);
        return;
      }
      parsedQty = n;
    }
    try {
      const created = await createMutation.mutateAsync({
        id: warrantyId,
        body: {
          reason: buildReason(reason, defectType, specs),
          note: note.trim() || undefined,
          submit: true,
          kind,
          defectType,
          severity,
          affectedQuantity: parsedQty,
          serialNumber: serialNumber.trim() || undefined,
          sentToSupplierDate: sentToSupplierDate || undefined,
          supplierContact: supplierContact.trim() || undefined,
          expectedReturnDate: expectedReturnDate || undefined,
        },
      });
      if (files.length > 0) {
        setUploading(true);
        let failedCount = 0;
        for (const file of files) {
          try {
            await uploadMutation.mutateAsync({ claimId: created.id, file });
          } catch {
            failedCount += 1;
          }
        }
        setUploading(false);
        if (failedCount > 0) {
          showToast(
            'warning',
            `Đã tạo phiếu ${created.ticketCode}, nhưng ${failedCount}/${files.length} tệp đính kèm tải lên không thành công.`,
          );
          onCreated();
          return;
        }
      }
      showToast(
        'success',
        `Đã tạo ${kind === 'warranty' ? 'phiếu bảo hành' : 'khiếu nại'} ${created.ticketCode}.`,
      );
      onCreated();
    } catch (err) {
      setUploading(false);
      showToast('error', getApiErrorMessage(err, 'Không tạo được khiếu nại bảo hành'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tạo khiếu nại bảo hành"
      subtitle="Lỗi vật lý, sai thông số kỹ thuật, hoặc hỏng chức năng sau khi nhận / sử dụng."
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          {canCreate && lots.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canSubmit}
              onClick={() => {
                void onSubmit();
              }}
            >
              {isSubmitting ? 'Đang lưu…' : kind === 'warranty' ? 'Lưu phiếu bảo hành' : 'Lưu khiếu nại'}
            </button>
          ) : null}
        </>
      }
    >
      {!canCreate ? (
        <EmptyState message="Bạn không có quyền tạo khiếu nại bảo hành." />
      ) : lots.length === 0 ? (
        <EmptyState message="Chưa có hồ sơ bảo hành để gắn khiếu nại. Đồng bộ từ PO đã nhận trước." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <WarrantyLotSelect
              lots={lots}
              value={warrantyId}
              onChange={id => {
                setWarrantyId(id);
                setLotError('');
                setQtyError('');
              }}
              error={lotError}
            />
          </div>
          {selected?.status === 'expired' ? (
            <div
              role="alert"
              className="md:col-span-2 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
              <span>
                Lô hàng này đã hết hạn bảo hành từ ngày{' '}
                <strong className="tabular-nums">
                  {formatDateCell(selected.warrantyEndDate ?? undefined)}
                </strong>
                . Bạn vẫn có thể tạo phiếu khiếu nại chất lượng hoặc sửa chữa ngoài bảo hành.
              </span>
            </div>
          ) : null}
          <div className="md:col-span-2">
            <FormField label="Loại phiếu" required>
              <div
                className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-1"
                role="radiogroup"
                aria-label="Loại phiếu"
              >
                {CLAIM_KIND_OPTIONS.map(option => {
                  const active = kind === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setKind(option.value)}
                      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-xs'
                          : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </FormField>
          </div>
          <FormField label="Nhà cung cấp">
            <input className="form-input" readOnly value={selected?.supplierName || ''} />
          </FormField>
          <FormField label="Hàng hoá">
            <input
              className="form-input"
              readOnly
              value={selected ? `${selected.materialCode || selected.code} ${selected.materialName}` : ''}
            />
          </FormField>
          <FormField label="Dự án">
            <input className="form-input" readOnly value={selected?.projectCode || ''} />
          </FormField>
          <FormField label="PO liên quan">
            <input className="form-input" readOnly value={selected?.poCode || ''} />
          </FormField>
          <FormField label="Ngày nhận hàng">
            <input
              className="form-input"
              readOnly
              value={selected ? formatDateCell(selected.deliveryDate ?? undefined) : ''}
            />
          </FormField>
          <FormField label="Thời hạn bảo hành (tháng)">
            <input
              className="form-input"
              readOnly
              value={selected ? String(selected.warrantyMonths) : ''}
            />
          </FormField>
          <FormField label="Loại lỗi" required>
            <select
              className="form-input"
              aria-label="Loại lỗi"
              value={defectType}
              onChange={e => setDefectType(e.target.value)}
            >
              {DEFECT_TYPE_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Mức độ nghiêm trọng" required>
            <select
              className="form-input"
              aria-label="Mức độ nghiêm trọng"
              value={severity}
              onChange={e => setSeverity(e.target.value)}
            >
              {SEVERITY_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </FormField>
          <FormField
            label={selected ? `Số lượng lỗi / gửi BH (tối đa ${selected.quantity} ${selected.unit})` : 'Số lượng lỗi / gửi BH'}
            error={qtyError}
          >
            <input
              className="form-input tabular-nums"
              type="number"
              min={0}
              step="any"
              max={selected?.quantity}
              value={affectedQuantity}
              onChange={e => {
                setAffectedQuantity(e.target.value);
                setQtyError('');
              }}
              placeholder="VD: 1"
            />
          </FormField>
          <FormField label="Số Serial / Mã thiết bị">
            <input
              className="form-input font-mono"
              value={serialNumber}
              onChange={e => setSerialNumber(e.target.value)}
              placeholder="VD: SN-2026-00142"
            />
          </FormField>
          <FormField label="Ngày gửi NCC">
            <input
              className="form-input"
              type="date"
              value={sentToSupplierDate}
              onChange={e => setSentToSupplierDate(e.target.value)}
            />
          </FormField>
          <FormField label="Ngày NCC hẹn trả">
            <input
              className="form-input"
              type="date"
              value={expectedReturnDate}
              onChange={e => setExpectedReturnDate(e.target.value)}
            />
          </FormField>
          <div className="md:col-span-2">
            <FormField label="Đầu mối NCC">
              <input
                className="form-input"
                value={supplierContact}
                onChange={e => setSupplierContact(e.target.value)}
                placeholder="Tên / SĐT người tiếp nhận bảo hành phía NCC"
              />
            </FormField>
          </div>
          <div className="md:col-span-2">
            <FormField label="Mô tả chi tiết lỗi" required error={reasonError}>
              <textarea
                className="form-input"
                value={reason}
                onChange={e => {
                  setReason(e.target.value);
                  setReasonError('');
                }}
              />
            </FormField>
          </div>
          {defectType === 'spec' ? (
            <div className="md:col-span-2">
              <p className="form-label">Bảng chỉ tiêu không đạt</p>
              <div className="overflow-x-auto table-scroll wms-inventory-table-wrap">
                <table className="wms-inventory-table wms-voucher-detail-table">
                  <thead>
                    <tr>
                      <th className="table-header-cell">Chỉ tiêu</th>
                      <th className="table-header-cell">Yêu cầu</th>
                      <th className="table-header-cell">Thực đo</th>
                      <th className="table-header-cell warranty-col-actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {specs.map((line, idx) => (
                      <tr key={idx} className="table-row">
                        <td className="table-cell">
                          <input
                            className="form-input"
                            value={line.parameter}
                            onChange={e => {
                              const next = [...specs];
                              next[idx] = { ...line, parameter: e.target.value };
                              setSpecs(next);
                            }}
                            aria-label={`Chỉ tiêu ${idx + 1}`}
                          />
                        </td>
                        <td className="table-cell">
                          <input
                            className="form-input"
                            value={line.required}
                            onChange={e => {
                              const next = [...specs];
                              next[idx] = { ...line, required: e.target.value };
                              setSpecs(next);
                            }}
                            aria-label={`Yêu cầu ${idx + 1}`}
                          />
                        </td>
                        <td className="table-cell">
                          <input
                            className="form-input"
                            value={line.actual}
                            onChange={e => {
                              const next = [...specs];
                              next[idx] = { ...line, actual: e.target.value };
                              setSpecs(next);
                            }}
                            aria-label={`Thực đo ${idx + 1}`}
                          />
                        </td>
                        <td className="table-cell warranty-col-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Xoá chỉ tiêu ${idx + 1}`}
                            onClick={() => setSpecs(specs.filter((_, i) => i !== idx))}
                            disabled={specs.length === 1}
                          >
                            <X size={14} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-2"
                onClick={() => setSpecs([...specs, emptySpec()])}
              >
                <Plus size={14} aria-hidden />
                Thêm chỉ tiêu
              </button>
            </div>
          ) : null}
          <div className="md:col-span-2">
            <FormField label="Ảnh / biên bản lỗi đính kèm">
              <div className="space-y-2">
                <label className="btn btn-secondary btn-sm inline-flex cursor-pointer items-center gap-1.5">
                  <Paperclip size={14} aria-hidden />
                  Chọn tệp đính kèm
                  <input
                    type="file"
                    multiple
                    className="sr-only"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                    onChange={onFilesSelected}
                  />
                </label>
                {files.length > 0 ? (
                  <ul className="space-y-1">
                    {files.map((file, idx) => (
                      <li
                        key={`${file.name}-${file.size}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-[var(--md-outline-variant)] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium">{file.name}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm shrink-0"
                          aria-label={`Bỏ tệp ${file.name}`}
                          onClick={() => setFiles(prev => prev.filter((_, i) => i !== idx))}
                        >
                          <X size={13} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </FormField>
          </div>
          <div className="md:col-span-2">
            <FormField label="Ghi chú thêm">
              <textarea
                className="form-input"
                value={note}
                onChange={e => setNote(e.target.value)}
              />
            </FormField>
          </div>
        </div>
      )}
    </Modal>
  );
}
