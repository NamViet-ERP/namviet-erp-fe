import { useState } from 'react';
import type { Export } from '../../../types';
import { Download, FileText, Pencil, Trash2 } from 'lucide-react';
import AdminUnapproveAction from '../../../components/shared/AdminUnapproveAction';
import Button from '../../../components/ui/Button';
import { showToast } from '../../../components/ui/Toast';
import { usePermission } from '../../../hooks/usePermission';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import VoucherDetailModal from '../../../components/warehouse/VoucherDetailModal';
import VoucherDetailFooter from '../../../components/warehouse/VoucherDetailFooter';
import { displayValue } from '../../../components/warehouse/voucherDetailUtils';
import { exportProjectLabel, exportStatusHint } from './exportUtils';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { getVoucherCreatedAt } from '../../../lib/wms/voucherDateUtils';
import { printVoucherWithFeedback } from '../../../lib/wms/printVoucher';
import { buildExportPrintPayload } from '../../../lib/wms/voucherPrintBuilders';
import { exportsService } from '../../../services/exportsService';

interface ExportDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  selected: Export | null;
  isSubmitPending: boolean;
  isApprovePending: boolean;
  isUnapprovePending?: boolean;
  onSubmit: (exp: Export) => void;
  onApprove: (exp: Export) => void;
  onUnapprove?: (exp: Export) => Promise<void> | void;
  onEdit?: (exp: Export) => void;
  onDelete?: (exp: Export) => void;
}

export default function ExportDetailModal({
  isOpen,
  onClose,
  selected,
  isSubmitPending,
  isApprovePending,
  isUnapprovePending = false,
  onSubmit,
  onApprove,
  onUnapprove,
  onEdit,
  onDelete,
}: ExportDetailModalProps) {
  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
  if (!selected) return null;

  const handleDownloadExcel = async () => {
    if (isDownloadingExcel) return;
    setIsDownloadingExcel(true);
    try {
      const ok = await exportsService.downloadExcel(selected.id, selected.voucherCode);
      if (ok) showToast('success', `Đã xuất Excel ${selected.voucherCode}.`);
    } catch (err) {
      showApiErrorToast(err, 'Không thể xuất Excel phiếu xuất kho');
    } finally {
      setIsDownloadingExcel(false);
    }
  };

  const canEdit =
    Boolean(onEdit)
    && !selected.isDirectProcurement
    && (selected.status === 'draft' || selected.status === 'pending')
    && (isAdmin || has('wms.exports.update'));
  const canDeleteDraft = Boolean(onDelete) && !selected.isDirectProcurement && selected.status === 'draft' && (isAdmin || has('wms.exports.create'));
  const canCancelPending = Boolean(onDelete) && !selected.isDirectProcurement && selected.status === 'pending' && (isAdmin || has('wms.exports.cancel_pending'));
  const showDeleteAction = canDeleteDraft || canCancelPending;

  return (
    <VoucherDetailModal
      isOpen={isOpen}
      onClose={onClose}
      voucherCode={selected.voucherCode}
      status={selected.status}
      voucherKind="export"
        statusHint={exportStatusHint(selected.status, Boolean(selected.isDirectProcurement))}
      approvedBy={selected.approvedBy}
      approvedAt={selected.approvedAt}
      fields={[
        { label: 'Loại', value: selected.isDirectProcurement ? 'Xuất thẳng công trường' : 'Xuất từ kho' },
        { label: 'Kho dự án', value: exportProjectLabel(selected) },
        { label: 'Mã đơn hàng', value: displayValue(selected.soCode) },
        {
          label: 'Tạo lúc',
          value: displayValue(formatDateTimeVi(getVoucherCreatedAt(selected)?.toISOString())),
        },
        { label: 'Người lập', value: displayValue(selected.createdBy) },
        { label: 'Ghi chú', value: displayValue(selected.note), wide: true },
      ]}
      footer={
        <div className="flex w-full items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className="btn btn-outline btn-sm whitespace-nowrap"
              onClick={() => printVoucherWithFeedback(buildExportPrintPayload(selected, exportProjectLabel(selected)))}
            >
              <FileText size={14} /> In phiếu
            </button>
            <Button
              type="button"
              variant="outlined"
              size="sm"
              leftIcon={Download}
              className="whitespace-nowrap"
              disabled={isDownloadingExcel}
              onClick={() => { void handleDownloadExcel(); }}
            >
              {isDownloadingExcel ? 'Đang xuất…' : 'Xuất Excel'}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {showDeleteAction ? (
              <Button type="button" variant="danger" size="sm" leftIcon={Trash2} onClick={() => onDelete?.(selected)}>
                {selected.status === 'pending' ? 'Hủy phiếu dự kiến' : 'Xóa nháp'}
              </Button>
            ) : null}
            {canEdit ? (
              <Button type="button" variant="outlined" size="sm" leftIcon={Pencil} onClick={() => onEdit?.(selected)}>
                Sửa phiếu
              </Button>
            ) : null}
            <VoucherDetailFooter
              status={selected.status}
              isSubmitPending={isSubmitPending}
              isApprovePending={isApprovePending}
              onSubmit={selected.isDirectProcurement ? undefined : () => onSubmit(selected)}
              onApprove={() => onApprove(selected)}
            />
            {onUnapprove ? (
              <AdminUnapproveAction
                visible={selected.status === 'approved' && !selected.isDirectProcurement}
                allowed={has('wms.exports.unapprove')}
                label="Hủy duyệt thực tế"
                title={`Hủy duyệt ${selected.voucherCode}?`}
                message={`Xác nhận hủy duyệt ${selected.voucherCode}? Tồn kho dự án sẽ được hoàn trả lại (cộng ngược số lượng đã xuất vào kho).`}
                isLoading={isUnapprovePending}
                onConfirm={() => onUnapprove(selected)}
              />
            ) : null}
          </div>
        </div>
      }
    >
      <div className="wms-voucher-detail-table-wrap">
        <table className="wms-voucher-detail-table">
          <thead>
            <tr>
              <th className="table-header-cell text-left">Vật tư</th>
              <th className="table-header-cell text-center">ĐVT</th>
              <th className="table-header-cell text-right">SL</th>
              <th className="table-header-cell text-left">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {selected.items.map((it, i) => (
              <tr key={i} className="table-row">
                <td className="table-cell">
                  <span className="font-medium text-[var(--md-on-surface)]">{it.name}</span>
                  <span className="block text-[11px] text-[var(--md-on-surface-variant)] font-mono mt-0.5">
                    {it.sku || it.productId}
                  </span>
                </td>
                <td className="table-cell text-center">{it.unit || '—'}</td>
                <td className="table-cell text-right tabular-nums">{it.qty}</td>
                <td className="table-cell whitespace-pre-wrap break-words">
                  {it.notes?.trim() || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VoucherDetailModal>
  );
}
