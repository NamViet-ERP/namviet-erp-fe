import type React from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Plus, Trash2, UserCog, Pencil, KeyRound, Building2, Database } from 'lucide-react';
import DepartmentsSettingsPanel from '../../components/hr/DepartmentsSettingsPanel';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SearchBar from '../../components/ui/SearchBar';
import SectionCard from '../../components/ui/SectionCard';
import { showToast } from '../../components/ui/Toast';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useRoles, useCreateRole, useDeleteRole, useToggleRoleStatus } from '../../hooks/useRoles';
import { usePermissionCatalog } from '../../hooks/useRolePermissions';
import { getApiErrorMessage } from '../../lib/apiClient';
import { UI_LOADING } from '../../lib/uiMessages';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { isSameRoleLabel, type SystemRole } from '../../services/rolesService';
import AdminMaintenancePanel from './settings/AdminMaintenancePanel';
import AdminRoleEditModal from './settings/AdminRoleEditModal';

export default function AdminSettingsPage() {
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const [activeTab, setActiveTab] = useState<'roles' | 'departments' | 'maintenance'>('roles');
  const [label, setLabel] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ code: string; label: string } | null>(null);
  const [editTarget, setEditTarget] = useState<SystemRole | null>(null);

  const { data: allRoles = [], isLoading } = useRoles();
  const { data: permissionCatalog = [] } = usePermissionCatalog();
  const createMutation = useCreateRole();
  const deleteMutation = useDeleteRole();
  const toggleMutation = useToggleRoleStatus();

  const q = searchTerm.trim();
  const roles = !q
    ? allRoles
    : allRoles.filter(r => matchesVietnameseSearch(q, r.label, r.code));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = label.trim();
    if (!val) {
      showToast('warning', 'Vui lòng nhập tên vai trò');
      return;
    }
    if (allRoles.some(role => isSameRoleLabel(role.label, val))) {
      showToast('warning', 'Tên vai trò đã tồn tại.');
      return;
    }
    try {
      await createMutation.mutateAsync({ label: val });
      showToast('success', `Đã thêm vai trò "${val}"`);
      setLabel('');
    } catch (err: unknown) {
      showToast('error', getApiErrorMessage(err, 'Không thể thêm vai trò'));
    }
  };

  const handleToggle = async (roleCode: string) => {
    try {
      await toggleMutation.mutateAsync(roleCode);
    } catch (err: unknown) {
      showToast('error', getApiErrorMessage(err, 'Không thể thay đổi trạng thái'));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.code);
      showToast('success', `Đã xóa vai trò "${deleteTarget.label}"`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      showToast('error', getApiErrorMessage(err, 'Không thể xóa vai trò'));
    }
  };

  return (
    <PageShell variant="list" className="hrm-page">
      <PageHeader
        eyebrow="Admin"
        title="Thiết lập hệ thống"
        subtitle="Quản lý vai trò phân quyền và cơ cấu phòng ban, nhân sự trong hệ thống."
      />

      <div
        role="tablist"
        aria-label="Phân mục thiết lập hệ thống"
        className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] mb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'roles'}
          onClick={() => setActiveTab('roles')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
            activeTab === 'roles'
              ? 'bg-[var(--md-surface)] text-[var(--md-primary)] shadow-sm'
              : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
          }`}
        >
          <Shield size={16} aria-hidden />
          Vai trò hệ thống
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'departments'}
          onClick={() => setActiveTab('departments')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
            activeTab === 'departments'
              ? 'bg-[var(--md-surface)] text-[var(--md-primary)] shadow-sm'
              : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
          }`}
        >
          <Building2 size={16} aria-hidden />
          Quản lý Phòng ban
        </button>
        {isAdmin ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'maintenance'}
            onClick={() => setActiveTab('maintenance')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'maintenance'
                ? 'bg-[var(--md-surface)] text-[var(--md-primary)] shadow-sm'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Database size={16} aria-hidden />
            Bảo trì dữ liệu
          </button>
        ) : null}
      </div>

      {activeTab === 'departments' ? (
        <DepartmentsSettingsPanel canUpdate />
      ) : activeTab === 'maintenance' && isAdmin ? (
        <AdminMaintenancePanel />
      ) : (
      <div className="hrm-settings-grid hrm-settings-grid--recruitment">
        <SectionCard className="hrm-settings-card hrm-settings-card--featured">
          <div className="hrm-settings-card__head">
            <div className="hrm-settings-card__icon hrm-settings-card__icon--primary">
              <Shield size={20} />
            </div>
            <div>
              <h2 className="hrm-settings-card__title">Danh sách vai trò</h2>
              <p className="hrm-settings-card__desc">
                Sửa tên, bật/tắt hoặc xóa vai trò — vai trò tắt sẽ không hiện khi cấp tài khoản.
              </p>
            </div>
          </div>

          <form onSubmit={handleAdd} className="hrm-recruitment-add-form hrm-admin-role-add-form">
            <input
              type="text"
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="Tên vai trò (VD: Trưởng phòng Kho)"
              aria-label="Tên vai trò mới"
              className="hrm-field-input flex-1"
              disabled={createMutation.isPending}
            />
            <Button type="submit" variant="filled" leftIcon={Plus} className="h-10 shrink-0" disabled={createMutation.isPending}>
              Thêm
            </Button>
          </form>

          <div className="hrm-recruitment-position-search">
            <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Tìm theo tên vai trò..." />
          </div>

          {isLoading ? (
            <div className="hrm-recruitment-positions-empty">{UI_LOADING.roles}</div>
          ) : roles.length === 0 ? (
            <div className="hrm-recruitment-positions-empty">
              {searchTerm ? 'Không tìm thấy vai trò phù hợp.' : 'Chưa có vai trò nào.'}
            </div>
          ) : (
            <div className="hrm-recruitment-positions-grid" aria-label="Danh sách vai trò, sắp xếp A-Z theo tên">
              {roles.map(role => (
                <div
                  key={role.code}
                  className={`hrm-recruitment-position-card hrm-admin-role-card hrm-admin-role-card--stacked${role.isActive ? '' : ' hrm-recruitment-position-card--inactive'}`}
                >
                  <div className="hrm-admin-role-card__text min-w-0">
                    <span className="hrm-recruitment-position-card__name" title={role.label}>
                      {role.label}
                    </span>
                  </div>
                  <div className="hrm-admin-role-card__toolbar">
                    <div className="hrm-admin-role-card__tool-group">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/settings/roles/${encodeURIComponent(role.code)}/permissions`)}
                        className="hrm-admin-role-card__tool"
                        title="Ma trận quyền"
                        aria-label={`Ma trận quyền ${role.label}`}
                      >
                        <KeyRound size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditTarget(role)}
                        className="hrm-admin-role-card__tool"
                        title="Sửa tên vai trò"
                        aria-label={`Sửa tên vai trò ${role.label}`}
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                    <span className="hrm-admin-role-card__tool-divider" aria-hidden />
                    <button
                      type="button"
                      onClick={() => handleToggle(role.code)}
                      className={`hrm-toggle-switch hrm-admin-role-card__toggle${role.isActive ? ' hrm-toggle-switch--on' : ''}`}
                      role="switch"
                      aria-checked={role.isActive}
                      aria-label={`${role.isActive ? 'Tắt' : 'Bật'} vai trò ${role.label}`}
                      title={role.isActive ? 'Đang bật' : 'Đang tắt'}
                    >
                      <span className="hrm-toggle-switch__thumb" aria-hidden />
                    </button>
                    <span className="hrm-admin-role-card__tool-divider" aria-hidden />
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ code: role.code, label: role.label })}
                      className="hrm-admin-role-card__tool hrm-admin-role-card__tool--danger"
                      title="Xóa vai trò"
                      aria-label={`Xóa vai trò ${role.label}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="hrm-recruitment-positions-meta">
            Tổng <strong>{roles.length}</strong> vai trò · Sắp xếp A-Z theo tên
            {searchTerm && <> · Đang lọc theo "{searchTerm}"</>}
          </p>
        </SectionCard>

        <SectionCard className="hrm-settings-card">
          <div className="hrm-settings-card__head">
            <div className="hrm-settings-card__icon hrm-settings-card__icon--neutral">
              <UserCog size={20} />
            </div>
            <div>
              <h2 className="hrm-settings-card__title">Hướng dẫn vận hành</h2>
            </div>
          </div>
          <ul className="hrm-settings-list">
            <li>
              <strong>Quyền hạn:</strong> Mở ma trận quyền theo catalog hệ thống{' '}
              {permissionCatalog.length > 0
                ? `(${permissionCatalog.length} quyền hệ thống)`
                : '(catalog quyền hệ thống)'}
              .
            </li>
            <li><strong>Sửa tên:</strong> Chỉ đổi tên hiển thị — quyền và người dùng đang gán không đổi.</li>
            <li><strong>Bật:</strong> Vai trò hiển thị khi cấp tài khoản hoặc đổi quyền.</li>
            <li><strong>Tắt:</strong> Ẩn khỏi danh sách chọn — không xóa người dùng đang dùng vai trò đó.</li>
            <li><strong>Xóa:</strong> Gỡ vai trò khỏi hệ thống; chỉ thực hiện khi không còn gán cho ai.</li>
          </ul>
          <Link to="/admin/users" className="hrm-settings-link">
            <UserCog size={15} />
            Đi tới quản lý người dùng
          </Link>
        </SectionCard>
      </div>
      )}

      <AdminRoleEditModal
        key={editTarget ? `edit-${editTarget.code}` : 'edit-closed'}
        target={editTarget}
        allRoles={allRoles}
        onClose={() => setEditTarget(null)}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa vai trò"
        message={
          <>
            Bạn có chắc muốn xóa vai trò{' '}
            <strong className="confirm-dialog__emphasis">&ldquo;{deleteTarget?.label}&rdquo;</strong>?
            <br />
            <span className="confirm-dialog__subtext">Hành động này không thể hoàn tác.</span>
          </>
        }
        confirmLabel="Xóa vĩnh viễn"
        cancelLabel="Hủy bỏ"
        isLoading={deleteMutation.isPending}
      />
    </PageShell>
  );
}
