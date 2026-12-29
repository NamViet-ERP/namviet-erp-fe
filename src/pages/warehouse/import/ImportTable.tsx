import type { ComponentProps } from 'react';
import type { Import } from '../../../types';
import Pagination from '../../../components/ui/Pagination';
import StatusBadge from '../../../components/ui/StatusBadge';
import TableShell from '../../../components/ui/TableShell';
import VoucherStatusCell from '../../../components/warehouse/VoucherStatusCell';
import VoucherCodeCell from '../../../components/warehouse/VoucherCodeCell';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { WMS_EMPTY, WMS_ERROR } from '../../../lib/wms/messages';
import { isIssueFromGeneralWarehouse } from './importUtils';

interface ImportTableProps {
  rows: Import[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  projectName: (code?: string) => string;
  onOpenDetail: (imp: Import) => void;
  /** Ẩn cột tổng giá trị khi không có wms.prices.view */
  showPrices?: boolean;
  pagination?: ComponentProps<typeof Pagination>;
}

export default function ImportTable({
  rows,
  isLoading,
  isError,
  error,
  projectName,
  onOpenDetail,
  showPrices = true,
  pagination,
}: ImportTableProps) {
  const colSpan = showPrices ? 8 : 7;

  return (
    <TableShell
      stickyPageHeader
      flushTop
      colSpan={colSpan}
      loading={isLoading}
      error={isError ? getApiErrorMessage(error, WMS_ERROR.loadImports) : null}
      isEmpty={rows.length === 0}
      emptyMessage={WMS_EMPTY.noImports}
      pagination={pagination}
      header={
        <tr>
          <th className="table-header-cell text-center whitespace-nowrap">Mã chứng từ</th>
          <th className="table-header-cell text-left">Kho dự án</th>
          <th className="table-header-cell text-center whitespace-nowrap">Mã đơn hàng</th>
          <th className="table-header-cell text-center whitespace-nowrap">Số hóa đơn</th>
          <th className="table-header-cell text-left">Nhà cung cấp</th>
          <th className="table-header-cell text-center whitespace-nowrap">Mã KHMH</th>
          {showPrices ? (
            <th className="table-header-cell text-right whitespace-nowrap">Tổng giá trị</th>
          ) : null}
          <th className="table-header-cell text-center whitespace-nowrap">Trạng thái</th>
        </tr>
      }
    >
      {rows.map(imp => (
        <tr
          key={imp.id}
          className="table-row wms-inventory-row--interactive"
          onClick={() => onOpenDetail(imp)}
          {...getInteractiveRowProps(() => onOpenDetail(imp), `Xem phiếu nhập ${imp.voucherCode}`)}
        >
          <td className="table-cell text-center">
            <VoucherCodeCell
              code={imp.voucherCode}
              voucher={imp}
              align="center"
              onCodeClick={() => onOpenDetail(imp)}
            />
          </td>
          <td className="table-cell text-left min-w-[12rem] max-w-[22rem] break-words leading-snug">
            {imp.project ? projectName(imp.project) : '-'}
          </td>
          <td className="table-cell text-center">
            {imp.referenceCode ? <span className="entity-code">{imp.referenceCode}</span> : '-'}
          </td>
          <td className="table-cell text-center whitespace-nowrap">
            {imp.invoiceNumber?.trim()
              ? <span className="entity-code">{imp.invoiceNumber.trim()}</span>
              : '—'}
          </td>
          <td className="table-cell text-left">{imp.supplier || '-'}</td>
          <td className="table-cell text-center">
            {imp.planCode?.trim() ? <span className="entity-code">{imp.planCode.trim()}</span> : '-'}
          </td>
          {showPrices ? (
            <td className="table-cell text-right tabular-nums font-mono">
              {isIssueFromGeneralWarehouse(imp) ? (
                '—'
              ) : (
                <div>
                  <div>{formatCurrencyFull(imp.totalValue)}</div>
                  {(imp.vatAmount ?? 0) > 0 ? (
                    <div className="text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
                      {`Sau VAT: ${formatCurrencyFull(imp.totalAfterVat ?? (imp.totalValue + (imp.vatAmount ?? 0)))}`}
                    </div>
                  ) : null}
                </div>
              )}
            </td>
          ) : null}
          <td className="table-cell text-center">
            <VoucherStatusCell
              voucherKind="import"
              status={imp.status}
              approvedBy={imp.approvedBy}
              approvedAt={imp.approvedAt}
            />
            {imp.status === 'approved' ? (
              <div className="mt-1 flex justify-center">
                <StatusBadge
                  tone={imp.isInvoiced ? 'success' : 'warning'}
                  label={imp.isInvoiced ? 'Đã xuất hóa đơn' : 'Chưa xuất HĐ'}
                />
              </div>
            ) : null}
          </td>
        </tr>
      ))}
    </TableShell>
  );
}
