import {
  CheckCircle2,
  CopyPlus,
  FileDiff,
  FolderLock,
  FolderOpen,
  Pencil,
  Send,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import type { PurchasePlanRevisionApiDto } from '../../../types/api/purchasingApi';
import { planStatusBadgeClass, planStatusLabel } from './planStatusHelpers';

interface PurchasePlanDetailActionsProps {
  status: string;
  kind?: string | null;
  revisionNumber?: number;
  currentRevisionNumber?: number;
  supersededByPlanCode?: string | null;
  isLatestRevision?: boolean;
  actionBusy: boolean;
  revisionBusy?: boolean;
  activeOpenRevision?: PurchasePlanRevisionApiDto | null;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  canReject: boolean;
  canRemake: boolean;
  canRevise: boolean;
  isAdmin?: boolean;
  isUsed?: boolean;
  onEdit: () => void;
  onSubmit: () => void;
  onApproveL1: () => void;
  onApproveL2: () => void;
  onOpenReject: () => void;
  onOpenUnapprove?: () => void;
  onOpenDelete?: () => void;
  onRemake: () => void;
  onRevise: () => void;
  onOpenRevision?: (revision: PurchasePlanRevisionApiDto) => void;
  onReopen: () => void;
  onOpenClose: () => void;
}

export default function PurchasePlanDetailActions({
  status,
  kind,
  revisionNumber,
  currentRevisionNumber,
  supersededByPlanCode,
  isLatestRevision,
  actionBusy,
  revisionBusy = false,
  activeOpenRevision = null,
  canSubmit,
  canApproveL1,
  canApproveL2,
  canReject,
  canRemake,
  canRevise,
  isAdmin = false,
  isUsed = false,
  onEdit,
  onSubmit,
  onApproveL1,
  onApproveL2,
  onOpenReject,
  onOpenUnapprove,
  onOpenDelete,
  onRemake,
  onRevise,
  onOpenRevision,
  onReopen,
  onOpenClose,
}: PurchasePlanDetailActionsProps) {
  const isDraft = status === 'draft';
  const isPendingL1 = status === 'pending_l1';
  const isPendingL2 = status === 'pending_l2';
  const isApproved = status === 'approved' || status === 'active';
  const isRejected = status === 'rejected';
  const isClosed = status === 'closed';
  const isAdhoc = (kind ?? '').trim().toLowerCase() === 'adhoc';
  const displayVersion = currentRevisionNumber ?? revisionNumber ?? 1;
  const showRevisionBadge = displayVersion > 1 || Boolean(supersededByPlanCode);
  const canShowRevise = status === 'approved' && isLatestRevision !== false && canRevise;

  return (
    <div className="pur-detail__actions">
      {showRevisionBadge ? (
        <span className="pur-erp__pill pur-erp__pill--info" title="Phiên bản kế hoạch">
          {`v${displayVersion}`}
        </span>
      ) : null}
      <span className={planStatusBadgeClass(status)}>
        {planStatusLabel(status)}
      </span>
      {isDraft ? (
        <>
          <Button
            type="button"
            variant="outlined"
            size="sm"
            leftIcon={Pencil}
            disabled={actionBusy}
            onClick={onEdit}
          >
            Chỉnh sửa
          </Button>
          {canSubmit ? (
            <Button
              type="button"
              variant="filled"
              size="sm"
              leftIcon={Send}
              disabled={actionBusy}
              onClick={onSubmit}
            >
              Gửi duyệt
            </Button>
          ) : null}
        </>
      ) : null}
      {isPendingL1 && canApproveL1 ? (
        <Button
          type="button"
          variant="filled"
          size="sm"
          leftIcon={CheckCircle2}
          disabled={actionBusy}
          onClick={onApproveL1}
        >
          Duyệt cấp 1
        </Button>
      ) : null}
      {isPendingL2 && canApproveL2 ? (
        <Button
          type="button"
          variant="filled"
          size="sm"
          leftIcon={CheckCircle2}
          disabled={actionBusy}
          onClick={onApproveL2}
        >
          Duyệt cấp 2
        </Button>
      ) : null}
      {(isPendingL1 || isPendingL2) && canReject ? (
        <Button
          type="button"
          variant="outlined"
          size="sm"
          leftIcon={XCircle}
          disabled={actionBusy}
          onClick={onOpenReject}
        >
          Từ chối
        </Button>
      ) : null}
      {isRejected && canRemake ? (
        <Button
          type="button"
          variant="filled"
          size="sm"
          leftIcon={CopyPlus}
          disabled={actionBusy}
          onClick={onRemake}
        >
          Lập phiếu mới
        </Button>
      ) : null}
      {isClosed ? (
        <Button
          type="button"
          variant="filled"
          size="sm"
          leftIcon={FolderOpen}
          disabled={actionBusy}
          onClick={onReopen}
        >
          Mở lại kế hoạch
        </Button>
      ) : null}
      {canShowRevise && activeOpenRevision ? (
        <Button
          type="button"
          variant="outlined"
          size="sm"
          leftIcon={FileDiff}
          disabled={actionBusy || revisionBusy}
          onClick={() => onOpenRevision?.(activeOpenRevision)}
        >
          {`Xem điều chỉnh v${activeOpenRevision.revisionNumber}`}
        </Button>
      ) : null}
      {canShowRevise && !activeOpenRevision ? (
        <Button
          type="button"
          variant="outlined"
          size="sm"
          leftIcon={FileDiff}
          disabled={actionBusy || revisionBusy}
          onClick={onRevise}
        >
          {revisionBusy
            ? 'Đang tạo bản điều chỉnh…'
            : (isAdhoc ? 'Điều chỉnh MHPS' : 'Điều chỉnh KHMH')}
        </Button>
      ) : null}
      {isApproved ? (
        <Button
          type="button"
          variant="outlined"
          size="sm"
          leftIcon={FolderLock}
          disabled={actionBusy}
          onClick={onOpenClose}
        >
          Đóng kế hoạch
        </Button>
      ) : null}
      {isAdmin && onOpenUnapprove && (isPendingL1 || isPendingL2 || isApproved) ? (
        <Button
          type="button"
          variant="danger"
          size="sm"
          leftIcon={Undo2}
          disabled={actionBusy}
          onClick={onOpenUnapprove}
        >
          Hủy duyệt
        </Button>
      ) : null}
      {onOpenDelete && (isDraft || isAdmin) && !isUsed ? (
        <Button
          type="button"
          variant="danger"
          size="sm"
          leftIcon={Trash2}
          disabled={actionBusy}
          onClick={onOpenDelete}
        >
          Xóa
        </Button>
      ) : null}
    </div>
  );
}
