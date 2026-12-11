import { apiClient } from '../lib/apiClient';
import { matchesVietnameseSearch } from '../lib/vietnamese';
import type { CreateSystemUserDto } from '../constants/systemUsers';
import { suggestNextSystemCode } from '../lib/admin/suggestedSystemCode';

const USERS_ENDPOINT = '/api/admin/users';

export type AdminUserSource = 'employee' | 'manual';

export interface AdminUserRow {
  id: string;
  toggleId: string;
  accountUserId?: string;
  source: AdminUserSource;
  hasAccount: boolean;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  departmentId?: number | null;
  position: string;
  role: string;
  roleCode: string;
  statusLabel: string;
  isActive: boolean;
  canToggle: boolean;
  canProvision: boolean;
  createdAt: string;
}

export interface ChangeAdminUserRoleDto {
  toggleId: string;
  source: AdminUserSource;
  role: string;
}

export interface UpdateAdminUserProfileDto {
  toggleId: string;
  source: AdminUserSource;
  name: string;
  email: string;
}

export interface UpdateAdminUserDepartmentDto {
  toggleId: string;
  source: AdminUserSource;
  departmentId: number | null;
}

export interface ProvisionAccountDto {
  employeeId: string;
  role: string;
  password: string;
}

export interface CreateManualAccountDto extends CreateSystemUserDto {
  password: string;
}

export interface ResetPasswordDto {
  accountUserId: string;
  password: string;
}

export interface AdminUserListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  pendingOnly?: boolean;
  accountStatus?: '' | 'pending' | 'active' | 'locked';
  source?: '' | 'employee' | 'manual';
  department?: string;
}

export interface AdminUserListSummary {
  total: number;
  pending: number;
  active: number;
  inactive: number;
}

export interface AdminUserPagedResult {
  items: AdminUserRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: AdminUserListSummary;
}

interface AdminUserPagedApiDto {
  items: AdminUserRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: AdminUserListSummary;
}

function matchesSearch(row: AdminUserRow, search: string): boolean {
  return matchesVietnameseSearch(
    search,
    row.fullName,
    row.email,
    row.employeeCode,
    row.phone,
    row.department,
    row.position,
    row.role,
    row.statusLabel,
  );
}

function matchesAccountStatus(row: AdminUserRow, status: NonNullable<AdminUserListParams['accountStatus']>): boolean {
  if (status === 'pending') return !row.hasAccount;
  if (status === 'active') return row.hasAccount && row.isActive;
  return row.hasAccount && !row.isActive;
}

export function rowMatchesListFilters(row: AdminUserRow, params: AdminUserListParams): boolean {
  if (params.pendingOnly && !(row.source === 'employee' && !row.hasAccount)) return false;
  if (params.search?.trim() && !matchesSearch(row, params.search)) return false;
  if (params.accountStatus && !matchesAccountStatus(row, params.accountStatus)) return false;
  if (params.source && row.source !== params.source) return false;
  if (params.department?.trim() && !matchesVietnameseSearch(params.department, row.department)) {
    return false;
  }
  return true;
}

export const adminUsersService = {
  async list(params: AdminUserListParams = {}): Promise<AdminUserPagedResult> {
    return apiClient.get<AdminUserPagedApiDto>(USERS_ENDPOINT, {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search?.trim() || undefined,
      pendingOnly: params.pendingOnly ?? false,
      accountStatus: params.accountStatus || undefined,
      source: params.source || undefined,
      department: params.department?.trim() || undefined,
    });
  },

  async getById(id: string, source: AdminUserSource): Promise<AdminUserRow> {
    return apiClient.get<AdminUserRow>(`${USERS_ENDPOINT}/${id}`, { source });
  },

  async create(dto: CreateManualAccountDto): Promise<AdminUserRow> {
    return apiClient.post<AdminUserRow>(`${USERS_ENDPOINT}/system`, dto);
  },

  async suggestSystemCode(): Promise<string> {
    const result = await adminUsersService.list({ page: 1, pageSize: 100, source: 'manual' });
    return suggestNextSystemCode(result.items.map(row => row.employeeCode));
  },

  async provisionAccount(dto: ProvisionAccountDto): Promise<AdminUserRow> {
    return apiClient.post<AdminUserRow>(`${USERS_ENDPOINT}/provision`, dto);
  },

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    await apiClient.put<void>(`${USERS_ENDPOINT}/${dto.accountUserId}/password`, {
      password: dto.password,
    });
  },

  async toggleStatus(toggleId: string, enabled: boolean, source: AdminUserSource): Promise<void> {
    await apiClient.patch<void>(`${USERS_ENDPOINT}/${toggleId}/status?source=${source}`, { enabled });
  },

  async changeRole(dto: ChangeAdminUserRoleDto): Promise<AdminUserRow> {
    return apiClient.patch<AdminUserRow>(
      `${USERS_ENDPOINT}/${dto.toggleId}/role?source=${dto.source}`,
      { role: dto.role },
    );
  },

  async updateProfile(dto: UpdateAdminUserProfileDto): Promise<AdminUserRow> {
    return apiClient.patch<AdminUserRow>(
      `${USERS_ENDPOINT}/${dto.toggleId}/profile?source=${dto.source}`,
      { name: dto.name, email: dto.email },
    );
  },

  async setDepartment(dto: UpdateAdminUserDepartmentDto): Promise<AdminUserRow> {
    return apiClient.put<AdminUserRow>(
      `${USERS_ENDPOINT}/${dto.toggleId}/department?source=${dto.source}`,
      { departmentId: dto.departmentId },
    );
  },
};
