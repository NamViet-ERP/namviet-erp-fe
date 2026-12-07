import { Ban, Check, Pencil, Printer, Send, Undo2, X, XCircle } from 'lucide-react';
import Button from '../../../components/ui/Button';
import type { PurchaseOrderDetailApiDto } from '../../../types/api/purchasingApi';

type Props = {
  order: PurchaseOrderDetailApiDto | undefined;
  editing: boolean;
  actionBusy: boolean;
  updatePending: boolean;
  canUpdate: boolean;
  canSubmit: boolean;
  canApproveL1: boolean;
  canApproveL2: boolean;
  canReject: boolean;
  canUnapprove: boolean;
  isAdmin?: boolean;
  canPlace: boolean;
  canCancelOrder: boolean;
  isDraft: boolean;
  isPendingL1: boolean;
  isPendingL2: boolean;
  isApproved: boolean;
  isRejected: boolean;
  isPlaced: boolean;
  onPrint: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onAction: (kind: 'submit' | 'approveL1' | 'approveL2' | 'unapprove' | 'place') => void;
  onOpenReject: () => void;
  onOpenCancelOrder: () => void;
};

export function PoDetailHeaderActions({
  order,
  editing,
  actionBusy,
  updatePending,
  canUpdate,
  canSubmit,
  canApproveL1,
  canApproveL2,
  canReject,
  canUnapprove,
  isAdmin = false,
  canPlace,
  canCancelOrder,
  isDraft,
  isPendingL1,
  isPendingL2,
  isApproved,
  isRejected,
  isPlaced,
  onPrint,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onAction,
  onOpenReject,
  onOpenCancelOrder,
}: Props) {
  const canEdit = Boolean(order && canUpdate && (isDraft || isRejected) && !editing);
  const canUnapproveNow = Boolean(
    order
    && !editing
    && ((isApproved && canUnapprove && !isPlaced)
      || ((isPendingL1 || isPendingL2 || isApproved) && isAdmin)),
  );

  return (
    <div className="pur-detail__actions">
      {order ? (
        <button type="button" className="btn btn-outline btn-sm" onClick={onPrint}>
          <Printer size={15} strokeWidth={1.75} aria-hidden />
          In phiếu
        </button>
      ) : null}
      {canEdit ? (
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={actionBusy}
          onClick={onStartEdit}
        >
          <Pencil size={15} strokeWidth={1.75} aria-hidden />
          Chỉnh sửa
        </button>
      ) : null}
      {order && editing ? (
        <>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={actionBusy}
            onClick={onCancelEdit}
          >
            <X size={15} strokeWidth={1.75} aria-hidden />
            Hủy
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={actionBusy}
            onClick={onSaveEdit}
          >
            {updatePending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </>
      ) : null}
      {order && canSubmit && (isDraft || isRejected) && !editing ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={actionBusy}
          onClick={() => { onAction('submit'); }}
        >
          <Send size={15} strokeWidth={1.75} aria-hidden />
          Gửi duyệt
        </button>
      ) : null}
      {order && canApproveL1 && isPendingL1 && !editing ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={actionBusy}
          onClick={() => { onAction('approveL1'); }}
        >
          <Check size={15} strokeWidth={1.75} aria-hidden />
          Duyệt cấp 1
        </button>
      ) : null}
      {order && canApproveL2 && isPendingL2 && !editing ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={actionBusy}
          onClick={() => { onAction('approveL2'); }}
        >
          <Check size={15} strokeWidth={1.75} aria-hidden />
          Duyệt cấp 2
        </button>
      ) : null}
      {order && canReject && (isPendingL1 || isPendingL2) && !editing ? (
        <Button
          type="button"
          variant="danger"
          size="sm"
          leftIcon={XCircle}
          disabled={actionBusy}
          onClick={onOpenReject}
        >
          Từ chối
        </Button>
      ) : null}
      {canUnapproveNow ? (
        <Button
          type="button"
          variant={isPlaced ? 'danger' : 'outlined'}
          size="sm"
          leftIcon={Undo2}
          disabled={actionBusy}
          onClick={() => { onAction('unapprove'); }}
        >
          Hủy duyệt
        </Button>
      ) : null}
      {order && canPlace && isApproved && !isPlaced && !editing ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={actionBusy}
          onClick={() => { onAction('place'); }}
        >
          Xác nhận đã đặt NCC
        </button>
      ) : null}
      {canCancelOrder ? (
        <Button
          type="button"
          variant="danger"
          size="sm"
          leftIcon={Ban}
          disabled={actionBusy}
          onClick={onOpenCancelOrder}
        >
          Hủy PO
        </Button>
      ) : null}
    </div>
  );
}
