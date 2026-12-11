import type React from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import { showToast } from '../../components/ui/Toast';
import DetailFieldGrid from '../../components/hr/DetailFieldGrid';
import { FieldView } from '../../components/hr/DetailFields';
import HrmProfileStripPhoto from '../../components/hr/HrmProfileStripPhoto';
import EmployeeRecordView from '../../components/hr/EmployeeRecordView';
import { HrmLoadingState } from '../../components/hr/HrmNotFound';
import { getSessionUser } from '../../constants/systemUsers';
import { useEmployee } from '../../hooks/useEmployees';
import { getApiErrorMessage } from '../../lib/apiClient';
import { validatePassword } from '../../lib/validatePassword';
import { authService } from '../../services/authService';

export default function UserProfilePage() {
  const navigate = useNavigate();
  const sessionUser = getSessionUser();
  const { data: employee, isLoading, isError } = useEmployee(sessionUser?.employeeId);

  const [changePwOpen, setChangePwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [isChangingPw, setIsChangingPw] = useState(false);

  const resetPwModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwErrors({});
  };

  const openChangePw = () => {
    resetPwModal();
    setChangePwOpen(true);
  };

  const closeChangePw = () => {
    if (isChangingPw) return;
    resetPwModal();
    setChangePwOpen(false);
  };

  const handleChangePassword = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const next: Record<string, string> = {};
    if (!currentPassword.trim()) {
      next.currentPassword = 'Vui lòng nhập mật khẩu hiện tại';
    }
    const newPwErr = validatePassword(newPassword);
    if (newPwErr) {
      next.newPassword = newPwErr;
    } else if (newPassword === currentPassword) {
      next.newPassword = 'Mật khẩu mới phải khác mật khẩu hiện tại';
    }
    if (!confirmPassword) {
      next.confirmPassword = 'Vui lòng xác nhận mật khẩu mới';
    } else if (confirmPassword !== newPassword) {
      next.confirmPassword = 'Mật khẩu xác nhận không khớp';
    }

    setPwErrors(next);
    if (Object.keys(next).length > 0) return;

    setIsChangingPw(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      showToast('success', 'Đã đổi mật khẩu thành công');
      resetPwModal();
      setChangePwOpen(false);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể đổi mật khẩu'));
    } finally {
      setIsChangingPw(false);
    }
  };

  if (!sessionUser) {
    return (
      <PageShell variant="detail" className="flex items-center justify-center min-h-[40dvh]">
        <p className="text-sm text-[var(--md-on-surface-variant)]">Không có phiên đăng nhập.</p>
      </PageShell>
    );
  }

  const displayName = employee?.fullName || sessionUser.name || sessionUser.username;
  const displayRole = sessionUser.roleLabel || sessionUser.role;
  const employeeCode = employee?.code || sessionUser.employeeCode;
  const department = employee?.department || sessionUser.department;
  const position = employee?.position || sessionUser.position;
  const phone = employee?.personalPhone || sessionUser.phone;
  const subtitleParts = [
    displayRole,
    employeeCode ? `Mã NV: ${employeeCode}` : null,
  ].filter(Boolean);

  return (
    <PageShell variant="detail" className="hrm-page w-full">
      <PageHeader
        variant="detail"
        onBack={() => navigate(-1)}
        title={displayName}
        subtitle={subtitleParts.join(' • ') || sessionUser.username}
      />

      <div className="hrm-profile-strip">
        <HrmProfileStripPhoto
          name={displayName}
          photoUrl={employee?.profilePhoto?.previewUrl}
          pending={null}
          isEditing={false}
          onFile={() => {}}
          onRemove={() => {}}
        />
        <div>
          <p className="font-bold text-lg text-[var(--md-on-surface)]">{displayName}</p>
          <p className="text-sm text-[var(--md-on-surface-variant)]">
            {position || displayRole || sessionUser.username}
          </p>
        </div>
      </div>

      <SectionCard variant="detail" title="Thông tin tài khoản">
        <DetailFieldGrid>
          <FieldView label="Họ và tên" value={displayName} />
          <FieldView label="Tên đăng nhập" value={sessionUser.username} />
          <FieldView label="Email" value={sessionUser.email} />
          <FieldView label="Vai trò" value={displayRole} />
          <FieldView label="Mã nhân viên" value={employeeCode} />
          <FieldView label="Bộ phận" value={department} />
          <FieldView label="Chức vụ" value={position} />
          <FieldView label="Số điện thoại" value={phone} />
          <FieldView label="Trạng thái tài khoản" value="Đang hoạt động" />
        </DetailFieldGrid>
      </SectionCard>

      <SectionCard variant="detail" title="Bảo mật tài khoản">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--md-on-surface)]">Mật khẩu đăng nhập</p>
            <p className="text-sm text-[var(--md-on-surface-variant)]">
              Đổi mật khẩu định kỳ để bảo vệ tài khoản của bạn. Mật khẩu tối thiểu 8 ký tự gồm chữ hoa, chữ thường và số.
            </p>
          </div>
          <Button type="button" variant="outlined" leftIcon={KeyRound} onClick={openChangePw}>
            Đổi mật khẩu
          </Button>
        </div>
      </SectionCard>

      <Modal
        isOpen={changePwOpen}
        onClose={closeChangePw}
        title="Đổi mật khẩu"
        subtitle="Nhập mật khẩu hiện tại và mật khẩu mới cho tài khoản của bạn."
        size="sm"
        footer={(
          <>
            <Button type="button" variant="outlined" onClick={closeChangePw} disabled={isChangingPw}>
              Hủy
            </Button>
            <Button type="button" variant="filled" onClick={() => void handleChangePassword()} disabled={isChangingPw}>
              {isChangingPw ? 'Đang lưu...' : 'Xác nhận đổi mật khẩu'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
          <FormField label="Mật khẩu hiện tại" required error={pwErrors.currentPassword}>
            <input
              type="password"
              className="form-input"
              value={currentPassword}
              onChange={e => {
                setCurrentPassword(e.target.value);
                setPwErrors(prev => ({ ...prev, currentPassword: '' }));
              }}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu hiện tại"
              disabled={isChangingPw}
            />
          </FormField>
          <FormField label="Mật khẩu mới" required error={pwErrors.newPassword}>
            <input
              type="password"
              className="form-input"
              value={newPassword}
              onChange={e => {
                setNewPassword(e.target.value);
                setPwErrors(prev => ({ ...prev, newPassword: '' }));
              }}
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự (hoa, thường, số)"
              disabled={isChangingPw}
            />
          </FormField>
          <FormField label="Xác nhận mật khẩu mới" required error={pwErrors.confirmPassword}>
            <input
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={e => {
                setConfirmPassword(e.target.value);
                setPwErrors(prev => ({ ...prev, confirmPassword: '' }));
              }}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              disabled={isChangingPw}
            />
          </FormField>
        </form>
      </Modal>

      {sessionUser.employeeId ? (
        isLoading ? (
          <HrmLoadingState />
        ) : !isError && employee ? (
          <EmployeeRecordView employee={employee} />
        ) : null
      ) : null}
    </PageShell>
  );
}
