import type { ComponentProps } from 'react';
import ApprovalActorBlock from '../../../components/shared/ApprovalActorBlock';
import Button from '../../../components/ui/Button';
import Dropdown from '../../../components/ui/Dropdown';
import EmptyState from '../../../components/ui/EmptyState';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import Pagination from '../../../components/ui/Pagination';
import TableShell from '../../../components/ui/TableShell';
import VoucherCodeCell from '../../../components/warehouse/VoucherCodeCell';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { formatDateCell } from '../../../lib/hrm/formatters';
import type { DropdownItem } from '../../../types';
import type { PurchasePaymentApiDto } from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { paymentStatusBadgeClass, paymentStatusLabel } from './paymentStatusHelpers';

const COL_COUNT = 9;

interface PurchasePaymentsTableProps {
  items: PurchasePaymentApiDto[];
  isLoading: boolean;
  errorMessage: string | null;
  emptyMessage: string;
  onRetry: () => void;
  onOpenPayment: (code: string) => void;
  rowActions: (row: PurchasePaymentApiDto) => DropdownItem[];
  pagination?: ComponentProps<typeof Pagination>;
}

export default function PurchasePaymentsTable({
  items,
  isLoading,
  errorMessage,
  emptyMessage,
  onRetry,
  onOpenPayment,
  rowActions,
  pagination,
}: PurchasePaymentsTableProps) {
  if (errorMessage) {
    return (
      <EmptyState
        message={errorMessage}
        action={(
          <Button type="button" variant="outlined" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        )}
      />
    );
  }

  return (
    <TableShell
      stickyPageHeader
      tableClassName="pur-erp__table pur-erp__table--po pur-erp__table--payments-list"
      colSpan={COL_COUNT}
      loading={isLoading}
      skeletonRows={8}
      isEmpty={items.length === 0}
      emptyMessage={emptyMessage}
      pagination={pagination}
      header={(
        <tr>
          <th>Mã DNTT</th>
          <th>Mã PO</th>
          <th className="pur-erp__th-num">Đợt</th>
          <th>Nhà cung cấp</th>
          <th>Hóa đơn</th>
          <th className="pur-erp__th-num">Số tiền</th>
          <th>Hạn TT</th>
          <th className="pur-erp__th-status">Trạng thái</th>
          <th className="pur-erp__th-actions table-sticky-col-end">Tác vụ</th>
        </tr>
      )}
    >
      {items.map(row => (
        <tr
          key={row.code}
          className="cursor-pointer"
          onClick={() => onOpenPayment(row.code)}
          {...getInteractiveRowProps(() => onOpenPayment(row.code), `Xem đề nghị thanh toán ${row.code}`)}
        >
          <td className="pur-erp__td-code" onClick={e => e.stopPropagation()}>
            <VoucherCodeCell
              code={row.code}
              to={`/purchasing/payments/${encodeURIComponent(row.code)}`}
              voucher={{ createdAt: row.createdAt, createdBy: row.createdByName }}
            />
          </td>
          <td className="pur-erp__td-code" onClick={e => e.stopPropagation()}>
            {row.poCode ? (
              <EntityCodeLink
                code={row.poCode}
                to={`/purchasing/orders/${encodeURIComponent(row.poCode)}`}
              />
            ) : '-'}
          </td>
          <td className="pur-erp__td-num">{row.stageNumber ?? '-'}</td>
          <td>{row.supplierName || '-'}</td>
          <td>{row.invoiceNo || '-'}</td>
          <td className="pur-erp__td-num">{formatCurrencyFull(row.amount)}</td>
          <td>{formatDateCell(row.dueDate)}</td>
          <td className="pur-erp__td-status">
            <div className="nv-approval-cell nv-approval-cell--center">
              <span className={paymentStatusBadgeClass(row.status)}>
                {paymentStatusLabel(row.status)}
              </span>
              {row.status === 'paid' ? (
                <ApprovalActorBlock
                  name={row.paidByName}
                  at={row.paidAt}
                  align="center"
                />
              ) : null}
            </div>
          </td>
          <td
            className="pur-erp__td-actions text-center table-sticky-col-end"
            onClick={e => e.stopPropagation()}
          >
            <Dropdown trigger="Tác vụ" items={rowActions(row)} />
          </td>
        </tr>
      ))}
    </TableShell>
  );
}
