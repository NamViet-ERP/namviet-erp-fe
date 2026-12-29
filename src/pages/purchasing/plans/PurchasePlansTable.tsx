import type { ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  CopyPlus,
  Eye,
  FolderLock,
  FolderOpen,
  Pencil,
  Send,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import Dropdown from '../../../components/ui/Dropdown';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import Pagination from '../../../components/ui/Pagination';
import TableShell from '../../../components/ui/TableShell';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { getInteractiveRowProps } from '../../../lib/a11y/interactiveRow';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { FACTORY_WAREHOUSE_LABEL } from '../../../lib/wms/stockTerminology';
import type { DropdownItem } from '../../../types';
import type { PurchasePlanApiDto } from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import {
  planApprovalMeta,
  planStatusBadgeClass,
  planStatusLabel,
} from './planStatusHelpers';

interface PurchasePlansTableProps {
  items: PurchasePlanApiDto[];
  isLoading: boolean;
  errorMessage: string | null;
  emptyMessage: string;
  isAdhoc: boolean;
  codeLabel: string;
  detailBase: string;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  canReject: boolean;
  canRemake: boolean;
  isAdmin?: boolean;
  onNavigateDetail: (code: string) => void;
  onOpenCreate: () => void;
  onOpenEdit: (code: string) => void;
  onRequestDelete: (code: string) => void;
  onRequestClose: (code: string) => void;
  onRequestReject: (code: string) => void;
  onRequestUnapprove?: (code: string) => void;
  onReopen: (code: string) => void;
  onSubmitPlan: (code: string) => void;
  onApproveL1: (code: string) => void;
  onApproveL2: (code: string) => void;
  onRemakePlan: (code: string) => void;
  pagination?: ComponentProps<typeof Pagination>;
}

export default function PurchasePlansTable({
  items,
  isLoading,
  errorMessage,
  emptyMessage,
  isAdhoc,
  codeLabel,
  detailBase,
  canSubmit,
  canApproveL1,
  canApproveL2,
  canReject,
  canRemake,
  isAdmin = false,
  onNavigateDetail,
  onOpenCreate,
  onOpenEdit,
  onRequestDelete,
  onRequestClose,
  onRequestReject,
  onRequestUnapprove,
  onReopen,
  onSubmitPlan,
  onApproveL1,
  onApproveL2,
  onRemakePlan,
  pagination,
}: PurchasePlansTableProps) {
  return (
    <TableShell
      stickyPageHeader
      tableClassName="pur-erp__table pur-erp__table--plans-list"
      colSpan={10}
      loading={isLoading}
      skeletonRows={8}
      error={errorMessage}
      isEmpty={items.length === 0}
      emptyMessage={emptyMessage}
      emptyAction={(
        <Button type="button" variant="filled" size="sm" onClick={onOpenCreate}>
          {isAdhoc ? 'Tạo phiếu phát sinh' : 'Tạo KHMH'}
        </Button>
      )}
      pagination={pagination}
      header={(
        <tr>
          <th>Ngày tạo</th>
          <th>{codeLabel}</th>
          <th>Dự án</th>
          <th className="pur-erp__th-num">Dự toán</th>
          <th className="pur-erp__th-num">Đề xuất</th>
          <th className="pur-erp__th-num">Mua hàng</th>
          <th className="pur-erp__th-num">Tổng chi</th>
          <th className="pur-erp__th-status">Trạng thái</th>
          <th>Ghi chú</th>
          <th className="pur-erp__th-actions table-sticky-col-end">Tác vụ</th>
        </tr>
      )}
    >
      {items.map(row => {
        const isDraft = row.status === 'draft';
        const isPendingL1 = row.status === 'pending_l1';
        const isPendingL2 = row.status === 'pending_l2';
        const isApproved = row.status === 'approved' || row.status === 'active';
        const isRejected = row.status === 'rejected';
        const isClosed = row.status === 'closed';
        const approvalMeta = planApprovalMeta(row);
        const creator = row.createdByName?.trim();

        const actionItems: DropdownItem[] = [
          {
            label: 'Xem chi tiết',
            icon: Eye,
            onClick: () => onNavigateDetail(row.code),
          },
          ...(isDraft && canSubmit
            ? [{ label: 'Gửi duyệt', icon: Send, onClick: () => onSubmitPlan(row.code) }]
            : []),
          ...(isPendingL1 && canApproveL1
            ? [{ label: 'Duyệt cấp 1', icon: CheckCircle2, onClick: () => onApproveL1(row.code) }]
            : []),
          ...(isPendingL2 && canApproveL2
            ? [{ label: 'Duyệt cấp 2', icon: CheckCircle2, onClick: () => onApproveL2(row.code) }]
            : []),
          ...((isPendingL1 || isPendingL2) && canReject
            ? [{ label: 'Từ chối', icon: XCircle, danger: true, onClick: () => onRequestReject(row.code) }]
            : []),
          ...(isAdmin && onRequestUnapprove && (isPendingL1 || isPendingL2 || isApproved)
            ? [{ label: 'Hủy duyệt', icon: Undo2, danger: true, onClick: () => onRequestUnapprove(row.code) }]
            : []),
          ...(isRejected && canRemake
            ? [{ label: 'Lập phiếu mới', icon: CopyPlus, onClick: () => onRemakePlan(row.code) }]
            : []),
          ...(isClosed
            ? [{ label: 'Mở lại', icon: FolderOpen, onClick: () => onReopen(row.code) }]
            : []),
          ...(isApproved
            ? [{ label: 'Đóng', icon: FolderLock, danger: true, onClick: () => onRequestClose(row.code) }]
            : []),
          ...(isDraft
            ? [{ label: 'Sửa', icon: Pencil, onClick: () => onOpenEdit(row.code) }]
            : []),
          ...((isDraft || isAdmin) && !row.isUsed
            ? [{ label: 'Xóa', icon: Trash2, danger: true, onClick: () => onRequestDelete(row.code) }]
            : []),
        ];

        const rowClasses = [
          'pur-erp__row-clickable cursor-pointer',
          isRejected ? 'pur-erp__row--rejected' : '',
        ].filter(Boolean).join(' ');

        return (
          <tr
            key={row.code}
            className={rowClasses}
            title={`Nhấn để xem chi tiết ${row.code}`}
            onClick={() => onNavigateDetail(row.code)}
            {...getInteractiveRowProps(() => onNavigateDetail(row.code), `Xem chi tiết ${row.code}`)}
          >
            <td className="tabular-nums">
              <div>{formatDateTimeVi(row.createdAt) ?? '-'}</div>
              {creator && creator !== 'USER' ? (
                <div
                  className="text-[length:var(--fs-micro)] leading-snug text-[var(--md-on-surface-variant)] truncate max-w-[10rem] mt-0.5"
                  title={creator}
                >
                  {creator}
                </div>
              ) : null}
            </td>
            <td className="pur-erp__td-code" onClick={e => e.stopPropagation()}>
              <div className="pur-plan-code-cell">
                <div className="pur-plan-code-cell__main">
                  <EntityCodeLink
                    code={row.code}
                    to={`${detailBase}/${encodeURIComponent(row.code)}`}
                  />
                  {(row.revisionCount ?? 1) > 1 || (row.revisionNumber ?? 1) > 1 ? (
                    <span className="pur-plan-code-cell__ver">
                      {`v${row.revisionNumber ?? 1}`}
                      {(row.revisionCount ?? 1) > 1 ? ` (${row.revisionCount} phiên bản)` : ''}
                    </span>
                  ) : null}
                </div>
                {row.pendingRevisionCode && row.pendingRevisionCode !== row.code ? (
                  <Link
                    to={`${detailBase}/${encodeURIComponent(row.pendingRevisionCode)}`}
                    onClick={e => e.stopPropagation()}
                    className="pur-plan-code-cell__pending"
                  >
                    {`Có bản sửa: ${row.pendingRevisionCode}`}
                  </Link>
                ) : null}
              </div>
            </td>
            <td className="pur-erp__td-project">
              {row.targetScope === 'factory'
                ? FACTORY_WAREHOUSE_LABEL
                : formatProjectNameWithCode(row.projectCode, row.projectName)}
            </td>
            <td className="pur-erp__td-num">{formatCurrencyFull(row.budgetTotal)}</td>
            <td className="pur-erp__td-num">{formatCurrencyFull(row.proposalTotal)}</td>
            <td className="pur-erp__td-num">{formatCurrencyFull(row.purchaseTotal)}</td>
            <td className="pur-erp__td-num">{formatCurrencyFull(row.paidTotal)}</td>
            <td className="pur-erp__td-status">
              <div className="pur-plan-status-cell">
                <span className={`pur-plan-status ${planStatusBadgeClass(row.status)}`}>
                  {planStatusLabel(row.status)}
                </span>
                {approvalMeta ? (
                  <div className="pur-plan-status-meta">
                    {approvalMeta.l1Approver || approvalMeta.l1ApprovedTime ? (
                      <div className="pur-plan-status-meta__item">
                        {approvalMeta.l1Approver ? (
                          <div className="pur-plan-status-meta__name" title={`C1: ${approvalMeta.l1Approver}`}>
                            {`C1: ${approvalMeta.l1Approver}`}
                          </div>
                        ) : null}
                        {approvalMeta.l1ApprovedTime ? (
                          <div className="tabular-nums">{approvalMeta.l1ApprovedTime}</div>
                        ) : null}
                      </div>
                    ) : null}
                    {approvalMeta.l2Approver || approvalMeta.l2ApprovedTime ? (
                      <div className="pur-plan-status-meta__item">
                        {approvalMeta.l2Approver ? (
                          <div className="pur-plan-status-meta__name" title={`C2: ${approvalMeta.l2Approver}`}>
                            {`C2: ${approvalMeta.l2Approver}`}
                          </div>
                        ) : null}
                        {approvalMeta.l2ApprovedTime ? (
                          <div className="tabular-nums">{approvalMeta.l2ApprovedTime}</div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {isRejected && row.rejectReason ? (
                  <div className="pur-erp__muted text-xs mt-1">{row.rejectReason}</div>
                ) : null}
              </div>
            </td>
            <td className="pur-erp__td-note">{row.note || '-'}</td>
            <td className="pur-erp__td-actions table-sticky-col-end" onClick={e => e.stopPropagation()}>
              <Dropdown items={actionItems} />
            </td>
          </tr>
        );
      })}
    </TableShell>
  );
}
