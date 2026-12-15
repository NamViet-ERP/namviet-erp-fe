import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import Button from '../../../components/ui/Button';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { ImageLightbox } from '../../../components/ui/ImageLightbox';
import Modal from '../../../components/ui/Modal';
import { showToast } from '../../../components/ui/Toast';
import { usePurchasePaymentDocTypes } from '../../../hooks/usePurchasePaymentDocTypes';
import { getApiErrorMessage, saveBlob } from '../../../lib/apiClient';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import {
  resolvePaymentDocTypeLabel,
  type PurchasePaymentDocTypeDto,
} from '../../../services/purchasePaymentDocTypesService';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import { queryKeys } from '../../../services/queryKeys';
import type {
  PurchaseOrderInstallmentApiDto,
  PurchaseOrderInstallmentDocumentApiDto,
} from '../../../types/api/purchasingApi';

const ACCEPTED_DOCUMENTS =
  '.jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.rtf,.xls,.xlsx,.xlsm,.xlsb,.csv,.ppt,.pptx,.txt';

function isImageDocument(
  doc: Pick<PurchaseOrderInstallmentDocumentApiDto, 'contentType' | 'fileName'>,
): boolean {
  return Boolean(
    doc.contentType?.toLowerCase().startsWith('image/')
    || /\.(jpe?g|png|webp|gif)$/i.test(doc.fileName),
  );
}

function statusLabel(status: string): string {
  if (status === 'open') return 'Đang mở';
  if (status === 'completed') return 'Đã hoàn thành';
  if (status === 'locked') return 'Chưa mở';
  return status;
}

type StageProps = {
  poCode: string;
  installment: PurchaseOrderInstallmentApiDto;
  docTypes?: PurchasePaymentDocTypeDto[];
  canManage: boolean;
  onRefresh: () => Promise<unknown>;
};

