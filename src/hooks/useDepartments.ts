import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  departmentsService,
  type DepartmentApiDto,
  type DepartmentUserDto,
  type UpsertDepartmentRequest,
} from '../services/departmentsService';
import { queryKeys } from '../services/queryKeys';

const keys = {
  all: queryKeys.hrDepartments.all,
  listPrefix: [...queryKeys.hrDepartments.all, 'list'] as const,
  list: (activeOnly: boolean) => [...keys.all, 'list', activeOnly] as const,
  detail: (id: number) => [...keys.all, 'detail', id] as const,
  members: (id: number) => [...keys.all, 'members', id] as const,
  users: (id: number) => [...keys.all, 'users', id] as const,
};

type QuerySnapshots = Array<[readonly unknown[], unknown]>;

function restoreSnapshots(qc: QueryClient, snapshots?: QuerySnapshots) {
  snapshots?.forEach(([queryKey, data]) => {
    qc.setQueryData(queryKey, data);
  });
}

export function useDepartments(activeOnly = false, enabled = true) {
  return useQuery({
    queryKey: keys.list(activeOnly),
    queryFn: () => departmentsService.list(activeOnly),
    enabled,
  });
}

export function useDepartmentMembers(departmentId: number | null) {
  return useQuery({
    queryKey: keys.members(departmentId ?? 0),
    queryFn: () => departmentsService.listMembers(departmentId!),
    enabled: departmentId != null && departmentId > 0,
  });
}

export function useDepartmentUsers(departmentId: number | null) {
  return useQuery({
    queryKey: keys.users(departmentId ?? 0),
    queryFn: () => departmentsService.listUsers(departmentId!),
    enabled: departmentId != null && departmentId > 0,
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpsertDepartmentRequest) => departmentsService.create(body),
    onMutate: async (body: UpsertDepartmentRequest) => {
      await qc.cancelQueries({ queryKey: keys.all });
      const snapshots = qc.getQueriesData({ queryKey: keys.all });
      const optimistic: DepartmentApiDto = {
        id: -Date.now(),
        code: body.code,
        name: body.name,
        block: body.block ?? null,
        parentId: body.parentId ?? null,
        isActive: true,
        employeeCount: 0,
        userCount: 0,
        children: [],
      };
      qc.setQueriesData<DepartmentApiDto[]>({ queryKey: keys.listPrefix }, old =>
        old ? [...old, optimistic] : [optimistic],
      );
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useUpdateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpsertDepartmentRequest }) =>
      departmentsService.update(id, body),
    onMutate: async ({ id, body }) => {
      await qc.cancelQueries({ queryKey: keys.all });
      const snapshots = qc.getQueriesData({ queryKey: keys.all });
      qc.setQueriesData<DepartmentApiDto[]>({ queryKey: keys.listPrefix }, old =>
        old?.map(d =>
          d.id === id
            ? {
                ...d,
                code: body.code,
                name: body.name,
                block: body.block ?? null,
                parentId: body.parentId ?? null,
              }
            : d,
        ),
      );
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useDeleteDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => departmentsService.remove(id),
    onMutate: async (id: number) => {
      await qc.cancelQueries({ queryKey: keys.all });
      const snapshots = qc.getQueriesData({ queryKey: keys.all });
      qc.setQueriesData<DepartmentApiDto[]>({ queryKey: keys.listPrefix }, old =>
        old?.filter(d => d.id !== id),
      );
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useAssignDepartmentEmployees() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, employeeIds }: { id: number; employeeIds: number[] }) =>
      departmentsService.assignEmployees(id, employeeIds),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: keys.all });
      void qc.invalidateQueries({ queryKey: keys.members(vars.id) });
      void qc.invalidateQueries({ queryKey: queryKeys.employees.all });
    },
  });
}

export function useAssignDepartmentUsers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      userIds,
    }: {
      id: number;
      userIds: string[];
      optimisticUsers?: DepartmentUserDto[];
    }) => departmentsService.assignUsers(id, userIds),
    onMutate: async ({ id, userIds, optimisticUsers }) => {
      await qc.cancelQueries({ queryKey: keys.all });
      const snapshots = qc.getQueriesData({ queryKey: keys.all });
      qc.setQueriesData<DepartmentApiDto[]>({ queryKey: keys.listPrefix }, old =>
        old?.map(d =>
          d.id === id ? { ...d, userCount: (d.userCount ?? 0) + userIds.length } : d,
        ),
      );
      if (optimisticUsers && optimisticUsers.length > 0) {
        qc.setQueryData<DepartmentUserDto[]>(keys.users(id), old => {
          const current = old ?? [];
          const existingIds = new Set(current.map(u => u.id.toLowerCase()));
          const additions = optimisticUsers.filter(u => !existingIds.has(u.id.toLowerCase()));
          return [...current, ...additions];
        });
      }
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: (_data, _err, vars) => {
      void qc.invalidateQueries({ queryKey: keys.all });
      void qc.invalidateQueries({ queryKey: keys.users(vars.id) });
      void qc.invalidateQueries({ queryKey: queryKeys.adminUsers.all });
    },
  });
}

export function useRemoveDepartmentUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, userId }: { id: number; userId: string }) =>
      departmentsService.removeUser(id, userId),
    onMutate: async ({ id, userId }) => {
      await qc.cancelQueries({ queryKey: keys.all });
      const snapshots = qc.getQueriesData({ queryKey: keys.all });
      qc.setQueryData<DepartmentUserDto[]>(keys.users(id), old =>
        old?.filter(u => u.id !== userId),
      );
      qc.setQueriesData<DepartmentApiDto[]>({ queryKey: keys.listPrefix }, old =>
        old?.map(d =>
          d.id === id ? { ...d, userCount: Math.max(0, (d.userCount ?? 0) - 1) } : d,
        ),
      );
      return { snapshots };
    },
    onError: (_err, _vars, context) => {
      restoreSnapshots(qc, context?.snapshots);
    },
    onSettled: (_data, _err, vars) => {
      void qc.invalidateQueries({ queryKey: keys.all });
      void qc.invalidateQueries({ queryKey: keys.users(vars.id) });
      void qc.invalidateQueries({ queryKey: queryKeys.adminUsers.all });
    },
  });
}
