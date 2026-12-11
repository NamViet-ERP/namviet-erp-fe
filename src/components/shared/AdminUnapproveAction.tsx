import { useState, type ReactNode } from 'react';
import { Undo2 } from 'lucide-react';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import Button, { type ButtonVariant } from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';

interface AdminUnapproveActionProps {
  /** Additional visibility condition (e.g. `status === 'approved'`). */
  visible?: boolean;
  /** Explicit permission grant for non-admin roles (e.g. `has('wms.imports.unapprove')`). */
  allowed?: boolean;
  label?: string;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  isLoading?: boolean;
  onConfirm: () => Promise<void> | void;
}

/**
 * Admin-only "Hủy duyệt" button paired with a `ConfirmDialog` explaining reversal side-effects.
 */
export default function AdminUnapproveAction({
  visible = true,
  allowed = false,
  label = 'Hủy duyệt',
  title,
  message,
  confirmLabel = 'Xác nhận hủy duyệt',
  variant = 'danger',
  disabled = false,
  isLoading = false,
  onConfirm,
}: AdminUnapproveActionProps) {
  const isAdmin = useIsAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!(isAdmin || allowed) || !visible) return null;

  const handleConfirm = async () => {
    await onConfirm();
    setConfirmOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        leftIcon={Undo2}
        disabled={disabled || isLoading}
        onClick={() => setConfirmOpen(true)}
      >
        {label}
      </Button>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => { void handleConfirm(); }}
        title={title}
        message={message}
        confirmLabel={confirmLabel}
        cancelLabel="Đóng"
        variant="danger"
        isLoading={isLoading}
      />
    </>
  );
}