function PoInstallmentStage({
  poCode,
  installment,
  docTypes,
  canManage,
  onRefresh,
}: StageProps) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrderInstallmentDocumentApiDto | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PurchaseOrderInstallmentDocumentApiDto | null>(null);
  const [imageUrls, setImageUrls] = useState<Record<number, string>>({});
  const [imageFailed, setImageFailed] = useState<Record<number, boolean>>({});
  const isOpen = installment.status === 'open';
  const canEdit = canManage && isOpen;
  const requiredTypes = useMemo(
    () => installment.requiredDocTypes.map(type => type.toUpperCase()),
    [installment.requiredDocTypes],
  );
  const imageDocs = useMemo(
    () => installment.documents.filter(isImageDocument),
    [installment.documents],
  );
  const lightboxItems = useMemo(
    () => imageDocs
      .filter(doc => Boolean(imageUrls[doc.id]))
      .map(doc => ({
        id: String(doc.id),
        url: imageUrls[doc.id],
        fileName: doc.fileName,
      })),
    [imageDocs, imageUrls],
  );
  const activeLightboxIndex = previewDoc
    ? lightboxItems.findIndex(item => item.id === String(previewDoc.id))
    : -1;
  const showImageLightbox = activeLightboxIndex >= 0;
  const showFallbackModal = Boolean(previewDoc && !showImageLightbox);
  const imageDocsRef = useRef(imageDocs);
  imageDocsRef.current = imageDocs;
  const imageDocIdsKey = imageDocs.map(doc => doc.id).join(',');

  useEffect(() => {
    let alive = true;
    const created: string[] = [];
    const docsToLoad = imageDocsRef.current;

    if (docsToLoad.length === 0) {
      setImageUrls({});
      setImageFailed({});
      return () => { alive = false; };
    }

    void (async () => {
      const nextUrls: Record<number, string> = {};
      const nextFailed: Record<number, boolean> = {};
      await Promise.all(
        docsToLoad.map(async doc => {
          try {
            const blob = await purchaseOrdersService.downloadInstallmentDocument(
              poCode,
              installment.stageNumber,
              doc.id,
            );
            if (!alive || !blob) return;
            const url = URL.createObjectURL(blob);
            created.push(url);
            nextUrls[doc.id] = url;
          } catch {
            if (!alive) return;
            nextFailed[doc.id] = true;
          }
        }),
      );
      if (!alive) {
        for (const url of created) URL.revokeObjectURL(url);
        return;
      }
      setImageUrls(nextUrls);
      setImageFailed(nextFailed);
    })();

    return () => {
      alive = false;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [poCode, installment.stageNumber, imageDocIdsKey]);

  const uploadBatch = async (docType: string, files: File[]) => {
    if (files.length === 0) return;
    setBusy(`upload-${docType}`);
    let uploadedCount = 0;
    let firstError: unknown = null;
    try {
      for (const file of files) {
        try {
          await purchaseOrdersService.uploadInstallmentDocument(
            poCode,
            installment.stageNumber,
            file,
            docType,
          );
          uploadedCount += 1;
        } catch (err) {
          if (!firstError) firstError = err;
        }
      }
      if (uploadedCount > 0) {
        await Promise.all([
          onRefresh(),
          queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.attachments(poCode) }),
        ]);
        const label = resolvePaymentDocTypeLabel(docType, docTypes);
        showToast(
          'success',
          uploadedCount === 1
            ? `Đã tải chứng từ ${label}.`
            : `Đã tải ${uploadedCount} chứng từ ${label}.`,
        );
      }
      if (firstError) {
        showToast('error', getApiErrorMessage(firstError, 'Không tải được chứng từ.'));
      }
    } finally {
      setBusy('');
    }
  };

  const download = async (document: PurchaseOrderInstallmentDocumentApiDto) => {
    setBusy(`download-${document.id}`);
    try {
      const blob = await purchaseOrdersService.downloadInstallmentDocument(
        poCode,
        installment.stageNumber,
        document.id,
      );
      await saveBlob(blob, document.fileName);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không tải được chứng từ.'));
    } finally {
      setBusy('');
    }
  };

  const deleteDocument = async () => {
    if (!deleteTarget) return;
    setBusy(`delete-${deleteTarget.id}`);
    try {
      await purchaseOrdersService.deleteInstallmentDocument(
        poCode,
        installment.stageNumber,
        deleteTarget.id,
      );
      setDeleteTarget(null);
      await onRefresh();
      showToast('success', 'Đã xóa chứng từ.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không xóa được chứng từ.'));
    } finally {
      setBusy('');
    }
  };

  const complete = async () => {
    setBusy('complete');
    try {
      await purchaseOrdersService.completeInstallment(poCode, installment.stageNumber);
      await onRefresh();
      showToast('success', `Đã hoàn thành đợt ${installment.stageNumber}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể hoàn thành đợt thanh toán.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <article className={`po-installment-stage po-installment-stage--${installment.status}`}>
      <header className="po-installment-stage__head">
        <div className="po-installment-stage__identity">
          <strong>Đợt {installment.stageNumber}</strong>
          <span className="po-installment-stage__percent">{installment.percent}%</span>
          <span className={`po-installment-stage__status is-${installment.status}`}>
            {statusLabel(installment.status)}
          </span>
        </div>
        {canEdit ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={Boolean(busy)}
            onClick={() => { void complete(); }}
          >
            {busy === 'complete' ? 'Đang hoàn thành…' : 'Hoàn thành đợt'}
          </button>
        ) : null}
      </header>

      {requiredTypes.length === 0 ? (
        <p className="pur-detail__muted">Đợt này không yêu cầu chứng từ.</p>
      ) : (
        <div className="po-installment-stage__rows">
          {requiredTypes.map(docType => {
            const documents = installment.documents.filter(
              document => document.docType.toUpperCase() === docType,
            );
            const rowBusy = busy === `upload-${docType}`;
            return (
              <div key={docType} className="po-installment-doc-row">
                <div className="po-installment-doc-row__head">
                  <span className="po-installment-doc-row__type">{resolvePaymentDocTypeLabel(docType, docTypes)}</span>
                  <span className="po-installment-doc-row__required">Bắt buộc</span>
                </div>

                {canEdit ? (
                  <label className={`pending-evidence__zone${rowBusy ? ' is-disabled' : ''}`}>
                    <Upload size={20} aria-hidden />
                    <span className="pending-evidence__zone-hint">
                      {rowBusy ? 'Đang tải…' : 'Chọn file hoặc ảnh (PDF, Word, Excel, JPG, PNG…)'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPTED_DOCUMENTS}
                      multiple
                      className="pending-evidence__input"
                      disabled={Boolean(busy)}
                      onChange={event => {
                        const files = event.target.files ? Array.from(event.target.files) : [];
                        event.target.value = '';
                        if (files.length > 0) void uploadBatch(docType, files);
                      }}
                    />
                  </label>
                ) : null}

                {documents.length === 0 ? (
                  <p className="pending-evidence__empty">Chưa có file.</p>
                ) : (
                  <ul className="pending-evidence__docs" aria-label={`Chứng từ ${resolvePaymentDocTypeLabel(docType, docTypes)}`}>
                    {documents.map(document => {
                      const isImage = isImageDocument(document);
                      const thumbUrl = imageUrls[document.id];
                      const thumbFailed = imageFailed[document.id];
                      return (
                        <li key={document.id} className="pending-evidence__doc">
                          {isImage ? (
                            <button
                              type="button"
                              className="po-installment-doc__thumb-btn"
                              title={`Xem ảnh ${document.fileName}`}
                              aria-label={`Xem ảnh ${document.fileName}`}
                              onClick={() => setPreviewDoc(document)}
                            >
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={document.fileName}
                                  className="po-installment-doc__thumb"
                                />
                              ) : thumbFailed ? (
                                <ImageIcon size={16} aria-hidden />
                              ) : (
                                <span className="po-installment-doc__thumb--loading" aria-label="Đang tải ảnh">
                                  …
                                </span>
                              )}
                            </button>
                          ) : (
                            <span className="pending-evidence__doc-icon" aria-hidden>
                              <FileText size={16} />
                            </span>
                          )}
                          <div className="pending-evidence__doc-body">
                            <button
                              type="button"
                              className="pending-evidence__name pending-evidence__name--link"
                              disabled={Boolean(busy)}
                              onClick={() => {
                                if (isImage) {
                                  setPreviewDoc(document);
                                  return;
                                }
                                void download(document);
                              }}
                            >
                              {document.fileName}
                            </button>
                            <span className="pending-evidence__size">
                              {formatDateTimeVi(document.uploadedAt) ?? ''}
                              {document.uploadedByName ? ` · ${document.uploadedByName}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={Boolean(busy)}
                            title={`Tải ${document.fileName}`}
                            aria-label={`Tải ${document.fileName}`}
                            onClick={() => { void download(document); }}
                          >
                            <Download size={14} aria-hidden />
                          </button>
                          {canEdit ? (
                            <button
                              type="button"
                              className="pending-evidence__remove"
                              disabled={Boolean(busy)}
                              title={`Xóa ${document.fileName}`}
                              aria-label={`Xóa ${document.fileName}`}
                              onClick={() => setDeleteTarget(document)}
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!isOpen ? (
        <p className="po-installment-stage__notice">
          {installment.status === 'completed'
            ? 'Đợt đã hoàn thành. Chứng từ chỉ được xem và tải xuống.'
            : 'Đợt sẽ được mở sau khi hoàn thành đợt trước.'}
        </p>
      ) : (
        <p className="po-installment-stage__notice">
          Loại chứng từ đã cố định lúc tạo PO — chỉ được tải/xóa file theo loại đã chọn.
        </p>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => { void deleteDocument(); }}
        title="Xóa chứng từ"
        message={deleteTarget ? `Bạn có chắc muốn xóa “${deleteTarget.fileName}”?` : ''}
        confirmLabel="Xóa"
        variant="danger"
      />

      <ImageLightbox
        isOpen={showImageLightbox}
        items={lightboxItems}
        activeIndex={activeLightboxIndex >= 0 ? activeLightboxIndex : 0}
        onChangeIndex={index => {
          const targetItem = lightboxItems[index];
          if (!targetItem) return;
          const found = imageDocs.find(d => String(d.id) === targetItem.id);
          if (found) setPreviewDoc(found);
        }}
        onClose={() => setPreviewDoc(null)}
        onDownload={item => {
          const found = imageDocs.find(d => String(d.id) === item.id);
          if (found) void download(found);
        }}
      />

      <Modal
        isOpen={showFallbackModal}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.fileName ?? 'Xem ảnh chứng từ'}
        size="lg"
        footer={previewDoc ? (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outlined"
              size="sm"
              onClick={() => setPreviewDoc(null)}
            >
              Đóng
            </Button>
            <Button
              type="button"
              variant="filled"
              size="sm"
              leftIcon={Download}
              disabled={Boolean(busy)}
              onClick={() => { void download(previewDoc); }}
            >
              Tải xuống
            </Button>
          </div>
        ) : null}
      >
        {previewDoc ? (
          <div className="po-installment-doc__preview">
            {imageFailed[previewDoc.id] ? (
              <p className="pur-detail__muted">
                Không tải được ảnh xem trước. Bạn có thể bấm Tải xuống để mở tệp.
              </p>
            ) : (
              <p className="pur-detail__muted">Đang tải ảnh…</p>
            )}
          </div>
        ) : null}
      </Modal>
    </article>
  );
}

type Props = {
  poCode: string;
  installments: PurchaseOrderInstallmentApiDto[];
  canManage: boolean;
  onRefresh: () => Promise<unknown>;
};

export function PoInstallmentsSection({
  poCode,
  installments,
  canManage,
  onRefresh,
}: Props) {
  const { data: docTypes } = usePurchasePaymentDocTypes();

  return (
    <section className="pur-detail__card" aria-label="Các đợt thanh toán">
      <div className="po-installment-section__head">
        <div>
          <h2 className="purchasing-section-title mb-0">Các đợt thanh toán</h2>
          <p className="pur-detail__muted mt-1">
            Chứng từ bổ sung theo từng đợt. DNTT chỉ tạo được khi đủ file bắt buộc của đợt.
          </p>
        </div>
      </div>

      {installments.length === 0 ? (
        <p className="pur-detail__muted">Đơn hàng chưa có tiến độ thanh toán.</p>
      ) : (
        <div className="po-installment-section__grid">
          {installments.map(installment => (
            <PoInstallmentStage
              key={`${installment.id}-${installment.status}-${installment.documents.length}`}
              poCode={poCode}
              installment={installment}
              docTypes={docTypes}
              canManage={canManage}
              onRefresh={onRefresh}
            />
          ))}
        </div>
      )}
    </section>
  );
}
