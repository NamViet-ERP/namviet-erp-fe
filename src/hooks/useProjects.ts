import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  CreateProjectConstructionTaskRequest,
  CreateWarehouseProjectRequest,
  UpdateProjectConstructionTaskRequest,
  UpdateProjectWarehouseConfigRequest,
  UpdateWarehouseProjectRequest,
  WarehouseProjectInventoryApiDto,
} from '../types/wms';
import { projectsService, type ProjectListParams } from '../services/projectsService';
import { queryKeys } from '../services/queryKeys';

export function useProjects(
  params: ProjectListParams = {},
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: [...queryKeys.projects.all, params] as const,
    queryFn: () => projectsService.list(params),
    enabled: options?.enabled,
    staleTime: options?.staleTime,
  });
}

export function useProject(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.projects.detail(code ?? ''),
    queryFn: () => projectsService.getByCode(code as string),
    enabled: Boolean(code),
  });
}

export function useProjectInventory(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.projects.inventory(code ?? ''),
    queryFn: () => projectsService.getInventory(code as string),
    enabled: Boolean(code),
  });
}

export function useProjectLedger(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.projects.ledger(code ?? ''),
    queryFn: () => projectsService.getLedger(code as string),
    enabled: Boolean(code),
  });
}

export function useProjectCostBreakdown(code: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.projects.costBreakdown(code ?? ''),
    queryFn: () => projectsService.getCostBreakdown(code as string),
    enabled: Boolean(code) && enabled,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateWarehouseProjectRequest) => projectsService.create(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: UpdateWarehouseProjectRequest }) =>
      projectsService.update(code, body),
    onSuccess: (_data, { code }) => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.projects.detail(code) });
    },
  });
}

export function useUpdateProjectWarehouseConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      body,
    }: {
      code: string;
      body: UpdateProjectWarehouseConfigRequest;
    }) => projectsService.updateWarehouseConfig(code, body),
    onSuccess: (_data, { code }) => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.projects.detail(code) });
    },
  });
}

export function useCloseProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => projectsService.closeProject(code),
    onSuccess: (_data, code) => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.projects.detail(code) });
      qc.invalidateQueries({ queryKey: queryKeys.projects.inventory(code) });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

function matchesProjectCode(value: unknown, code: string): boolean {
  return typeof value === 'string' && value.toLowerCase() === code.toLowerCase();
}

function isDeletedProjectQuery(queryKey: readonly unknown[], code: string): boolean {
  if (queryKey[0] !== 'projects') return false;
  if (queryKey[1] === 'construction-tasks' || queryKey[1] === 'purchasing-progress') {
    return matchesProjectCode(queryKey[2], code);
  }
  if (queryKey[1] === 'personnel') return false;
  return matchesProjectCode(queryKey[1], code);
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => projectsService.deleteProject(code),
    onSuccess: async (_data, code) => {
      await qc.cancelQueries({
        predicate: q => isDeletedProjectQuery(q.queryKey, code),
      });
      await qc.invalidateQueries({
        predicate: q => isDeletedProjectQuery(q.queryKey, code),
        refetchType: 'none',
      });
      qc.removeQueries({
        predicate: q => isDeletedProjectQuery(q.queryKey, code),
        type: 'inactive',
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.projects.all,
        predicate: q => !isDeletedProjectQuery(q.queryKey, code),
      });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useUpdateProjectInventoryMinStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      projectCode,
      materialCode,
      minStockQty,
    }: {
      projectCode: string;
      materialCode: string;
      minStockQty: number;
    }) => projectsService.updateInventoryMinStock(projectCode, materialCode, minStockQty),
    onMutate: async ({ projectCode, materialCode, minStockQty }) => {
      const key = queryKeys.projects.inventory(projectCode);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<WarehouseProjectInventoryApiDto[]>(key);
      if (previous) {
        qc.setQueryData<WarehouseProjectInventoryApiDto[]>(
          key,
          previous.map(row =>
            row.materialCode === materialCode ? { ...row, minStockQty } : row,
          ),
        );
      }
      return { previous };
    },
    onError: (_err, { projectCode }, context) => {
      if (context?.previous !== undefined) {
        qc.setQueryData(queryKeys.projects.inventory(projectCode), context.previous);
      }
    },
    onSettled: (_data, _err, { projectCode }) => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.inventory(projectCode) });
      qc.invalidateQueries({ queryKey: queryKeys.lowStockAlerts.all });
    },
  });
}

export function useProjectPurchasingProgress(projectCode?: string) {
  return useQuery({
    queryKey: queryKeys.projects.purchasingProgress(projectCode),
    queryFn: () => projectsService.listPurchasingProgress(projectCode),
  });
}

export function useProjectConstructionTasks(projectCode?: string) {
  return useQuery({
    queryKey: queryKeys.projects.constructionTasks(projectCode),
    queryFn: () => projectsService.listConstructionTasks(projectCode),
  });
}

export function useCreateProjectConstructionTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      projectCode,
      body,
    }: {
      projectCode: string;
      body: CreateProjectConstructionTaskRequest;
    }) => projectsService.createConstructionTask(projectCode, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useUpdateProjectConstructionTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      projectCode,
      id,
      body,
    }: {
      projectCode: string;
      id: string;
      body: UpdateProjectConstructionTaskRequest;
    }) => projectsService.updateConstructionTask(projectCode, id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useDeleteProjectConstructionTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectCode, id }: { projectCode: string; id: string }) =>
      projectsService.deleteConstructionTask(projectCode, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}
