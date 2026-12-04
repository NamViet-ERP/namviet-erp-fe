import { useState, type ChangeEvent } from 'react';
import { Download, Paperclip, Trash2 } from 'lucide-react';
import FormField from '../../../components/ui/FormField';
import EmptyState from '../../../components/ui/EmptyState';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { formatDateCell, formatDateTimeVi } from '../../../lib/hrm/formatters';
import {
  useCloseWarrantyClaim,
  useDeleteWarrantyClaimAttachment,
  usePurchaseWarranty,
  useUpdatePurchaseWarranty,
  useUpdateWarrantyClaimProgress,
  useUploadWarrantyClaimAttachment,
} from '../../../hooks/usePurchaseWarranties';
import { purchaseWarrantiesService } from '../../../services/purchaseWarrantiesService';
import type { PurchaseWarrantyClaimApiDto } from '../../../types/api/purchasingApi';
import {
  RESOLUTION_OPTIONS,
  claimKindLabel,
  claimStatusLabel,
  defectTypeLabel,
  formatWarrantyCountdown,
  resolutionLabel,
  severityLabel,
  statusLabel,
  statusTone,
} from './warrantyLabels';

interface ProgressDraft {
  status: string;
  resolution: string;
  sentToSupplierDate: string;
  expectedReturnDate: string;
  supplierContact: string;
  affectedQuantity: string;
  serialNumber: string;
  resolutionNote: string;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isOpenClaimStatus(status: string): boolean {
  return status === 'submitted' || status === 'in_progress';
}

interface WarrantyDetailModalProps {
  selectedId: string | null;
  canUpdate: boolean;
  onClose: () => void;
}

export default function WarrantyDetailModal({
  selectedId,
  canUpdate,
  onClose,
}: WarrantyDetailModalProps) {
  const detailQuery = usePurchaseWarranty(selectedId ?? undefined);
  const updateMutation = useUpdatePurchaseWarranty();
  const closeClaimMutation = useCloseWarrantyClaim();
  const progressMutation = useUpdateWarrantyClaimProgress();
  const uploadAttachmentMutation = useUploadWarrantyClaimAttachment();
  const deleteAttachmentMutation = useDeleteWarrantyClaimAttachment();
  const data = detailQuery.data;

  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [anchorType, setAnchorType] = useState('delivery');
  const [acceptanceDate, setAcceptanceDate] = useState('');
  const [closeClaimId, setCloseClaimId] = useState<string | null>(null);
  const [serviceRating, setServiceRating] = useState('5');
  const [serviceNote, setServiceNote] = useState('');
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [progressDraft, setProgressDraft] = useState<ProgressDraft | null>(null);
  const [hydratedDataId, setHydratedDataId] = useState<string | null>(null);

  if (data && data.id !== hydratedDataId) {
    setHydratedDataId(data.id);
    setWarrantyMonths(String(data.warrantyMonths || 12));
    setAnchorType(data.anchorType || 'delivery');
    setAcceptanceDate(data.acceptanceDate?.slice(0, 10) ?? '');
  }

  const onSaveMeta = async () => {
    if (!selectedId) return;
    const months = Number(warrantyMonths);
    if (!Number.isFinite(months) || months < 0 || months > 120) {
      showToast('error', 'Số tháng BH phải từ 0 đến 120.');
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: selectedId,
        body: {
          warrantyMonths: months,
          anchorType,
          acceptanceDate: acceptanceDate || null,
        },
      });
      showToast('success', 'Đã cập nhật hồ sơ bảo hành.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không cập nhật được hồ sơ BH'));
    }
  };

  const onConfirmCloseClaim = async () => {
    if (!closeClaimId) return;
    const rating = Number(serviceRating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      showToast('error', 'Đánh giá dịch vụ BH phải từ 1 đến 5.');
      return;
    }
    try {
      await closeClaimMutation.mutateAsync({
        claimId: closeClaimId,
        body: { serviceRating: rating, serviceNote: serviceNote.trim() || null },
      });
      setCloseClaimId(null);
      setServiceRating('5');
      setServiceNote('');
      showToast('success', 'Đã đóng phiếu và lưu đánh giá dịch vụ.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không đóng được phiếu'));
    }
  };

  const openProgressEditor = (claim: PurchaseWarrantyClaimApiDto) => {
    if (editingClaimId === claim.id) {
      setEditingClaimId(null);
      setProgressDraft(null);
      return;
    }
    setEditingClaimId(claim.id);
    setProgressDraft({
      status: claim.status === 'submitted' ? 'in_progress' : claim.status,
      resolution: claim.resolution ?? '',
      sentToSupplierDate: claim.sentToSupplierDate?.slice(0, 10) ?? '',
      expectedReturnDate: claim.expectedReturnDate?.slice(0, 10) ?? '',
      supplierContact: claim.supplierContact ?? '',
      affectedQuantity: claim.affectedQuantity != null ? String(claim.affectedQuantity) : '',
      serialNumber: claim.serialNumber ?? '',
      resolutionNote: claim.resolutionNote ?? '',
    });
  };

  const onSaveProgress = async (claimId: string) => {
    if (!progressDraft) return;
    let parsedQty: number | null = null;
    if (progressDraft.affectedQuantity.trim() !== '') {
      const n = Number(progressDraft.affectedQuantity);
      if (!Number.isFinite(n) || n <= 0) {
        showToast('error', 'Số lượng lỗi phải lớn hơn 0.');
        return;
      }
      if (data && n > data.quantity) {
        showToast('error', `Số lượng lỗi không vượt quá số lượng lô (${data.quantity}).`);
        return;
      }
      parsedQty = n;
    }
    try {
      await progressMutation.mutateAsync({
        claimId,
        body: {
          status: progressDraft.status || undefined,
          resolution: progressDraft.resolution || null,
          resolutionNote: progressDraft.resolutionNote.trim() || null,
          sentToSupplierDate: progressDraft.sentToSupplierDate || null,
          expectedReturnDate: progressDraft.expectedReturnDate || null,
          supplierContact: progressDraft.supplierContact.trim() || null,
          affectedQuantity: parsedQty,
          serialNumber: progressDraft.serialNumber.trim() || null,
        },
      });
      setEditingClaimId(null);
      setProgressDraft(null);
      showToast('success', 'Đã cập nhật tiến độ xử lý NCC.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không cập nhật được tiến độ xử lý'));
    }
  };

  const onUploadAttachment = async (claimId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await uploadAttachmentMutation.mutateAsync({ claimId, file });
      showToast('success', `Đã đính kèm tệp ${file.name}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không tải lên được tệp đính kèm'));
    }
  };

  const onDeleteAttachment = async (claimId: string, attachmentId: string, fileName: string) => {
    try {
      await deleteAttachmentMutation.mutateAsync({ claimId, attachmentId });
      showToast('success', `Đã xoá tệp ${fileName}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không xoá được tệp đính kèm'));
    }
  };

  const onDownloadAttachment = async (claimId: string, attachmentId: string, fileName: string) => {
    try {
      await purchaseWarrantiesService.downloadClaimAttachment(claimId, attachmentId, fileName);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không tải được tệp đính kèm'));
    }
  };

  const warrantyCountdown = data
    ? formatWarrantyCountdown(data.warrantyEndDate, data.daysRemaining, data.status)
    : null;

  return (
    <>
      <Modal
        isOpen={Boolean(selectedId)}
        onClose={onClose}
        title={data ? `Bảo hành ${data.code}` : 'Chi tiết bảo hành'}
        size="lg"
      >
        {detailQuery.isLoading || !data ? (
          <EmptyState message={detailQuery.isLoading ? 'Đang tải…' : 'Không tìm thấy hồ sơ.'} />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-[var(--md-on-surface-variant)]">PO / VT</div>
                <div className="font-semibold">
                  {data.poCode} · {data.materialName}
                </div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">NCC / Dự án</div>
                <div className="font-semibold">
                  {data.supplierName || '-'} · {data.projectCode || '-'}
                </div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Ngày giao / Hạn BH</div>
                <div className="font-semibold tabular-nums">
                  {formatDateCell(data.deliveryDate ?? undefined)} → {formatDateCell(data.warrantyEndDate ?? undefined)}
                </div>
              </div>
              <div>
                <div className="text-[var(--md-on-surface-variant)]">Trạng thái</div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`pur-erp__pill pur-erp__pill--${statusTone(data.status)}`}>
                    {statusLabel(data.status)}
                  </span>
                  {warrantyCountdown ? (
                    <span
                      className={`text-xs tabular-nums ${
                        warrantyCountdown.tone === 'danger'
                          ? 'font-medium text-[var(--md-error)]'
                          : warrantyCountdown.tone === 'warn'
                            ? 'font-medium text-amber-700 dark:text-amber-300'
                            : 'text-[var(--md-on-surface-variant)]'
                      }`}
                    >
                      {warrantyCountdown.text}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {canUpdate ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-[var(--md-outline-variant)] pt-3">
                <FormField label="Số tháng BH">
                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    max={120}
                    value={warrantyMonths}
                    onChange={e => setWarrantyMonths(e.target.value)}
                  />
                </FormField>
                <FormField label="Mốc tính hạn">
                  <select
                    className="form-input"
                    aria-label="Mốc tính hạn"
                    value={anchorType}
                    onChange={e => setAnchorType(e.target.value)}
                  >
                    <option value="delivery">Giao hàng</option>
                    <option value="acceptance">Nghiệm thu</option>
                  </select>
                </FormField>
                <FormField label="Ngày nghiệm thu">
                  <input
                    className="form-input"
                    type="date"
                    value={acceptanceDate}
                    onChange={e => setAcceptanceDate(e.target.value)}
                  />
                </FormField>
                <div className="md:col-span-3">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={updateMutation.isPending}
                    onClick={() => {
                      void onSaveMeta();
                    }}
                  >
                    Lưu mốc / tháng BH
                  </button>
                </div>
              </div>
            ) : null}

            <div className="border-t border-[var(--md-outline-variant)] pt-3">
              <h3 className="purchasing-section-title">Lịch sử khiếu nại bảo hành</h3>
              {data.claims.length === 0 ? (
                <p className="text-sm text-[var(--md-on-surface-variant)]">Chưa có phiếu.</p>
              ) : (
                <ul className="space-y-3">
                  {data.claims.map(claim => {
                    const isOpen = isOpenClaimStatus(claim.status);
                    const isEditing = editingClaimId === claim.id && progressDraft !== null;
                    const attachments = claim.attachments ?? [];
                    return (
                    <li
                      key={claim.id}
                      className="space-y-2.5 rounded-lg border border-[var(--md-outline-variant)] px-3 py-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold">{claim.ticketCode}</span>
                            <span className={`pur-erp__pill pur-erp__pill--${statusTone(claim.status)}`}>
                              {claimStatusLabel(claim.status)}
                            </span>
                            {claim.isOverdueReturn ? (
                              <span className="pur-erp__pill pur-erp__pill--danger">Quá hạn trả</span>
                            ) : null}
                          </div>
                          <div className="text-sm whitespace-pre-line">{claim.reason}</div>
                          <div className="text-xs text-[var(--md-on-surface-variant)]">
                            {claimKindLabel(claim.kind ?? 'warranty')} · {claim.createdByName} · {formatDateTimeVi(claim.createdAt)}
                            {claim.defectType ? ` · ${defectTypeLabel(claim.defectType)}` : ''}
                            {claim.severity ? ` · ${severityLabel(claim.severity)}` : ''}
                            {claim.serviceRating != null ? ` · Đánh giá DV: ${claim.serviceRating}/5` : ''}
                          </div>
                        </div>
                        {canUpdate && isOpen ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={progressMutation.isPending}
                              onClick={() => openProgressEditor(claim)}
                            >
                              {isEditing ? 'Ẩn cập nhật' : 'Cập nhật tiến độ NCC'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={closeClaimMutation.isPending}
                              onClick={() => {
                                setCloseClaimId(claim.id);
                                setServiceRating('5');
                                setServiceNote('');
                              }}
                            >
                              Đóng phiếu
                            </button>
                          </div>
                        ) : null}
                      </div>

                      {(claim.affectedQuantity != null ||
                        claim.serialNumber ||
                        claim.sentToSupplierDate ||
                        claim.supplierContact ||
                        claim.expectedReturnDate ||
                        claim.resolution ||
                        claim.resolutionNote) ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5 rounded-md bg-[var(--md-surface-container-low)] px-2.5 py-2 text-xs">
                          {claim.affectedQuantity != null ? (
                            <div>
                              <span className="text-[var(--md-on-surface-variant)]">SL lỗi: </span>
                              <span className="font-semibold tabular-nums">
                                {claim.affectedQuantity} {data.unit}
                              </span>
                            </div>
                          ) : null}
                          {claim.serialNumber ? (
                            <div>
                              <span className="text-[var(--md-on-surface-variant)]">Serial: </span>
                              <span className="font-mono font-semibold">{claim.serialNumber}</span>
                            </div>
                          ) : null}
                          {claim.sentToSupplierDate ? (
                            <div>
                              <span className="text-[var(--md-on-surface-variant)]">Ngày gửi NCC: </span>
                              <span className="font-semibold tabular-nums">
                                {formatDateCell(claim.sentToSupplierDate)}
                              </span>
                            </div>
                          ) : null}
                          {claim.supplierContact ? (
                            <div>
                              <span className="text-[var(--md-on-surface-variant)]">Đầu mối NCC: </span>
                              <span className="font-semibold">{claim.supplierContact}</span>
                            </div>
                          ) : null}
                          {claim.expectedReturnDate ? (
                            <div>
                              <span className="text-[var(--md-on-surface-variant)]">Ngày hẹn trả: </span>
                              <span
                                className={`font-semibold tabular-nums ${
                                  claim.isOverdueReturn ? 'text-[var(--md-error)]' : ''
                                }`}
                              >
                                {formatDateCell(claim.expectedReturnDate)}
                              </span>
                            </div>
                          ) : null}
                          {claim.resolution ? (
                            <div>
                              <span className="text-[var(--md-on-surface-variant)]">Phương án NCC: </span>
                              <span className="font-semibold">{resolutionLabel(claim.resolution)}</span>
                            </div>
                          ) : null}
                          {claim.resolutionNote ? (
                            <div className="sm:col-span-2 md:col-span-3">
                              <span className="text-[var(--md-on-surface-variant)]">Ghi chú xử lý: </span>
                              <span>{claim.resolutionNote}</span>
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {(attachments.length > 0 || canUpdate) ? (
                        <div className="space-y-1.5 border-t border-[var(--md-outline-variant)]/60 pt-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                              Ảnh / tài liệu lỗi ({attachments.length})
                            </span>
                            {canUpdate ? (
                              <label className="btn btn-ghost btn-sm inline-flex cursor-pointer items-center gap-1 text-xs">
                                <Paperclip size={13} aria-hidden />
                                + Đính kèm file
                                <input
                                  type="file"
                                  className="sr-only"
                                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                                  disabled={uploadAttachmentMutation.isPending}
                                  onChange={e => {
                                    void onUploadAttachment(claim.id, e);
                                  }}
                                />
                              </label>
                            ) : null}
                          </div>
                          {attachments.length > 0 ? (
                            <ul className="flex flex-wrap gap-2">
                              {attachments.map(att => (
                                <li
                                  key={att.id}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2 py-1 text-xs"
                                >
                                  <button
                                    type="button"
                                    className="inline-flex items-center gap-1 font-medium text-[var(--md-primary)] hover:underline"
                                    onClick={() => {
                                      void onDownloadAttachment(claim.id, att.id, att.fileName);
                                    }}
                                  >
                                    <Download size={12} aria-hidden />
                                    <span className="max-w-[12rem] truncate">{att.fileName}</span>
                                  </button>
                                  <span className="text-[var(--md-on-surface-variant)] tabular-nums">
                                    ({formatFileSize(att.sizeBytes)})
                                  </span>
                                  {canUpdate ? (
                                    <button
                                      type="button"
                                      className="text-[var(--md-on-surface-variant)] hover:text-[var(--md-error)]"
                                      aria-label={`Xoá tệp ${att.fileName}`}
                                      disabled={deleteAttachmentMutation.isPending}
                                      onClick={() => {
                                        void onDeleteAttachment(claim.id, att.id, att.fileName);
                                      }}
                                    >
                                      <Trash2 size={12} aria-hidden />
                                    </button>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ) : null}

                      {isEditing ? (
                        <div className="space-y-3 border-t border-[var(--md-outline-variant)] pt-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            <FormField label="Trạng thái xử lý">
                              <select
                                className="form-input"
                                aria-label="Trạng thái xử lý"
                                value={progressDraft.status}
                                onChange={e =>
                                  setProgressDraft(prev => (prev ? { ...prev, status: e.target.value } : prev))
                                }
                              >
                                <option value="submitted">Đã gửi</option>
                                <option value="in_progress">NCC đang xử lý</option>
                              </select>
                            </FormField>
                            <FormField label="Phương án NCC">
                              <select
                                className="form-input"
                                aria-label="Phương án NCC"
                                value={progressDraft.resolution}
                                onChange={e =>
                                  setProgressDraft(prev => (prev ? { ...prev, resolution: e.target.value } : prev))
                                }
                              >
                                <option value="">Chưa xác định</option>
                                {RESOLUTION_OPTIONS.map(o => (
                                  <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                              </select>
                            </FormField>
                            <FormField label="Ngày gửi NCC">
                              <input
                                className="form-input"
                                type="date"
                                value={progressDraft.sentToSupplierDate}
                                onChange={e =>
                                  setProgressDraft(prev =>
                                    prev ? { ...prev, sentToSupplierDate: e.target.value } : prev,
                                  )
                                }
                              />
                            </FormField>
                            <FormField label="Ngày NCC hẹn trả">
                              <input
                                className="form-input"
                                type="date"
                                value={progressDraft.expectedReturnDate}
                                onChange={e =>
                                  setProgressDraft(prev =>
                                    prev ? { ...prev, expectedReturnDate: e.target.value } : prev,
                                  )
                                }
                              />
                            </FormField>
                            <FormField label="Đầu mối NCC">
                              <input
                                className="form-input"
                                value={progressDraft.supplierContact}
                                onChange={e =>
                                  setProgressDraft(prev =>
                                    prev ? { ...prev, supplierContact: e.target.value } : prev,
                                  )
                                }
                                placeholder="Tên / SĐT người tiếp nhận"
                              />
                            </FormField>
                            <FormField label={`Số lượng lỗi (tối đa ${data.quantity} ${data.unit})`}>
                              <input
                                className="form-input tabular-nums"
                                type="number"
                                min={0}
                                step="any"
                                max={data.quantity}
                                value={progressDraft.affectedQuantity}
                                onChange={e =>
                                  setProgressDraft(prev =>
                                    prev ? { ...prev, affectedQuantity: e.target.value } : prev,
                                  )
                                }
                              />
                            </FormField>
                            <FormField label="Số Serial / Mã thiết bị">
                              <input
                                className="form-input font-mono"
                                value={progressDraft.serialNumber}
                                onChange={e =>
                                  setProgressDraft(prev =>
                                    prev ? { ...prev, serialNumber: e.target.value } : prev,
                                  )
                                }
                              />
                            </FormField>
                            <div className="md:col-span-2">
                              <FormField label="Ghi chú xử lý">
                                <textarea
                                  className="form-input min-h-[3rem]"
                                  value={progressDraft.resolutionNote}
                                  onChange={e =>
                                    setProgressDraft(prev =>
                                      prev ? { ...prev, resolutionNote: e.target.value } : prev,
                                    )
                                  }
                                  placeholder="Tiến độ kiểm tra, phương án sửa chữa / thay thế từ NCC"
                                />
                              </FormField>
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={progressMutation.isPending}
                              onClick={() => {
                                setEditingClaimId(null);
                                setProgressDraft(null);
                              }}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={progressMutation.isPending}
                              onClick={() => {
                                void onSaveProgress(claim.id);
                              }}
                            >
                              {progressMutation.isPending ? 'Đang lưu…' : 'Lưu tiến độ'}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(closeClaimId)}
        onClose={() => {
          if (!closeClaimMutation.isPending) setCloseClaimId(null);
        }}
        title="Đóng phiếu và đánh giá dịch vụ"
        size="sm"
      >
        <div className="space-y-3">
          <p className="text-sm text-[var(--md-on-surface-variant)]">
            Đánh giá dịch vụ nhà cung cấp trước khi đóng phiếu.
          </p>
          <FormField label="Điểm dịch vụ (1-5)" required>
            <select
              className="form-input"
              aria-label="Điểm dịch vụ (1-5)"
              value={serviceRating}
              onChange={e => setServiceRating(e.target.value)}
            >
              {[5, 4, 3, 2, 1].map(n => (
                <option key={n} value={String(n)}>{n}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Ghi chú đánh giá">
            <textarea
              className="form-input min-h-[3.5rem]"
              value={serviceNote}
              onChange={e => setServiceNote(e.target.value)}
              placeholder="Thời gian phản hồi, chất lượng sửa chữa"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={closeClaimMutation.isPending}
              onClick={() => setCloseClaimId(null)}
            >
              Hủy
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={closeClaimMutation.isPending}
              onClick={() => {
                void onConfirmCloseClaim();
              }}
            >
              {closeClaimMutation.isPending ? 'Đang lưu…' : 'Đóng phiếu'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
