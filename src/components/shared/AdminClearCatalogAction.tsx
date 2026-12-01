import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useSession } from '../../auth/AuthProvider';
import { getSessionUser, isSessionAdmin } from '../../constants/systemUsers';
import { getApiErrorMessage } from '../../lib/apiClient';
import type { ClearAllResultDto } from '../../types/wms';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { showToast } from '../ui/Toast';

export interface AdminClearConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  entityName: string;
  totalCount?: number;
  unusedPolicyText?: string;
  linkedPolicyText?: string;
  onClear: () => Promise<ClearAllResultDto>;
  onCleared: () => Promise<void> | void;
}

const DEFAULT_UNUSED_POLICY =
  'Các mục chưa phát sinh giao dịch/liên kết sẽ được xóa hoàn toàn khỏi cơ sở dữ liệu.';
const DEFAULT_LINKED_POLICY =
  'Các mục đã phát sinh giao dịch hoặc liên kết chứng từ sẽ được giữ nguyên / lưu trữ để bảo toàn lịch sử hệ thống.';

export function AdminClearConfirmModal({
  isOpen,
  onClose,
  title,
  entityName,
  totalCount,
  unusedPolicyText = DEFAULT_UNUSED_POLICY,
  linkedPolicyText = DEFAULT_LINKED_POLICY,
  onClear,
  onCleared,
}: AdminClearConfirmModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
    }
  }, [isOpen]);

  const handleClose = () => {
    if (isClearing) return;
    setConfirmText('');
    onClose();
  };

  const handleConfirm = async () => {
    if (confirmText.trim() !== 'XOA HET' || isClearing) return;
    try {
      setIsClearing(true);
      const res = await onClear();
      showToast('success', res?.message || `Đã dọn sạch danh mục ${entityName}`);
      setConfirmText('');
      onClose();
      await onCleared();
    } catch (err) {
      showToast('error', getApiErrorMessage(err, `Không thể dọn sạch danh mục ${entityName}`));
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      size="md"
      footer={
        <>
          <Button type="button" variant="outlined" size="sm" onClick={handleClose} disabled={isClearing}>
            Hủy
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            leftIcon={Trash2}
            disabled={confirmText.trim() !== 'XOA HET' || isClearing}
            loading={isClearing}
            onClick={() => {
              void handleConfirm();
            }}
          >
            {isClearing ? 'Đang dọn sạch...' : 'Xác nhận dọn sạch'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm leading-relaxed">
          <p className="font-semibold mb-1 flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
            <Trash2 size={16} aria-hidden />
            Cảnh báo quan trọng (Chỉ Quản trị viên)
          </p>
          <p>
            Thao tác này sẽ dọn sạch toàn bộ danh sách {entityName} hiện tại trên hệ thống
            {typeof totalCount === 'number' ? (
              <>
                {' '}
                (hiện có <strong className="font-bold underline">{totalCount}</strong> {entityName})
              </>
            ) : null}
            .
          </p>
          <ul className="list-disc list-inside mt-2 space-y-1 text-xs text-rose-700/90 dark:text-rose-300/90">
            <li>{unusedPolicyText}</li>
            <li>{linkedPolicyText}</li>
          </ul>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Để xác nhận, vui lòng nhập chính xác cụm từ{' '}
            <span className="font-mono text-rose-600 font-bold bg-rose-100 dark:bg-rose-900/50 px-1.5 py-0.5 rounded">
              XOA HET
            </span>{' '}
            vào ô bên dưới:
          </label>
          <input
            type="text"
            className="form-input w-full font-mono text-center tracking-wider text-rose-600 font-bold"
            placeholder="Nhập 'XOA HET'"
            value={confirmText}
            onChange={e => setConfirmText(e.target.value)}
            disabled={isClearing}
            autoFocus
          />
        </div>
      </div>
    </Modal>
  );
}

export interface AdminClearCatalogActionProps {
  title: string;
  entityName: string;
  totalCount?: number;
  buttonLabel?: string;
  unusedPolicyText?: string;
  linkedPolicyText?: string;
  onClear: () => Promise<ClearAllResultDto>;
  onCleared: () => Promise<void> | void;
}

export default function AdminClearCatalogAction({
  title,
  entityName,
  totalCount,
  buttonLabel = 'Dọn sạch danh mục',
  unusedPolicyText,
  linkedPolicyText,
  onClear,
  onCleared,
}: AdminClearCatalogActionProps) {
  let authUser: ReturnType<typeof useSession>['user'];
  try {
    authUser = useSession().user;
  } catch {
    authUser = undefined;
  }
  const isAdmin = isSessionAdmin(authUser ?? getSessionUser());
  const [isOpen, setIsOpen] = useState(false);

  if (!isAdmin) return null;

  return (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        leftIcon={Trash2}
        onClick={() => setIsOpen(true)}
      >
        {buttonLabel}
      </Button>
      <AdminClearConfirmModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={title}
        entityName={entityName}
        totalCount={totalCount}
        unusedPolicyText={unusedPolicyText}
        linkedPolicyText={linkedPolicyText}
        onClear={onClear}
        onCleared={onCleared}
      />
    </>
  );
}
