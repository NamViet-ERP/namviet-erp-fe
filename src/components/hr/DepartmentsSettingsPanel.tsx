import { useEffect, useMemo, useState } from 'react';
import { Building2, Plus, Pencil, Search, Trash2, UserPlus, Users, UserMinus } from 'lucide-react';
import SectionCard from '../ui/SectionCard';
import ConfirmDialog from '../ui/ConfirmDialog';
import Modal from '../ui/Modal';
import EmptyState from '../ui/EmptyState';
import StatusBadge from '../ui/StatusBadge';
import { showToast } from '../ui/Toast';
import { getApiErrorMessage } from '../../lib/apiClient';
import { getInteractiveRowProps } from '../../lib/a11y/interactiveRow';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import {
  useAssignDepartmentUsers,
  useCreateDepartment,
  useDeleteDepartment,
  useDepartmentUsers,
  useDepartments,
  useRemoveDepartmentUser,
  useUpdateDepartment,
} from '../../hooks/useDepartments';
import type { DepartmentApiDto, DepartmentUserDto } from '../../services/departmentsService';

type DeptForm = { code: string; name: string; block: string };

const EMPTY_FORM: DeptForm = { code: '', name: '', block: '' };

const DEPARTMENT_PRESETS: ReadonlyArray<DeptForm> = [
  { code: 'DA', name: 'Phòng Dự án', block: 'Kỹ thuật & Dự án' },
  { code: 'CU', name: 'Phòng Cung ứng', block: 'Vận hành' },
  { code: 'KHO', name: 'Kho hàng', block: 'Vận hành' },
  { code: 'KT', name: 'Kế toán', block: 'Tài chính' },
  { code: 'BGD', name: 'Ban Giám đốc', block: 'Điều hành' },
];

