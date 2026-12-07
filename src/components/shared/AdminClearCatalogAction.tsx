import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, MoreVertical, Trash2 } from 'lucide-react';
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
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmText, setConfirmText] = useState('');
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    setStep(1);
    setConfirmText('');
  }, [isOpen]);

  const handleClose = () => {
    if (isClearing) return;
    setStep(1);
    setConfirmText('');
    onClose();
  };

  const handleProceedToFinalStep = () => {
    if (confirmText.trim() !== 'XOA HET' || isClearing) return;
    setStep(2);
  };

  const handleConfirm = async () => {
    if (step !== 2 || confirmText.trim() !== 'XOA HET' || isClearing) return;
    try {
      setIsClearing(true);
      const res = await onClear();
      showToast('success', res?.message || `Đã dọn sạch danh mục ${entityName}`);
      setStep(1);
      setConfirmText('');
      onClose();
      await onCleared();
    } catch (err) {
      showToast('error', getApiErrorMessage(err, `Không thể dọn sạch danh mục ${entityName}`));
    } finally {
      setIsClearing(false);
    }
  };

  const modalTitle =
    step === 2 ? 'Xác nhận lần cuối — Chắc chắn xóa vĩnh viễn?' : title;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={modalTitle}
      size="md"
      footer={
        step === 1 ? (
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
              onClick={handleProceedToFinalStep}
            >
              Tiếp tục xác nhận
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outlined"
              size="sm"
              onClick={() => setStep(1)}
              disabled={isClearing}
            >
              Quay lại
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              leftIcon={Trash2}
              disabled={isClearing}
              loading={isClearing}
              onClick={() => {
                void handleConfirm();
              }}
            >
              {isClearing ? 'Đang xóa vĩnh viễn...' : 'Xác nhận xóa vĩnh viễn'}
            </Button>
          </>
        )
      }
    >
      {step === 1 ? (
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
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100 text-sm leading-relaxed">
            <p className="font-semibold mb-2 flex items-center gap-2 text-rose-700 dark:text-rose-300">
              <AlertTriangle size={18} aria-hidden />
              Hành động không thể hoàn tác
            </p>
            <p>
              Bạn chuẩn bị xóa vĩnh viễn toàn bộ các <strong>{entityName}</strong> chưa phát sinh giao dịch
              {typeof totalCount === 'number' ? (
                <>
                  {' '}
                  trong danh mục hiện có <strong className="font-bold underline">{totalCount}</strong> {entityName}
                </>
              ) : null}
              .
            </p>
            <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
              Dữ liệu đã xóa vĩnh viễn sẽ không thể khôi phục. Vui lòng kiểm tra kỹ trước khi bấm xác nhận.
            </p>
          </div>
        </div>
      )}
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
    // eslint-disable-next-line react-hooks/rules-of-hooks -- called unconditionally first; try/catch only catches missing AuthProvider context in isolated tests
    authUser = useSession().user;
  } catch {
    authUser = undefined;
  }
  const isAdmin = isSessionAdmin(authUser ?? getSessionUser());
  const [menuOpen, setMenuOpen] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  if (!isAdmin) return null;

  const isDisabled = typeof totalCount === 'number' && totalCount === 0;

  return (
    <>
      <div ref={menuRef} className="relative inline-block">
        <Button
          type="button"
          variant="outlined"
          size="sm"
          leftIcon={MoreVertical}
          className="whitespace-nowrap"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(prev => !prev)}
        >
          Quản trị
        </Button>

        {menuOpen ? (
          <div
            role="menu"
            className="absolute right-0 mt-1.5 min-w-[220px] z-30 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1"
          >
            <button
              type="button"
              role="menuitem"
              disabled={isDisabled}
              onClick={() => {
                if (isDisabled) return;
                setMenuOpen(false);
                setIsOpen(true);
              }}
              className={
                isDisabled
                  ? 'w-full px-3 py-2 text-left text-xs flex items-center gap-2 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-70'
                  : 'w-full px-3 py-2 text-left text-xs font-medium flex items-center gap-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 transition-colors'
              }
            >
              <Trash2 size={14} className="shrink-0" aria-hidden />
              <span className="whitespace-nowrap">{buttonLabel}</span>
              {isDisabled ? (
                <span className="ml-auto text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  (Danh mục trống)
                </span>
              ) : null}
            </button>
          </div>
        ) : null}
      </div>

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
