import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import {
  adminUsersService,
  rowMatchesListFilters,
  type AdminUserListParams,
  type AdminUserPagedResult,
  type AdminUserRow,
  type AdminUserSource,
  type ChangeAdminUserRoleDto,
  type CreateManualAccountDto,
  type ProvisionAccountDto,
  type ResetPasswordDto,
  type UpdateAdminUserDepartmentDto,
  type UpdateAdminUserProfileDto,
} from '../services/adminUsersService';
import { queryKeys } from '../services/queryKeys';

const adminUsersQueryKey = queryKeys.adminUsers.all;

type QuerySnapshots = Array<[readonly unknown[], unknown]>;

function restoreSnapshots(qc: QueryClient, snapshots?: QuerySnapshots) {
  snapshots?.forEach(([queryKey, data]) => {
    qc.setQueryData(queryKey, data);
  });
}

function patchPagedRow(
  qc: QueryClient,
  toggleId: string,
  source: AdminUserSource,
  updater: (row: AdminUserRow) => AdminUserRow,
) {
  qc.setQueriesData<AdminUserPagedResult>({ queryKey: adminUsersQueryKey }, old => {
    if (!old?.items) return old;
    return {
      ...old,
      items: old.items.map(row =>
        row.toggleId === toggleId && row.source === source ? updater(row) : row,
      ),
    };
  });
  qc.setQueryData(
    queryKeys.adminUsers.detail(toggleId, source),
    (old: AdminUserRow | undefined) => (old ? updater(old) : old),
  );
}

export function adminUsersListQueryKey(params: AdminUserListParams) {
  return [...adminUsersQueryKey, params] as const;
}

function patchPagedToggle(
  old: AdminUserPagedResult | undefined,
  toggleId: string,
  enabled: boolean,
  source: AdminUserSource,
  listParams?: AdminUserListParams,
): AdminUserPagedResult | undefined {
  if (!old?.items) return old;

  const target = old.items.find(row => row.toggleId === toggleId && row.source === source);
  if (!target) return old;

  const updatedRow: AdminUserRow = {
    ...target,
    isActive: enabled,
    statusLabel: target.hasAccount ? (enabled ? 'Hoạt động' : 'Khóa') : target.statusLabel,
  };

  const stillMatches = !listParams || rowMatchesListFilters(updatedRow, listParams);
  const items = stillMatches
    ? old.items.map(row => (row.toggleId === toggleId && row.source === source ? updatedRow : row))
    : old.items.filter(row => !(row.toggleId === toggleId && row.source === source));

  const totalCount = stillMatches ? old.totalCount : Math.max(0, old.totalCount - 1);
  const totalPages = Math.max(1, Math.ceil(totalCount / old.pageSize));
  const page = Math.min(old.page, totalPages);

  return {
    ...old,
    items,
    totalCount,
    totalPages,
    page,
    summary: old.summary
      ? {
          ...old.summary,
          active: old.summary.active + (enabled ? 1 : -1),
          inactive: old.summary.inactive + (enabled ? -1 : 1),
        }
      : old.summary,
  };
}

export function useAdminUsers(params: AdminUserListParams) {
  return useQuery({
    queryKey: adminUsersListQueryKey(params),
    queryFn: () => adminUsersService.list(params),
    placeholderData: prev => prev,
  });
}

export function useAdminUser(id: string | undefined, source: AdminUserSource) {
  return useQuery({
    queryKey: queryKeys.adminUsers.detail(id ?? '', source),
    queryFn: () => adminUsersService.getById(id as string, source),
    enabled: Boolean(id),
  });
}

export function useSuggestedSystemCode(enabled: boolean) {
  return useQuery({
    queryKey: [...adminUsersQueryKey, 'suggested-system-code'] as const,
    queryFn: () => adminUsersService.suggestSystemCode(),
    enabled,
  });
}

export function useCreateAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateManualAccountDto) => adminUsersService.create(dto),
    onMutate: async (dto: CreateManualAccountDto) => {
      await qc.cancelQueries({ queryKey: adminUsersQueryKey });
      const snapshots = qc.getQueriesData({ queryKey: adminUsersQueryKey });
      const tempId = `temp-${Date.now()}`;
      const optimisticRow: AdminUserRow = {
        id: tempId,
        toggleId: tempId,
        source: 'manual',
        hasAccount: true,
        employeeCode: dto.employeeCode ?? '',
        fullName: dto.name,
        email: dto.email,
        phone: dto.phone ?? '',
        department: dto.department ?? '',
        departmentId: dto.departmentId ?? null,
        position: dto.position ?? '',
        role: dto.role,
        roleCode: dto.role,
        statusLabel: 'Hoạt động',
        isActive: true,
        canToggle: true,
        canProvision: false,
        createdAt: new Date().toISOString(),
      };
      qc.setQueriesData<AdminUserPagedResult>({ queryKey: adminUsersQueryKey }, old => {
        if (!old?.items) return old;
        const totalCount = old.totalCount + 1;
        return {
          ...old,
          items: [optimisticRow, ...old.items],
          totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / old.pageSize)),
          summary: old.summary
            ? {
                ...old.summary,
                total: old.summary.total + 1,
                active: old.summary.active + 1,
              }
            : old.summary,
        };
      });
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminUsersQueryKey });
    },
  });
}