/** Design read: Archetype D 40/60 Split Workspace — searchable department list + member inspector + preset chips. */
export default function DepartmentsSettingsPanel({ canUpdate }: { canUpdate: boolean }) {
  const { data: departments = [], isPending, isError, refetch } = useDepartments(false);
  const createMutation = useCreateDepartment();
  const updateMutation = useUpdateDepartment();
  const deleteMutation = useDeleteDepartment();
  const assignUsersMutation = useAssignDepartmentUsers();
  const removeUserMutation = useRemoveDepartmentUser();

  const [deptSearch, setDeptSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentApiDto | null>(null);
  const [form, setForm] = useState<DeptForm>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<DepartmentApiDto | null>(null);

  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [assignTarget, setAssignTarget] = useState<DepartmentApiDto | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [assignSearch, setAssignSearch] = useState('');

  useEffect(() => {
    if (departments.length === 0) {
      if (selectedDeptId !== null) setSelectedDeptId(null);
      return;
    }
    if (selectedDeptId === null || !departments.some(d => d.id === selectedDeptId)) {
      setSelectedDeptId(departments[0].id);
    }
  }, [departments, selectedDeptId]);

  const filteredDepartments = useMemo(
    () =>
      departments.filter(d =>
        matchesVietnameseSearch(deptSearch, d.code, d.name, d.block ?? ''),
      ),
    [departments, deptSearch],
  );

  const selectedDept = useMemo(
    () => departments.find(d => d.id === selectedDeptId) ?? departments[0] ?? null,
    [departments, selectedDeptId],
  );

  const activeDeptId = assignTarget?.id ?? selectedDept?.id ?? null;
  const {
    data: departmentUsers = [],
    isPending: usersPending,
  } = useDepartmentUsers(activeDeptId);

  const { data: adminUsersPage, isPending: adminUsersPending } = useAdminUsers({
    page: 1,
    pageSize: 200,
  });

  const assignedUserIdSet = useMemo(
    () => new Set(departmentUsers.map(u => u.id.toLowerCase())),
    [departmentUsers],
  );

  const assignCandidates = useMemo(() => {
    const rows = adminUsersPage?.items ?? [];
    return rows
      .map(u => {
        const userId = u.accountUserId ?? (u.source === 'manual' ? u.id : '');
        return {
          userId,
          employeeCode: u.employeeCode,
          fullName: u.fullName,
          email: u.email,
          department: u.department,
          role: u.role,
          isActive: u.isActive,
        };
      })
      .filter(u => Boolean(u.userId))
      .filter(u => !assignedUserIdSet.has(u.userId.toLowerCase()))
      .filter(u =>
        matchesVietnameseSearch(assignSearch, u.fullName, u.employeeCode, u.email, u.department, u.role),
      );
  }, [adminUsersPage, assignedUserIdSet, assignSearch]);

  const allVisibleSelected =
    assignCandidates.length > 0 &&
    assignCandidates.every(c => selectedUserIds.includes(c.userId));

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (dept: DepartmentApiDto) => {
    setEditing(dept);
    setForm({ code: dept.code, name: dept.name, block: dept.block ?? '' });
    setFormOpen(true);
  };

  const openAssignModal = (dept: DepartmentApiDto) => {
    setSelectedDeptId(dept.id);
    setAssignTarget(dept);
    setSelectedUserIds([]);
    setAssignSearch('');
  };

  const handleSave = async () => {
    const code = form.code.trim();
    const name = form.name.trim();
    if (!code || !name) {
      showToast('warning', 'Nhập mã và tên phòng ban.');
      return;
    }
    const body = {
      code,
      name,
      block: form.block.trim() || null,
      parentId: null as number | null,
    };
    const editingTarget = editing;
    setFormOpen(false);
    try {
      if (editingTarget) {
        await updateMutation.mutateAsync({ id: editingTarget.id, body });
        showToast('success', 'Đã cập nhật phòng ban.');
      } else {
        await createMutation.mutateAsync(body);
        showToast('success', 'Đã tạo phòng ban.');
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể lưu phòng ban.'));
    }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);
    if (selectedDeptId === target.id) setSelectedDeptId(null);
    try {
      await deleteMutation.mutateAsync(target.id);
      showToast('success', `Đã xóa phòng ban ${target.name}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xóa phòng ban.'));
    }
  };

  const handleAssignUsers = async () => {
    if (!assignTarget || selectedUserIds.length === 0) {
      showToast('warning', 'Chọn ít nhất một tài khoản người dùng.');
      return;
    }
    const targetDept = assignTarget;
    const idsToAssign = [...selectedUserIds];
    const idSet = new Set(idsToAssign);
    const optimisticUsers: DepartmentUserDto[] = assignCandidates
      .filter(c => idSet.has(c.userId))
      .map(c => ({
        id: c.userId,
        employeeCode: c.employeeCode,
        name: c.fullName,
        email: c.email,
        role: c.role,
        isActive: c.isActive,
      }));
    setSelectedUserIds([]);
    setAssignTarget(null);
    try {
      const result = await assignUsersMutation.mutateAsync({
        id: targetDept.id,
        userIds: idsToAssign,
        optimisticUsers,
      });
      showToast('success', `Đã gán ${result.assigned} nhân sự vào ${targetDept.name}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể gán nhân sự vào phòng ban.'));
    }
  };

  const handleRemoveUser = async (dept: DepartmentApiDto, userId: string, userName: string) => {
    try {
      await removeUserMutation.mutateAsync({ id: dept.id, userId });
      showToast('success', `Đã gỡ ${userName} khỏi ${dept.name}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể gỡ nhân sự khỏi phòng ban.'));
    }
  };

  const toggleUser = (userId: string) => {
    setSelectedUserIds(prev =>
      prev.includes(userId) ? prev.filter(x => x !== userId) : [...prev, userId],
    );
  };

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(assignCandidates.map(c => c.userId));
      setSelectedUserIds(prev => prev.filter(id => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedUserIds, ...assignCandidates.map(c => c.userId)]);
      setSelectedUserIds(Array.from(merged));
    }
  };

  return (
    <>
      <SectionCard className="hrm-settings-card hrm-settings-card--featured">
        <div className="hrm-settings-card__head">
          <div className="hrm-settings-card__icon hrm-settings-card__icon--primary">
            <Building2 size={20} aria-hidden />
          </div>
          <div className="hrm-settings-card__head-text">
            <h2 className="hrm-settings-card__title">Quản lý Phòng ban</h2>
            <p className="hrm-settings-card__desc">
              Tạo, chỉnh sửa phòng ban và phân bổ tài khoản người dùng hệ thống vào từng phòng ban. Chọn một phòng ban ở cột trái để quản lý thành viên.
            </p>
          </div>
          {canUpdate && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={openCreate}
            >
              <Plus size={16} aria-hidden />
              Thêm phòng ban
            </button>
          )}
        </div>

        {isPending && <p className="hrm-settings-note" role="status">Đang tải phòng ban...</p>}
        {isError && (
          <div className="hrm-invite-state" role="alert">
            <span>Không tải được danh sách phòng ban.</span>
            <button type="button" className="btn btn-outline btn-sm rounded-full" onClick={() => void refetch()}>
              Thử lại
            </button>
          </div>
        )}

        {!isPending && !isError && departments.length === 0 && (
          <EmptyState
            icon={Building2}
            message="Chưa có phòng ban nào. Tạo phòng ban đầu tiên để phân bổ nhân sự."
            action={
              canUpdate ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                  <Plus size={15} aria-hidden />
                  Tạo phòng ban đầu tiên
                </button>
              ) : undefined
            }
          />
        )}

        {!isPending && !isError && departments.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start mt-2">
            {/* Left panel (40%): Searchable list of departments */}
            <div className="lg:col-span-5 rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-lowest)] p-3.5 space-y-3">
              <div className="relative">
                <Search
                  size={15}
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]"
                />
                <input
                  type="search"
                  className="hrm-field-input pl-9"
                  value={deptSearch}
                  onChange={e => setDeptSearch(e.target.value)}
                  placeholder="Tìm mã, tên phòng ban, khối..."
                  aria-label="Tìm kiếm phòng ban"
                />
              </div>

              {filteredDepartments.length === 0 ? (
                <p className="py-6 text-center text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                  Không tìm thấy phòng ban phù hợp.
                </p>
              ) : (
                <div className="space-y-2 max-h-[30rem] overflow-y-auto pr-0.5" role="listbox" aria-label="Danh sách phòng ban">
                  {filteredDepartments.map(dept => {
                    const totalMembers = (dept.userCount ?? 0) + (dept.employeeCount ?? 0);
                    const isSelected = selectedDept?.id === dept.id;
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => setSelectedDeptId(dept.id)}
                        className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/35 shadow-sm'
                            : 'border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:bg-[var(--md-surface-container-low)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="inline-flex items-center rounded-md bg-[var(--md-surface-container-high)] px-1.5 py-0.5 text-[length:var(--fs-micro)] font-semibold text-[var(--md-on-surface)]"
                                style={{ fontFamily: 'var(--font-mono)' }}
                              >
                                {dept.code}
                              </span>
                              <span className="font-semibold text-[length:var(--fs-sm)] text-[var(--md-on-surface)] truncate">
                                {dept.name}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center gap-2 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                              <span>{dept.block || 'Chưa phân khối'}</span>
                              <span aria-hidden>·</span>
                              <span className={dept.isActive ? 'text-[var(--md-success)]' : 'text-[var(--md-on-surface-variant)]'}>
                                {dept.isActive ? 'Hoạt động' : 'Ngừng'}
                              </span>
                            </div>
                          </div>
                          <span
                            className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-0.5 text-[length:var(--fs-xs)] font-medium text-[var(--md-on-surface)]"
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                            title={`Tài khoản hệ thống: ${dept.userCount ?? 0} · Hồ sơ HR: ${dept.employeeCount ?? 0}`}
                          >
                            <Users size={12} aria-hidden />
                            {totalMembers}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right panel (60%): Selected department header + Thành viên phòng ban */}
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-lowest)] p-4 space-y-4">
              {selectedDept ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[var(--md-outline-variant)]">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="inline-flex items-center rounded-md bg-[var(--md-primary-container)] px-2 py-0.5 text-[length:var(--fs-xs)] font-semibold text-[var(--md-on-primary-container)]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {selectedDept.code}
                        </span>
                        <h3 className="text-[length:var(--fs-md)] font-semibold text-[var(--md-on-surface)]">
                          Thành viên phòng ban · {selectedDept.name}
                        </h3>
                        <StatusBadge
                          tone={selectedDept.isActive ? 'success' : 'neutral'}
                          label={selectedDept.isActive ? 'Đang hoạt động' : 'Ngừng'}
                        />
                      </div>
                      <p className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                        Khối: {selectedDept.block || 'Chưa phân khối'} · {departmentUsers.length} tài khoản hệ thống · {selectedDept.employeeCount ?? 0} hồ sơ HR
                      </p>
                    </div>

                    {canUpdate && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openEdit(selectedDept)}
                          aria-label={`Sửa ${selectedDept.name}`}
                        >
                          <Pencil size={14} aria-hidden />
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm text-[var(--md-error)]"
                          onClick={() => setDeleteTarget(selectedDept)}
                          aria-label={`Xóa ${selectedDept.name}`}
                        >
                          <Trash2 size={14} aria-hidden />
                          Xóa
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[length:var(--fs-xs)] font-medium text-[var(--md-on-surface-variant)]">
                      Danh sách tài khoản người dùng ({departmentUsers.length})
                    </span>
                    {canUpdate && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openAssignModal(selectedDept)}
                        aria-label={`Thêm nhân sự vào ${selectedDept.name}`}
                      >
                        <UserPlus size={15} aria-hidden />
                        Thêm nhân sự vào phòng ban
                      </button>
                    )}
                  </div>

                  {usersPending ? (
                    <p className="hrm-settings-note" role="status">Đang tải danh sách thành viên...</p>
                  ) : departmentUsers.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      message={`Phòng ban ${selectedDept.name} chưa có tài khoản nào được gán.`}
                      action={
                        canUpdate ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openAssignModal(selectedDept)}
                          >
                            <UserPlus size={14} aria-hidden />
                            Thêm nhân sự vào phòng ban
                          </button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="wms-inventory-table-wrap">
                      <table className="wms-inventory-table">
                        <thead>
                          <tr>
                            <th className="table-header-cell">Mã NV / TK</th>
                            <th className="table-header-cell">Họ tên</th>
                            <th className="table-header-cell">Email</th>
                            <th className="table-header-cell">Vai trò</th>
                            <th className="table-header-cell">Trạng thái</th>
                            {canUpdate && <th className="table-header-cell">Thao tác</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {departmentUsers.map(member => (
                            <tr key={member.id} className="table-row">
                              <td className="table-cell" style={{ fontFamily: 'var(--font-mono)' }}>
                                {member.employeeCode || '—'}
                              </td>
                              <td className="table-cell font-medium">{member.name}</td>
                              <td className="table-cell">{member.email || '—'}</td>
                              <td className="table-cell">{member.role || '—'}</td>
                              <td className="table-cell">
                                <StatusBadge
                                  tone={member.isActive ? 'success' : 'error'}
                                  label={member.isActive ? 'Hoạt động' : 'Khóa'}
                                />
                              </td>
                              {canUpdate && (
                                <td className="table-cell">
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm text-[var(--md-error)]"
                                    disabled={removeUserMutation.isPending}
                                    onClick={() => void handleRemoveUser(selectedDept, member.id, member.name)}
                                    aria-label={`Gỡ ${member.name} khỏi ${selectedDept.name}`}
                                  >
                                    <UserMinus size={14} aria-hidden />
                                    Gỡ
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                <EmptyState icon={Users} message="Chọn một phòng ban để xem và quản lý thành viên." />
              )}
            </div>
          </div>
        )}
      </SectionCard>

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Sửa phòng ban' : 'Thêm phòng ban'}
        size="sm"
        footer={(
          <>
            <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>Hủy</button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSave()}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              Lưu
            </button>
          </>
        )}
      >
        <div className="flex flex-col gap-3.5">
          {!editing && (
            <div className="space-y-1.5">
              <span className="hrm-field__label block">Mẫu phòng ban nhanh (1-click)</span>
              <div className="flex flex-wrap gap-1.5">
                {DEPARTMENT_PRESETS.map(preset => {
                  const isActivePreset = form.code === preset.code && form.name === preset.name;
                  return (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => setForm({ code: preset.code, name: preset.name, block: preset.block })}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[length:var(--fs-xs)] font-medium transition-colors cursor-pointer ${
                        isActivePreset
                          ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                          : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/35'
                      }`}
                    >
                      {preset.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="hrm-field">
            <span className="hrm-field__label">Mã phòng ban</span>
            <input
              className="hrm-field-input"
              value={form.code}
              onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
              placeholder="VD: HCNS"
            />
          </label>
          <label className="hrm-field">
            <span className="hrm-field__label">Tên phòng ban</span>
            <input
              className="hrm-field-input"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="VD: Hành chính nhân sự"
            />
          </label>
          <label className="hrm-field">
            <span className="hrm-field__label">Khối (tuỳ chọn)</span>
            <input
              className="hrm-field-input"
              value={form.block}
              onChange={e => setForm(f => ({ ...f, block: e.target.value }))}
              placeholder="VD: HCNS, CUNG ỨNG"
            />
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={assignTarget ? `Thêm nhân sự vào phòng ban · ${assignTarget.name}` : 'Thêm nhân sự vào phòng ban'}
        size="wide"
        headerCompact
        footer={(
          <>
            <button type="button" className="btn btn-outline" onClick={() => setAssignTarget(null)}>Đóng</button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleAssignUsers()}
              disabled={assignUsersMutation.isPending || selectedUserIds.length === 0}
            >
              Thêm nhân sự {selectedUserIds.length > 0 ? `(${selectedUserIds.length})` : ''}
            </button>
          </>
        )}
      >
        <p className="hrm-settings-note mb-3">
          Phòng ban hiện có {departmentUsers.length} tài khoản. Tìm và chọn các tài khoản hệ thống bên dưới để gán vào phòng ban.
        </p>
        <input
          className="hrm-field-input mb-3"
          value={assignSearch}
          onChange={e => setAssignSearch(e.target.value)}
          placeholder="Tìm theo họ tên, mã nhân viên, email..."
          aria-label="Tìm nhân sự để thêm vào phòng ban"
        />
        <div
          className="wms-inventory-table-wrap"
          style={{ maxHeight: 'min(58vh, 28rem)', overflowY: 'auto', overflowX: 'auto' }}
        >
          <table className="wms-inventory-table">
            <thead className="sticky top-0 z-[1]">
              <tr>
                <th className="table-header-cell w-11 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Chọn tất cả nhân sự đang hiển thị"
                    disabled={assignCandidates.length === 0}
                  />
                </th>
                <th className="table-header-cell whitespace-nowrap">Mã NV / TK</th>
                <th className="table-header-cell min-w-[11rem] whitespace-nowrap">Họ tên</th>
                <th className="table-header-cell min-w-[14rem] whitespace-nowrap">Email</th>
                <th className="table-header-cell min-w-[8rem] whitespace-nowrap">Vai trò</th>
                <th className="table-header-cell min-w-[10rem] whitespace-nowrap">Phòng hiện tại</th>
              </tr>
            </thead>
            <tbody>
              {adminUsersPending ? (
                <tr className="table-row">
                  <td className="table-cell" colSpan={6}>Đang tải danh sách tài khoản...</td>
                </tr>
              ) : assignCandidates.length === 0 ? (
                <tr className="table-row">
                  <td className="table-cell" colSpan={6}>Không còn tài khoản phù hợp để thêm vào phòng ban.</td>
                </tr>
              ) : (
                assignCandidates.map(candidate => {
                  const isSelected = selectedUserIds.includes(candidate.userId);
                  return (
                    <tr
                      key={candidate.userId}
                      onClick={() => toggleUser(candidate.userId)}
                      {...getInteractiveRowProps(() => toggleUser(candidate.userId))}
                      className={`table-row cursor-pointer select-none transition-colors ${
                        isSelected
                          ? 'bg-[var(--md-primary-container)]/35'
                          : 'hover:bg-[var(--md-surface-container-low)]'
                      }`}
                    >
                      <td className="table-cell w-11 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleUser(candidate.userId)}
                          onClick={e => e.stopPropagation()}
                          aria-label={`Chọn ${candidate.fullName}`}
                        />
                      </td>
                      <td className="table-cell whitespace-nowrap" style={{ fontFamily: 'var(--font-mono)' }}>
                        {candidate.employeeCode || '—'}
                      </td>
                      <td className="table-cell min-w-[11rem] whitespace-nowrap font-medium">{candidate.fullName}</td>
                      <td className="table-cell min-w-[14rem] whitespace-nowrap">{candidate.email || '—'}</td>
                      <td className="table-cell min-w-[8rem] whitespace-nowrap">{candidate.role || '—'}</td>
                      <td className="table-cell min-w-[10rem] whitespace-nowrap">{candidate.department || 'Chưa phân phòng'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Xóa phòng ban?"
        message={
          deleteTarget
            ? `Xóa "${deleteTarget.name}"? Hệ thống sẽ chặn nếu còn nhân viên, tài khoản người dùng hoặc kế hoạch tuyển dụng.`
            : ''
        }
        confirmLabel="Xóa"
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
