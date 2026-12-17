import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import Modal from '../ui/Modal';
import Pagination from '../ui/Pagination';
import SelectField from '../ui/SelectField';
import StatusBadge from '../ui/StatusBadge';
import type { ListPageSize } from '../../constants/pagination';
import { getInteractiveRowProps } from '../../lib/a11y/interactiveRow';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import type { AdminUserRow } from '../../services/adminUsersService';
import type { DepartmentApiDto, DepartmentUserDto } from '../../services/departmentsService';

type StatusFilter = 'all' | 'current' | 'unassigned' | 'other';

interface AssignCandidate {
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  department: string;
  role: string;
  isActive: boolean;
  isInCurrentDept: boolean;
  isUnassigned: boolean;
  isInOtherDept: boolean;
}

interface FilterState {
  deptId: number | null;
  search: string;
  statusFilter: StatusFilter;
  roleFilter: string;
  currentPage: number;
  pageSize: ListPageSize;
}

interface DraftSelectionState {
  deptId: number;
  selectedIds: Set<string>;
}

export interface DepartmentAssignUsersSavePayload {
  addedIds: string[];
  removedIds: string[];
  addedOptimisticUsers: DepartmentUserDto[];
}

export interface DepartmentAssignUsersModalProps {
  department: DepartmentApiDto | null;
  departmentUsers: DepartmentUserDto[];
  allAdminUsers: AdminUserRow[];
  isLoadingUsers: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: DepartmentAssignUsersSavePayload) => Promise<void>;
}

const DEFAULT_PAGE_SIZE: ListPageSize = 10;

