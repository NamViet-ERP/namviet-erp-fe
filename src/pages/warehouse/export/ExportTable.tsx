import type { ComponentProps } from 'react';
import { Check, Send, Pencil, Trash2 } from 'lucide-react';
import type { DropdownItem, Export } from '../../../types';
import Dropdown from '../../../components/ui/Dropdown';
import Pagination from '../../../components/ui/Pagination';
import TableShell from '../../../components/ui/TableShell';
import VoucherStatusCell from '../../../components/warehouse/VoucherStatusCell';
import VoucherCodeCell from '../../../components/warehouse/VoucherCodeCell';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { WMS_EMPTY, WMS_ERROR } from '../../../lib/wms/messages';
import { exportKindLabel, exportProjectLabel } from './exportUtils';

interface ExportTableProps {
  rows: Export[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onOpenDetail: (exp: Export) => void;
  onEdit?: (exp: Export) => void;
  onDelete?: (exp: Export) => void;
  canDeleteDraft?: boolean;
  canCancelPending?: boolean;
  onSubmit: (exp: Export) => void;
  onApprove: (exp: Export) => void;
  pagination?: ComponentProps<typeof Pagination>;
}

function rowActionItems(
  exp: Export,
  opts: {
    onEdit?: (exp: Export) => void;
    onDelete?: (exp: Export) => void;
    canDeleteDraft: boolean;
    canCancelPending: boolean;
    onSubmit: (exp: Export) => void;
    onApprove: (exp: Export) => void;
  },
) {
  const items: DropdownItem[] = [];
  if (exp.isDirectProcurement) {
    if (exp.status === 'pending') {
      items.push({ label: 'Duyệt thực tế', icon: Check, onClick: () => opts.onApprove(exp) });
    }
    return items;
  }
  if (exp.status === 'draft' || exp.status === 'pending') {
    items.push({ label: 'Sửa phiếu', icon: Pencil, onClick: () => opts.onEdit?.(exp) });
  }
  if (exp.status === 'draft') {
    items.push({ label: 'Chốt dự kiến', icon: Send, onClick: () => opts.onSubmit(exp) });
  }
  if (exp.status === 'pending') {
    items.push({ label: 'Duyệt thực tế', icon: Check, onClick: () => opts.onApprove(exp) });
  }
  if (exp.status === 'draft' && opts.onDelete && opts.canDeleteDraft) {
    items.push({
      label: 'Xóa nháp',
      icon: Trash2,
      danger: true,
      onClick: () => opts.onDelete?.(exp),
    });
  }
  if (exp.status === 'pending' && opts.onDelete && opts.canCancelPending) {
    items.push({
      label: 'Hủy phiếu dự kiến',
      icon: Trash2,
      danger: true,
      onClick: () => opts.onDelete?.(exp),
    });
  }
  return items;
}

export default function ExportTable({
  rows,
  isLoading,
  isError,
  error,
  onOpenDetail,
  onEdit,
  onDelete,
  canDeleteDraft = true,
  canCancelPending = true,
  onSubmit,
  onApprove,
  pagination,
}: ExportTableProps) {
  const showActionsCol = rows.some(
    exp => rowActionItems(exp, { onEdit, onDelete, canDeleteDraft, canCancelPending, onSubmit, onApprove }).length > 0,
  );
  const colSpan = showActionsCol ? 6 : 5;

  return (
    <TableShell
      stickyPageHeader
      flushTop
      colSpan={colSpan}
      loading={isLoading}
      error={isError ? getApiErrorMessage(error, WMS_ERROR.loadExports) : null}
      isEmpty={rows.length === 0}
      emptyMessage={WMS_EMPTY.noExports}
      pagination={pagination}
      header={
        <tr>
          <th className="table-header-cell whitespace-nowrap">Mã chứng từ</th>
          <th className="table-header-cell">Loại</th>
          <th className="table-header-cell">Kho dự án</th>
          <th className="table-header-cell">Mã đơn hàng</th>
          <th className="table-header-cell text-center">Trạng thái</th>
          {showActionsCol ? <th className="table-header-cell text-center w-16 table-sticky-col-end">Tác vụ</th> : null}
        </tr>
      }
    >
      {rows.map(exp => {
        const actions = rowActionItems(exp, { onEdit, onDelete, canDeleteDraft, canCancelPending, onSubmit, onApprove });
        return (
          <tr
            key={exp.id}
            className="table-row wms-inventory-row--interactive"
            onClick={() => onOpenDetail(exp)}
            {...getInteractiveRowProps(() => onOpenDetail(exp), `Xem phiếu xuất ${exp.voucherCode}`)}
          >
            <td className="table-cell">
              <VoucherCodeCell
                code={exp.voucherCode}
                voucher={exp}
                showCreator
                onCodeClick={() => onOpenDetail(exp)}
              />
            </td>
            <td className="table-cell">
              <span className={`badge ${exp.isDirectProcurement ? 'badge-new' : 'badge-md-neutral'}`}>
                {exportKindLabel(exp)}
              </span>
            </td>
            <td className="table-cell min-w-[12rem] max-w-[22rem] break-words leading-snug">
              {exportProjectLabel(exp)}
            </td>
            <td className="table-cell">
              {exp.soCode ? <span className="entity-code">{exp.soCode}</span> : '—'}
            </td>
            <td className="table-cell text-center">
              <VoucherStatusCell
                voucherKind="export"
                status={exp.status}
                approvedBy={exp.approvedBy}
                approvedAt={exp.approvedAt}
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
