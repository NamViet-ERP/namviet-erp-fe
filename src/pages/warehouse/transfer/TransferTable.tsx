import type { ComponentProps } from 'react';
import { Check, Send, Pencil } from 'lucide-react';
import type { Transfer } from '../../../types';
import Dropdown from '../../../components/ui/Dropdown';
import Pagination from '../../../components/ui/Pagination';
import TableShell from '../../../components/ui/TableShell';
import VoucherStatusCell from '../../../components/warehouse/VoucherStatusCell';
import VoucherCodeCell from '../../../components/warehouse/VoucherCodeCell';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { WMS_EMPTY, WMS_ERROR } from '../../../lib/wms/messages';
import { destinationLabel, transferProjectLabel } from './transferUtils';

interface TransferTableProps {
  rows: Transfer[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onOpenDetail: (tf: Transfer) => void;
  onEdit?: (tf: Transfer) => void;
  onSubmit: (tf: Transfer) => void;
  onApprove: (tf: Transfer) => void;
  pagination?: ComponentProps<typeof Pagination>;
}

function rowActionItems(
  tf: Transfer,
  opts: {
    onEdit?: (tf: Transfer) => void;
    onSubmit: (tf: Transfer) => void;
    onApprove: (tf: Transfer) => void;
  },
) {
  const items: Array<{ label: string; icon: typeof Pencil; onClick: () => void }> = [];
  if (tf.status === 'draft' || tf.status === 'pending') {
    items.push({ label: 'Sửa phiếu', icon: Pencil, onClick: () => opts.onEdit?.(tf) });
  }
  if (tf.status === 'draft') {
    items.push({ label: 'Chốt dự kiến', icon: Send, onClick: () => opts.onSubmit(tf) });
  }
  if (tf.status === 'pending') {
    items.push({ label: 'Duyệt thực tế', icon: Check, onClick: () => opts.onApprove(tf) });
  }
  return items;
}

export default function TransferTable({
  rows,
  isLoading,
  isError,
  error,
  onOpenDetail,
  onEdit,
  onSubmit,
  onApprove,
  pagination,
}: TransferTableProps) {
  const showActionsCol = rows.some(tf => rowActionItems(tf, { onEdit, onSubmit, onApprove }).length > 0);
  const colSpan = showActionsCol ? 5 : 4;

  return (
    <TableShell
      stickyPageHeader
      flushTop
      colSpan={colSpan}
      loading={isLoading}
      error={isError ? getApiErrorMessage(error, WMS_ERROR.loadTransfers) : null}
      isEmpty={rows.length === 0}
      emptyMessage={WMS_EMPTY.noTransfers}
      pagination={pagination}
      header={
        <tr>
          <th className="table-header-cell whitespace-nowrap">Mã chứng từ</th>
          <th className="table-header-cell">Từ kho dự án</th>
          <th className="table-header-cell">Đích</th>
          <th className="table-header-cell text-center">Trạng thái</th>
          {showActionsCol ? <th className="table-header-cell text-center w-16 table-sticky-col-end">Tác vụ</th> : null}
        </tr>
      }
    >
      {rows.map(tf => {
        const actions = rowActionItems(tf, { onEdit, onSubmit, onApprove });
        return (
          <tr
            key={tf.id}
            className="table-row wms-inventory-row--interactive"
            onClick={() => onOpenDetail(tf)}
            {...getInteractiveRowProps(() => onOpenDetail(tf), `Xem phiếu chuyển ${tf.voucherCode}`)}
          >
            <td className="table-cell">
              <VoucherCodeCell
                code={tf.voucherCode}
                voucher={tf}
                showCreator
                onCodeClick={() => onOpenDetail(tf)}
              />
            </td>
            <td className="table-cell min-w-[12rem] max-w-[22rem] break-words leading-snug">
              {transferProjectLabel(tf)}
            </td>
            <td className="table-cell">{destinationLabel(tf)}</td>
            <td className="table-cell text-center">
              <VoucherStatusCell
                voucherKind="transfer"
                status={tf.status}
                approvedBy={tf.approvedBy}
                approvedAt={tf.approvedAt}
              />
            </td>
            {showActionsCol ? (
              <td className="table-cell text-center table-sticky-col-end" onClick={e => e.stopPropagation()}>
                {actions.length > 0 ? <Dropdown items={actions} /> : null}
              </td>
            ) : null}
          </tr>
        );
      })}
    </TableShell>
  );
}
