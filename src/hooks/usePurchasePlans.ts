import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  purchasePlansService,
  type PurchasePlanListParams,
} from '../services/purchasePlansService';
import { queryKeys } from '../services/queryKeys';
import type {
  CreatePurchasePlanRequest,
  CreatePurchasePlanRevisionRequest,
  PurchasePlanImportConfirmRequest,
  PurchasePlanRevisionApiDto,
  SupplierMaterialRiskLookupRequest,
  UpdatePurchasePlanRequest,
  UpdatePurchasePlanRevisionRequest,
} from '../types/api/purchasingApi';

function matchesPlanCode(value: unknown, code: string): boolean {
  return typeof value === 'string' && value.toLowerCase() === code.toLowerCase();
}

function isDeletedPurchasePlanQuery(queryKey: readonly unknown[], code: string): boolean {
  if (queryKey[0] !== 'purchasePlans') return false;
  if (queryKey[1] === 'variance') {
    return matchesPlanCode(queryKey[2], code);
  }
  return matchesPlanCode(queryKey[1], code);
}

function syncPlanRevisionInCache(
  qc: QueryClient,
  code: string,
  updated: PurchasePlanRevisionApiDto,
) {
  qc.setQueryData<PurchasePlanRevisionApiDto[]>(
    queryKeys.purchasePlans.revisions(code),
    old => (old ? old.map(rev => (rev.id === updated.id ? updated : rev)) : old),
  );
}

export function usePurchasePlans(
  params: PurchasePlanListParams = {},
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: [...queryKeys.purchasePlans.all, params] as const,
    queryFn: () => purchasePlansService.list(params),
    enabled: options?.enabled,
    staleTime: options?.staleTime,
  });
}

export function usePurchasePlan(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchasePlans.detail(code ?? ''),
    queryFn: () => purchasePlansService.getByCode(code as string),
    enabled: Boolean(code),
  });
}

export function useCreatePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchasePlanRequest) => purchasePlansService.create(body),
    onSuccess: created => {
      qc.setQueryData(queryKeys.purchasePlans.detail(created.code), created);
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

export function useUpdatePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: UpdatePurchasePlanRequest }) =>
      purchasePlansService.update(code, body),
    onSuccess: (updated, vars) => {
      if (updated) qc.setQueryData(queryKeys.purchasePlans.detail(vars.code), updated);
      invalidatePlan(qc, vars.code);
    },
  });
}

export function useDeletePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.delete(code),
    onSuccess: async (_data, code) => {
      await qc.cancelQueries({
        predicate: q => isDeletedPurchasePlanQuery(q.queryKey, code),
      });
      await qc.invalidateQueries({
        predicate: q => isDeletedPurchasePlanQuery(q.queryKey, code),
        refetchType: 'none',
      });
      qc.removeQueries({
        predicate: q => isDeletedPurchasePlanQuery(q.queryKey, code),
        type: 'inactive',
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.purchasePlans.all,
        predicate: q =>
          !isDeletedPurchasePlanQuery(q.queryKey, code) &&
          q.queryKey[1] !== 'supplier-material-risks',
      });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseEstimates.all });
    },
  });
}

export function usePurchasePlanImportTemplate() {
  return useMutation({
    mutationFn: () => purchasePlansService.downloadImportTemplate(),
  });
}

export function usePurchasePlanImportPreview() {
  return useMutation({
    mutationFn: ({ projectCode, file }: { projectCode: string; file: File }) =>
      purchasePlansService.importPreview(projectCode, file),
  });
}

export function usePurchasePlanImportConfirm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PurchasePlanImportConfirmRequest) => purchasePlansService.importConfirm(body),
    onSuccess: created => {
      qc.setQueryData(queryKeys.purchasePlans.detail(created.code), created);
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

function invalidatePlan(qc: QueryClient, code: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.detail(code) });
  qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
  qc.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
}

export function useSubmitPurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.submit(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchasePlans.detail(code), updated);
      invalidatePlan(qc, code);
    },
  });
}

export function useApprovePurchasePlanL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.approveL1(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchasePlans.detail(code), updated);
      invalidatePlan(qc, code);
    },
  });
}

