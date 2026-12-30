import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  purchaseOrdersService,
  type PurchaseOrderListParams,
} from '../services/purchaseOrdersService';
import { queryKeys } from '../services/queryKeys';
import type {
  AcceptServicesRequest,
  CreatePurchaseOrderRequest,
  CreatePurchaseOrderRevisionRequest,
  PurchaseOrderRevisionApiDto,
  UpdatePurchaseOrderRequest,
  UpdatePurchaseOrderRevisionRequest,
} from '../types/api/purchasingApi';

export function usePurchaseOrders(
  params: PurchaseOrderListParams = {},
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: [...queryKeys.purchaseOrders.all, params] as const,
    queryFn: () => purchaseOrdersService.list(params),
    enabled: options?.enabled,
    staleTime: options?.staleTime,
  });
}

export function usePurchaseOrder(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchaseOrders.detail(code ?? ''),
    queryFn: () => purchaseOrdersService.getByCode(code as string),
    enabled: Boolean(code),
  });
}

function invalidatePurchaseOrders(qc: QueryClient, code?: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
  qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
  qc.invalidateQueries({ queryKey: queryKeys.projects.all });
  qc.invalidateQueries({ queryKey: queryKeys.supplierSpend.all });
  qc.invalidateQueries({ queryKey: queryKeys.supplierPriceHistory.all });
  qc.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
  if (code) qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(code) });
}

function syncPoRevisionInCache(
  qc: QueryClient,
  code: string,
  updated: PurchaseOrderRevisionApiDto,
) {
  qc.setQueryData<PurchaseOrderRevisionApiDto[]>(
    queryKeys.purchaseOrders.revisions(code),
    old => (old ? old.map(rev => (rev.id === updated.id ? updated : rev)) : old),
  );
}

export function useCreatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchaseOrderRequest) => purchaseOrdersService.create(body),
    onSuccess: created => {
      qc.setQueryData(queryKeys.purchaseOrders.detail(created.code), created);
      invalidatePurchaseOrders(qc, created.code);
    },
  });
}

export function useUpdatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: UpdatePurchaseOrderRequest }) =>
      purchaseOrdersService.update(code, body),
    onSuccess: (updated, vars) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(vars.code), updated);
      invalidatePurchaseOrders(qc, vars.code);
    },
  });
}

export function useSubmitPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.submit(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(code), updated);
      invalidatePurchaseOrders(qc, code);
    },
  });
}

export function useApprovePurchaseOrderL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approveL1(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(code), updated);
      invalidatePurchaseOrders(qc, code);
    },
  });
}

export function useApprovePurchaseOrderL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approveL2(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(code), updated);
      invalidatePurchaseOrders(qc, code);
    },
  });
}

export function useRejectPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchaseOrdersService.reject(code, reason),
    onSuccess: (updated, vars) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(vars.code), updated);
      invalidatePurchaseOrders(qc, vars.code);
    },
  });
}

export function useUnapprovePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.unapprove(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(code), updated);
      invalidatePurchaseOrders(qc, code);
    },
  });
}

export function usePlacePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.place(code),
    onSuccess: (updated, code) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(code), updated);
      invalidatePurchaseOrders(qc, code);
    },
  });
}

export function useCancelPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchaseOrdersService.cancel(code, reason),
    onSuccess: (updated, vars) => {
      if (updated) qc.setQueryData(queryKeys.purchaseOrders.detail(vars.code), updated);
      invalidatePurchaseOrders(qc, vars.code);
    },
  });
}

export function useAcceptPoServices() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: AcceptServicesRequest }) =>
      purchaseOrdersService.acceptServices(code, body),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function usePurchaseOrderAttachments(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchaseOrders.attachments(code ?? ''),
    queryFn: () => purchaseOrdersService.listAttachments(code as string),
    enabled: Boolean(code),
  });
}

function invalidatePoRevisions(qc: ReturnType<typeof useQueryClient>, code: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.revisions(code) });
  invalidatePurchaseOrders(qc, code);
}

export function usePurchaseOrderRevisions(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchaseOrders.revisions(code ?? ''),
    queryFn: () => purchaseOrdersService.listRevisions(code as string),
    enabled: Boolean(code),
  });
}

export function useCreatePoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body?: CreatePurchaseOrderRevisionRequest }) =>
      purchaseOrdersService.createRevision(code, body),
    onSuccess: (_rev, vars) => invalidatePoRevisions(qc, vars.code),
  });
}

export function useUpdatePoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      revisionId,
      body,
    }: {
      code: string;
      revisionId: number;
      body: UpdatePurchaseOrderRevisionRequest;
    }) => purchaseOrdersService.updateRevision(code, revisionId, body),
    onSuccess: (updated, vars) => {
      if (updated) syncPoRevisionInCache(qc, vars.code, updated);
      invalidatePoRevisions(qc, vars.code);
    },
  });
}

export function useSubmitPoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.submitRevision(code, revisionId),
    onSuccess: (updated, vars) => {
      if (updated) syncPoRevisionInCache(qc, vars.code, updated);
      invalidatePoRevisions(qc, vars.code);
    },
  });
}

export function useApprovePoRevisionL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.approveRevisionL1(code, revisionId),
    onSuccess: (updated, vars) => {
      if (updated) syncPoRevisionInCache(qc, vars.code, updated);
      invalidatePoRevisions(qc, vars.code);
    },
  });
}

export function useApprovePoRevisionL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.approveRevisionL2(code, revisionId),
    onSuccess: (updated, vars) => {
      if (updated) syncPoRevisionInCache(qc, vars.code, updated);
      invalidatePoRevisions(qc, vars.code);
    },
  });
}

export function useRejectPoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId, reason }: { code: string; revisionId: number; reason?: string }) =>
      purchaseOrdersService.rejectRevision(code, revisionId, reason),
    onSuccess: (updated, vars) => {
      if (updated) syncPoRevisionInCache(qc, vars.code, updated);
      invalidatePoRevisions(qc, vars.code);
    },
  });
}

export function useDeletePoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.deleteRevision(code, revisionId),
    onSuccess: (_data, vars) => invalidatePoRevisions(qc, vars.code),
  });
}