function createDefaultFilterState(deptId: number | null): FilterState {
  return {
    deptId,
    search: '',
    statusFilter: 'all',
    roleFilter: 'all',
    currentPage: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

function getBucketRank(candidate: AssignCandidate): number {
  if (candidate.isInCurrentDept) return 0;
  if (candidate.isUnassigned) return 1;
  return 2;
}

export default function DepartmentAssignUsersModal({
  department,
  departmentUsers,
  allAdminUsers,
  isLoadingUsers,
  isSaving,
  onClose,
  onSave,
}: DepartmentAssignUsersModalProps) {
  const deptId = department?.id ?? null;
  const [filterState, setFilterState] = useState<FilterState>(() => createDefaultFilterState(deptId));
  const [draftState, setDraftState] = useState<DraftSelectionState | null>(null);

  const filters = filterState.deptId === deptId ? filterState : createDefaultFilterState(deptId);
  const { search, statusFilter, roleFilter, currentPage, pageSize } = filters;

  const updateFilters = (patch: Partial<Omit<FilterState, 'deptId'>>) => {
    setFilterState(prev => {
      const base = prev.deptId === deptId ? prev : createDefaultFilterState(deptId);
      return { ...base, ...patch, deptId };
    });
  };

  const assignedByLowerId = useMemo(() => {
    const map = new Map<string, DepartmentUserDto>();
    for (const user of departmentUsers) {
      if (user.id) map.set(user.id.toLowerCase(), user);
    }
    return map;
  }, [departmentUsers]);

  const candidates = useMemo<AssignCandidate[]>(() => {
    const seenLower = new Set<string>();
    const raw: Array<{
      userId: string;
      employeeCode: string;
      fullName: string;
      email: string;
      department: string;
      role: string;
      isActive: boolean;
    }> = [];

    for (const u of allAdminUsers) {
      const userId = (u.accountUserId ?? (u.source === 'manual' ? u.id : '')).trim();
      if (!userId) continue;
      const lower = userId.toLowerCase();
      if (seenLower.has(lower)) continue;
      seenLower.add(lower);
      raw.push({
        userId,
        employeeCode: u.employeeCode,
        fullName: u.fullName,
        email: u.email,
        department: u.department,
        role: u.role,
        isActive: u.isActive,
      });
    }

    for (const du of departmentUsers) {
      const userId = du.id.trim();
      if (!userId) continue;
      const lower = userId.toLowerCase();
      if (seenLower.has(lower)) continue;
      seenLower.add(lower);
      raw.push({
        userId,
        employeeCode: du.employeeCode,
        fullName: du.name,
        email: du.email,
        department: department?.name ?? '',
        role: du.role,
        isActive: du.isActive,
      });
    }

    return raw
      .map(item => {
        const isInCurrentDept = assignedByLowerId.has(item.userId.toLowerCase());
        const isUnassigned = !isInCurrentDept && !item.department?.trim();
        const isInOtherDept = !isInCurrentDept && !isUnassigned;
        return {
          ...item,
          isInCurrentDept,
          isUnassigned,
          isInOtherDept,
        };
      })
      .sort((a, b) => {
        const rankDiff = getBucketRank(a) - getBucketRank(b);
        if (rankDiff !== 0) return rankDiff;
        return a.fullName.localeCompare(b.fullName, 'vi');
      });
  }, [allAdminUsers, departmentUsers, assignedByLowerId, department?.name]);

  const currentMemberIds = useMemo(
    () => candidates.filter(c => c.isInCurrentDept).map(c => c.userId),
    [candidates],
  );

  const hasUserToggled = deptId !== null && draftState !== null && draftState.deptId === deptId;
  const draftSelectedIds = useMemo(
    () => (hasUserToggled ? draftState.selectedIds : new Set(currentMemberIds)),
    [hasUserToggled, draftState, currentMemberIds],
  );

  const roleOptions = useMemo(() => {
    const roles = Array.from(new Set(candidates.map(c => c.role.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'vi'),
    );
    return [{ value: 'all', label: 'Tất cả vai trò' }, ...roles.map(r => ({ value: r, label: r }))];
  }, [candidates]);

  const counts = useMemo(() => {
    let current = 0;
    let unassigned = 0;
    let other = 0;
    for (const c of candidates) {
      if (c.isInCurrentDept) current += 1;
      else if (c.isUnassigned) unassigned += 1;
      else other += 1;
    }
    return {
      all: candidates.length,
      current,
      unassigned,
      other,
    };
  }, [candidates]);

  const filteredCandidates = useMemo(() => {
    return candidates.filter(c => {
      if (statusFilter === 'current' && !c.isInCurrentDept) return false;
      if (statusFilter === 'unassigned' && !c.isUnassigned) return false;
      if (statusFilter === 'other' && !c.isInOtherDept) return false;
      if (roleFilter !== 'all' && c.role.trim() !== roleFilter) return false;
      if (
        search.trim() !== '' &&
        !matchesVietnameseSearch(search, c.fullName, c.employeeCode, c.email, c.department, c.role)
      ) {
        return false;
      }
      return true;
    });
  }, [candidates, statusFilter, roleFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedCandidates = useMemo(
    () => filteredCandidates.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredCandidates, safePage, pageSize],
  );

  const allPageSelected =
    pagedCandidates.length > 0 && pagedCandidates.every(c => draftSelectedIds.has(c.userId));
  const somePageSelected =
    pagedCandidates.some(c => draftSelectedIds.has(c.userId)) && !allPageSelected;

  const { addedIds, removedIds, addedOptimisticUsers } = useMemo(() => {
    const added: string[] = [];
    const removed: string[] = [];
    const optimistic: DepartmentUserDto[] = [];

    for (const c of candidates) {
      const selectedNow = draftSelectedIds.has(c.userId);
      if (!c.isInCurrentDept && selectedNow) {
        added.push(c.userId);
        optimistic.push({
          id: c.userId,
          employeeCode: c.employeeCode,
          name: c.fullName,
          email: c.email,
          role: c.role,
          isActive: c.isActive,
        });
      } else if (c.isInCurrentDept && !selectedNow) {
        const canonicalId = assignedByLowerId.get(c.userId.toLowerCase())?.id ?? c.userId;
        removed.push(canonicalId);
      }
    }

    return { addedIds: added, removedIds: removed, addedOptimisticUsers: optimistic };
  }, [candidates, draftSelectedIds, assignedByLowerId]);

  const hasChanges = addedIds.length > 0 || removedIds.length > 0;
  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all' || roleFilter !== 'all';

  const submitLabel =
    addedIds.length > 0 && removedIds.length > 0
      ? `Lưu thay đổi (+${addedIds.length} / -${removedIds.length})`
      : addedIds.length > 0
        ? `Thêm nhân sự (+${addedIds.length})`
        : removedIds.length > 0
          ? `Gỡ nhân sự (-${removedIds.length})`
          : 'Lưu thay đổi';

  const updateSelection = (updater: (next: Set<string>) => void) => {
    if (deptId === null) return;
    const next = new Set(draftSelectedIds);
    updater(next);
    setDraftState({ deptId, selectedIds: next });
  };

  const toggleUser = (userId: string) => {
    updateSelection(next => {
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
    });
  };

  const toggleAllOnPage = () => {
    updateSelection(next => {
      if (allPageSelected) {
        for (const c of pagedCandidates) next.delete(c.userId);
      } else {
        for (const c of pagedCandidates) next.add(c.userId);
      }
    });
  };

  const resetAllFilters = () => {
    updateFilters({
      search: '',
      statusFilter: 'all',
      roleFilter: 'all',
      currentPage: 1,
    });
  };

  const handleClose = () => {
    setDraftState(null);
    setFilterState(createDefaultFilterState(null));
    onClose();
  };

  const handleSubmit = async () => {
    if (!department || !hasChanges || isSaving) return;
    const payload: DepartmentAssignUsersSavePayload = {
      addedIds,
      removedIds,
      addedOptimisticUsers,
    };
    setDraftState(null);
    setFilterState(createDefaultFilterState(null));
    await onSave(payload);
  };

  const statusChips: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'all', label: 'Tất cả', count: counts.all },
    { key: 'current', label: 'Đã thuộc phòng này', count: counts.current },
    { key: 'unassigned', label: 'Chưa phân phòng', count: counts.unassigned },
    { key: 'other', label: 'Thuộc phòng khác', count: counts.other },
  ];

  return (
    <Modal
      isOpen={Boolean(department)}
      onClose={handleClose}
      title={department ? `Quản lý nhân sự phòng ban · ${department.name}` : 'Quản lý nhân sự phòng ban'}
      subtitle={
        department ? (
          <p className="mt-1 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
            Phòng ban hiện có {departmentUsers.length} tài khoản. Tích chọn để thêm hoặc bỏ tích để gỡ tài khoản khỏi phòng ban.
          </p>
        ) : undefined
      }
      size="wide"
      headerCompact
      beforeBody={
        <div className="px-6 py-3.5 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[14rem]">
              <Search
                size={15}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]"
              />
              <input
                type="search"
                className="hrm-field-input pl-9"
                value={search}
                onChange={e => updateFilters({ search: e.target.value, currentPage: 1 })}
                placeholder="Tìm theo họ tên, mã nhân viên, email..."
                aria-label="Tìm nhân sự để thêm vào phòng ban"
              />
            </div>

            <SelectField
              variant="hrm"
              value={roleFilter}
              onChange={value => updateFilters({ roleFilter: value, currentPage: 1 })}
              options={roleOptions}
              aria-label="Lọc theo vai trò"
              className="min-w-[11.5rem] shrink-0"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Lọc theo trạng thái phân phòng"
          >
            {statusChips.map(chip => {
              const isActive = statusFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => updateFilters({ statusFilter: chip.key, currentPage: 1 })}
                  className={`hrm-status-chip whitespace-nowrap text-[length:var(--fs-xs)] px-3 py-1${
                    isActive ? ' hrm-status-chip--active' : ''
                  }`}
                >
                  {chip.label} ({chip.count})
                </button>
              );
            })}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[length:var(--fs-xs)] font-medium text-[var(--md-primary)] hover:bg-[var(--tint-primary-hover)] whitespace-nowrap cursor-pointer"
              >
                <X size={13} aria-hidden />
                Xóa lọc
              </button>
            )}
          </div>
        </div>
      }
      footer={(
        <>
          <div className="flex flex-wrap items-center gap-2 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)] tabular-nums">
            <span>
              Đang chọn <strong className="text-[var(--md-on-surface)]">{draftSelectedIds.size}</strong> tài khoản
            </span>
            {addedIds.length > 0 && (
              <StatusBadge tone="success" label={`+${addedIds.length} thêm`} />
            )}
            {removedIds.length > 0 && (
              <StatusBadge tone="warning" label={`-${removedIds.length} gỡ`} />
            )}
          </div>
          <div className="md-dialog__footer-actions">
            <button type="button" className="btn btn-outline" onClick={handleClose} disabled={isSaving}>
              Đóng
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSubmit()}
              disabled={!hasChanges || isSaving}
            >
              {submitLabel}
            </button>
          </div>
        </>
      )}
    >
      <div className="rounded-2xl border border-[var(--table-border)] overflow-hidden bg-[var(--md-surface)]">
        <div
          className="wms-inventory-table-wrap wms-inventory-table-wrap--flush-top"
          style={{ maxHeight: 'min(52vh, 26rem)', overflowY: 'auto', overflowX: 'auto' }}
        >
          <table className="wms-inventory-table">
            <thead className="sticky top-0 z-[1]">
              <tr>
                <th className="table-header-cell w-11 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    ref={el => {
                      if (el) el.indeterminate = somePageSelected;
                    }}
                    onChange={toggleAllOnPage}
                    aria-label="Chọn tất cả nhân sự trên trang này"
                    disabled={pagedCandidates.length === 0}
                  />
                </th>
                <th className="table-header-cell whitespace-nowrap">Mã NV / TK</th>
                <th className="table-header-cell min-w-[11rem] whitespace-nowrap">Họ tên</th>
                <th className="table-header-cell min-w-[13rem] whitespace-nowrap">Email</th>
                <th className="table-header-cell min-w-[8rem] whitespace-nowrap">Vai trò</th>
                <th className="table-header-cell min-w-[12rem] whitespace-nowrap">Phòng hiện tại</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingUsers ? (
                <tr className="table-row">
                  <td className="table-cell" colSpan={6}>Đang tải danh sách tài khoản...</td>
                </tr>
              ) : filteredCandidates.length === 0 ? (
                <tr className="table-row">
                  <td className="table-cell text-center py-6 text-[var(--md-on-surface-variant)]" colSpan={6}>
                    {hasActiveFilters
                      ? 'Không tìm thấy tài khoản phù hợp với bộ lọc hiện tại.'
                      : 'Không có tài khoản người dùng nào trong hệ thống.'}
                  </td>
                </tr>
              ) : (
                pagedCandidates.map(candidate => {
                  const isSelected = draftSelectedIds.has(candidate.userId);
                  const isPendingRemoval = candidate.isInCurrentDept && !isSelected;
                  const isPendingAdd = !candidate.isInCurrentDept && isSelected;

                  const rowClass = isPendingRemoval
                    ? 'bg-[var(--md-warning-container)]/35'
                    : isSelected
                      ? 'bg-[var(--md-primary-container)]/30'
                      : 'hover:bg-[var(--md-surface-container-low)]';

                  return (
                    <tr
                      key={candidate.userId}
                      onClick={() => toggleUser(candidate.userId)}
                      {...getInteractiveRowProps(() => toggleUser(candidate.userId))}
                      className={`table-row cursor-pointer select-none transition-colors ${rowClass}`}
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
                      <td className="table-cell min-w-[11rem] whitespace-nowrap font-medium">
                        {candidate.fullName}
                      </td>
                      <td className="table-cell min-w-[13rem] whitespace-nowrap">{candidate.email || '—'}</td>
                      <td className="table-cell min-w-[8rem] whitespace-nowrap">{candidate.role || '—'}</td>
                      <td className="table-cell min-w-[12rem] whitespace-nowrap">
                        {candidate.isInCurrentDept && isSelected ? (
                          <StatusBadge tone="primary" label="Đã thuộc phòng này" />
                        ) : isPendingRemoval ? (
                          <StatusBadge tone="warning" label="Sẽ gỡ khỏi phòng" />
                        ) : isPendingAdd ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>{candidate.department || 'Chưa phân phòng'}</span>
                            <StatusBadge tone="success" label="Sẽ thêm vào phòng" />
                          </div>
                        ) : (
                          <span className={candidate.isUnassigned ? 'text-[var(--md-on-surface-variant)]' : ''}>
                            {candidate.department || 'Chưa phân phòng'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          embedded
          itemLabel="tài khoản"
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={page => updateFilters({ currentPage: page })}
          pageSize={pageSize}
          onPageSizeChange={size => updateFilters({ pageSize: size, currentPage: 1 })}
          totalItems={filteredCandidates.length}
        />
      </div>
    </Modal>
  );
}