export function useProvisionAdminAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: ProvisionAccountDto) => adminUsersService.provisionAccount(dto),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: adminUsersQueryKey });
      qc.invalidateQueries({ queryKey: queryKeys.employees.all });
      qc.invalidateQueries({
        queryKey: queryKeys.adminUsers.detail(variables.employeeId, 'employee'),
      });
    },
  });
}

export function useResetAdminPassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: ResetPasswordDto) => adminUsersService.resetPassword(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminUsersQueryKey });
    },
  });
}

export function useChangeAdminUserRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: ChangeAdminUserRoleDto) => adminUsersService.changeRole(dto),
    onMutate: async (dto: ChangeAdminUserRoleDto) => {
      await qc.cancelQueries({ queryKey: adminUsersQueryKey });
      const snapshots = qc.getQueriesData({ queryKey: adminUsersQueryKey });
      patchPagedRow(qc, dto.toggleId, dto.source, row => ({
        ...row,
        role: dto.role,
        roleCode: dto.role,
      }));
      return { snapshots };
    },
    onSuccess: (user, variables) => {
      patchPagedRow(qc, variables.toggleId, variables.source, () => user);
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminUsersQueryKey });
    },
  });
}

export function useUpdateAdminUserProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateAdminUserProfileDto) => adminUsersService.updateProfile(dto),
    onMutate: async (dto: UpdateAdminUserProfileDto) => {
      await qc.cancelQueries({ queryKey: adminUsersQueryKey });
      const snapshots = qc.getQueriesData({ queryKey: adminUsersQueryKey });
      patchPagedRow(qc, dto.toggleId, dto.source, row => ({
        ...row,
        fullName: dto.name,
        email: dto.email,
      }));
      return { snapshots };
    },
    onSuccess: (user, variables) => {
      patchPagedRow(qc, variables.toggleId, variables.source, () => user);
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminUsersQueryKey });
    },
  });
}

export function useSetAdminUserDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateAdminUserDepartmentDto) => adminUsersService.setDepartment(dto),
    onMutate: async (dto: UpdateAdminUserDepartmentDto) => {
      await qc.cancelQueries({ queryKey: adminUsersQueryKey });
      const snapshots = qc.getQueriesData({ queryKey: adminUsersQueryKey });
      patchPagedRow(qc, dto.toggleId, dto.source, row => ({
        ...row,
        departmentId: dto.departmentId,
      }));
      return { snapshots };
    },
    onSuccess: (user, variables) => {
      patchPagedRow(qc, variables.toggleId, variables.source, () => user);
      qc.invalidateQueries({ queryKey: queryKeys.hrDepartments.all });
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminUsersQueryKey });
    },
  });
}

export function useToggleAdminUserStatus(listParams?: AdminUserListParams) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      toggleId,
      enabled,
      source,
    }: {
      toggleId: string;
      enabled: boolean;
      source: AdminUserSource;
    }) => adminUsersService.toggleStatus(toggleId, enabled, source),
    onMutate: async ({ toggleId, enabled, source }) => {
      await qc.cancelQueries({ queryKey: adminUsersQueryKey });
      const snapshots = qc.getQueriesData({ queryKey: adminUsersQueryKey });

      if (listParams) {
        qc.setQueryData<AdminUserPagedResult>(adminUsersListQueryKey(listParams), old =>
          patchPagedToggle(old, toggleId, enabled, source, listParams),
        );
      } else {
        qc.setQueriesData<AdminUserPagedResult>({ queryKey: adminUsersQueryKey }, old =>
          patchPagedToggle(old, toggleId, enabled, source),
        );
      }

      qc.setQueryData(
        queryKeys.adminUsers.detail(toggleId, source),
        (old: AdminUserRow | undefined) => {
          if (!old) return old;
          return {
            ...old,
            isActive: enabled,
            statusLabel: old.hasAccount ? (enabled ? 'Hoạt động' : 'Khóa') : old.statusLabel,
          };
        },
      );

      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminUsersQueryKey });
    },
  });
}