export function useApprovePurchasePlanL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.approveL2(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchasePlans.detail(code), updated);
      invalidatePlan(qc, code);
    },
  });
}

export function useUnapprovePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.unapprove(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchasePlans.detail(code), updated);
      invalidatePlan(qc, code);
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useRejectPurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchasePlansService.reject(code, { reason }),
    onSuccess: (updated, vars) => {
      if (updated) qc.setQueryData(queryKeys.purchasePlans.detail(vars.code), updated);
      invalidatePlan(qc, vars.code);
    },
  });
}

export function useRemakePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.remake(code),
    onSuccess: (created, sourceCode) => {
      invalidatePlan(qc, sourceCode);
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.detail(created.code) });
    },
  });
}

export function useRevisePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.revise(code),
    onSuccess: (created, sourceCode) => {
      invalidatePlan(qc, sourceCode);
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.detail(created.code) });
    },
  });
}

function invalidatePlanRevisions(qc: QueryClient, code: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.revisions(code) });
  invalidatePlan(qc, code);
}

export function usePurchasePlanRevisions(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchasePlans.revisions(code ?? ''),
    queryFn: () => purchasePlansService.listRevisions(code as string),
    enabled: Boolean(code),
  });
}

export function useCreatePurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body?: CreatePurchasePlanRevisionRequest }) =>
      purchasePlansService.createRevision(code, body),
    onSuccess: (created, vars) => {
      qc.setQueryData<PurchasePlanRevisionApiDto[]>(
        queryKeys.purchasePlans.revisions(vars.code),
        old => {
          const list = old ?? [];
          return list.some(r => r.id === created.id)
            ? list.map(r => (r.id === created.id ? created : r))
            : [...list, created];
        },
      );
      invalidatePlanRevisions(qc, vars.code);
    },
  });
}

export function useUpdatePurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      revisionId,
      body,
    }: {
      code: string;
      revisionId: number;
      body: UpdatePurchasePlanRevisionRequest;
    }) => purchasePlansService.updateRevision(code, revisionId, body),
    onSuccess: (updated, vars) => {
      if (updated) syncPlanRevisionInCache(qc, vars.code, updated);
      invalidatePlanRevisions(qc, vars.code);
    },
  });
}

export function useSubmitPurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.submitRevision(code, revisionId),
    onSuccess: (updated, vars) => {
      if (updated) syncPlanRevisionInCache(qc, vars.code, updated);
      invalidatePlanRevisions(qc, vars.code);
    },
  });
}

export function useApproveL1PurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.approveRevisionL1(code, revisionId),
    onSuccess: (updated, vars) => {
      if (updated) syncPlanRevisionInCache(qc, vars.code, updated);
      invalidatePlanRevisions(qc, vars.code);
    },
  });
}

export function useApproveL2PurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.approveRevisionL2(code, revisionId),
    onSuccess: (updated, vars) => {
      if (updated) syncPlanRevisionInCache(qc, vars.code, updated);
      invalidatePlanRevisions(qc, vars.code);
    },
  });
}

export function useRejectPurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId, reason }: { code: string; revisionId: number; reason?: string | null }) =>
      purchasePlansService.rejectRevision(code, revisionId, reason),
    onSuccess: (updated, vars) => {
      if (updated) syncPlanRevisionInCache(qc, vars.code, updated);
      invalidatePlanRevisions(qc, vars.code);
    },
  });
}

export function useDeletePurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.deleteRevision(code, revisionId),
    onSuccess: (_res, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function usePurchasePlanVariance(params: { planCode?: string; projectCode?: string } = {}) {
  return useQuery({
    queryKey: queryKeys.purchasePlans.variance(params.planCode, params.projectCode),
    queryFn: () => purchasePlansService.getVariance(params),
  });
}

export function useSupplierMaterialRisks(
  pairs: SupplierMaterialRiskLookupRequest['pairs'],
  enabled = true,
) {
  const body: SupplierMaterialRiskLookupRequest = { pairs };
  return useQuery({
    queryKey: [...queryKeys.purchasePlans.all, 'supplier-material-risks', pairs] as const,
    queryFn: () => purchasePlansService.lookupSupplierMaterialRisks(body),
    enabled: enabled && pairs.length > 0,
    staleTime: 30_000,
  });
}
