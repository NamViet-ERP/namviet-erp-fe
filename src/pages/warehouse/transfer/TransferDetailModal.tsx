import type { Transfer } from '../../../types';
import { FileText } from 'lucide-react';
import AdminUnapproveAction from '../../../components/shared/AdminUnapproveAction';
import VoucherDetailModal from '../../../components/warehouse/VoucherDetailModal';
import VoucherDetailFooter from '../../../components/warehouse/VoucherDetailFooter';
import { displayValue } from '../../../components/warehouse/voucherDetailUtils';
import {
  destinationLabel,
  isCompanyIssueTransfer,
  resolveExportPurposeLabel,
  transferModeBadge,
  transferProjectLabel,
  transferStatusHint,
} from './transferUtils';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { getVoucherCreatedAt } from '../../../lib/wms/voucherDateUtils';
import { printVoucherWithFeedback } from '../../../lib/wms/printVoucher';
import { buildTransferPrintPayload } from '../../../lib/wms/voucherPrintBuilders';
import { formatCurrency, formatCurrencyFull } from '../../../utils/formatCurrency';
import { formatKgPerUnit } from '../../../utils/lineAmountWithKg';

interface TransferDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  selected: Transfer | null;
  canViewPrices?: boolean;
  isSubmitPending: boolean;
  isApprovePending: boolean;
  isUnapprovePending?: boolean;
  onSubmit: (tf: Transfer) => void;
  onApprove: (tf: Transfer) => void;
  onUnapprove?: (tf: Transfer) => Promise<void> | void;
}

export default function TransferDetailModal({
  isOpen,
  onClose,
  selected,
  canViewPrices = false,
  isSubmitPending,
  isApprovePending,
  isUnapprovePending = false,
  onSubmit,
  onApprove,
  onUnapprove,
}: TransferDetailModalProps) {
  if (!selected) return null;

  const badge = transferModeBadge(selected);
  const purposeLabel = resolveExportPurposeLabel(selected.exportPurpose, selected.exportPurposeLabel);
  const showMoney =
    canViewPrices
    && (
      isCompanyIssueTransfer(selected)
      || (selected.totalAmount ?? 0) > 0
      || selected.items.some(it => (it.unitPrice ?? 0) > 0)
    );

  return (
    <VoucherDetailModal
      isOpen={isOpen}
      onClose={onClose}
      voucherCode={selected.voucherCode}
      status={selected.status}
      voucherKind="transfer"
      statusHint={transferStatusHint(selected.status, selected)}
      approvedBy={selected.approvedBy}
      approvedAt={selected.approvedAt}
      fields={[
        { label: 'Hình thức', value: badge.label },
        ...(purposeLabel ? [{ label: 'Mục đích xuất', value: purposeLabel }] : []),
        { label: isCompanyIssueTransfer(selected) ? 'Từ kho' : 'Từ kho dự án', value: transferProjectLabel(selected) },
        { label: 'Đích', value: destinationLabel(selected) },
        ...(showMoney
          ? [{ label: 'Tổng giá trị', value: formatCurrencyFull(selected.totalAmount ?? 0) }]
          : []),
        {
          label: 'Tạo lúc',
          value: displayValue(formatDateTimeVi(getVoucherCreatedAt(selected)?.toISOString())),
        },
        { label: 'Người lập', value: displayValue(selected.createdBy) },
        { label: 'Ghi chú', value: displayValue(selected.note), wide: true },
      ]}
      footer={
        <div className="flex w-full items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => printVoucherWithFeedback(buildTransferPrintPayload(selected))}
          >
            <FileText size={14} /> In phiếu
          </button>
          <div className="flex items-center gap-2">
            <VoucherDetailFooter
              status={selected.status}
              isSubmitPending={isSubmitPending}
              isApprovePending={isApprovePending}
              onSubmit={() => onSubmit(selected)}
              onApprove={() => onApprove(selected)}
            />
            {onUnapprove ? (
              <AdminUnapproveAction
                visible={selected.status === 'approved'}
                title={`Hủy duyệt ${selected.voucherCode}?`}
                message={`Xác nhận hủy duyệt ${selected.voucherCode}? Tồn kho giữa kho nguồn và kho đích sẽ được hoàn tác về trạng thái trước khi duyệt.`}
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
              <th className="table-header-cell text-right">SL</th>
              <th className="table-header-cell text-center">ĐVT</th>
              {showMoney ? (
                <>
                  <th className="table-header-cell text-right">Đơn giá</th>
                  <th className="table-header-cell text-right">Thành tiền</th>
                </>
              ) : null}
              <th className="table-header-cell text-left">Công đoạn</th>
            </tr>
          </thead>
          <tbody>
            {selected.items.map((it, i) => (
              <tr key={i} className="table-row">
                <td className="table-cell">
                  <span className="font-medium text-[var(--md-on-surface)]">{it.name}</span>
                  <span className="block text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)] font-mono mt-0.5">
                    {it.sku || it.productId}
                  </span>
                </td>
                <td className="table-cell text-right tabular-nums">{it.qty}</td>
                <td className="table-cell text-center">{it.unit || '—'}</td>
                {showMoney ? (
                  <>
                    <td className="table-cell text-right tabular-nums">
                      {(it.unitPrice ?? 0) > 0 ? (
                        <div>
                          <div>{formatCurrencyFull(it.unitPrice!)}</div>
                          {(it.kgPerUnit ?? 0) > 0 ? (
                            <div className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)] whitespace-nowrap">
                              {`${formatCurrency(it.unitPrice!)} đ/kg · ${formatKgPerUnit(it.kgPerUnit)} kg/ĐVT`}
                            </div>
                          ) : null}
                        </div>
                      ) : '—'}
                    </td>
                    <td className="table-cell text-right font-semibold tabular-nums">
                      {(it.totalAmount ?? 0) > 0 ? formatCurrencyFull(it.totalAmount!) : '—'}
                    </td>
                  </>
                ) : null}
                <td className="table-cell">{String(it.constructionPhase ?? '—')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VoucherDetailModal>
  );
}
