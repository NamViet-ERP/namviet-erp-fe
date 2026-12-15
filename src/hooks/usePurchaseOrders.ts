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
  PurchaseOrderDetailApiDto,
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

type PoCacheSnapshot = {
  detail?: PurchaseOrderDetailApiDto;
  revisions?: PurchaseOrderRevisionApiDto[];
};

function patchPoDetailCache(
  qc: QueryClient,
  code: string,
  updater: (old: PurchaseOrderDetailApiDto) => PurchaseOrderDetailApiDto,
) {
  qc.setQueryData<PurchaseOrderDetailApiDto>(queryKeys.purchaseOrders.detail(code), old =>
    old ? updater(old) : old,
  );
}

function patchPoRevisionsCache(
  qc: QueryClient,
  code: string,
  updater: (old: PurchaseOrderRevisionApiDto[]) => PurchaseOrderRevisionApiDto[],
) {
  qc.setQueryData<PurchaseOrderRevisionApiDto[]>(queryKeys.purchaseOrders.revisions(code), old =>
    old ? updater(old) : old,
  );
}

function rollbackPoCaches(qc: QueryClient, code: string, snapshot?: PoCacheSnapshot) {
  if (!snapshot) return;
  if ('detail' in snapshot) {
    qc.setQueryData(queryKeys.purchaseOrders.detail(code), snapshot.detail);
  }
  if ('revisions' in snapshot) {
    qc.setQueryData(queryKeys.purchaseOrders.revisions(code), snapshot.revisions);
  }
}

async function preparePoDetailOptimistic(
  qc: QueryClient,
  code: string,
  updater: (old: PurchaseOrderDetailApiDto) => PurchaseOrderDetailApiDto,
): Promise<PoCacheSnapshot> {
  const detailKey = queryKeys.purchaseOrders.detail(code);
  await qc.cancelQueries({ queryKey: detailKey });
  const snapshot: PoCacheSnapshot = {
    detail: qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey),
  };
  patchPoDetailCache(qc, code, updater);
  return snapshot;
}

async function preparePoRevisionOptimistic(
  qc: QueryClient,
  code: string,
  patchRevisions: (old: PurchaseOrderRevisionApiDto[]) => PurchaseOrderRevisionApiDto[],
  patchDetail?: (
    old: PurchaseOrderDetailApiDto,
    revisions: PurchaseOrderRevisionApiDto[] | undefined,
  ) => PurchaseOrderDetailApiDto,
): Promise<PoCacheSnapshot> {
  const detailKey = queryKeys.purchaseOrders.detail(code);
  const revisionsKey = queryKeys.purchaseOrders.revisions(code);
  await Promise.all([
    qc.cancelQueries({ queryKey: detailKey }),
    qc.cancelQueries({ queryKey: revisionsKey }),
  ]);
  const prevRevisions = qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revisionsKey);
  const snapshot: PoCacheSnapshot = {
    detail: qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey),
    revisions: prevRevisions,
  };
  patchPoRevisionsCache(qc, code, patchRevisions);
  if (patchDetail) {
    patchPoDetailCache(qc, code, old => patchDetail(old, prevRevisions));
  }
  return snapshot;
}

export function useCreatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchaseOrderRequest) => purchaseOrdersService.create(body),
    onSuccess: created => {
      invalidatePurchaseOrders(qc, created.code);
    },
  });
}

export function useUpdatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: UpdatePurchaseOrderRequest }) =>
      purchaseOrdersService.update(code, body),
    onMutate: ({ code, body }) =>
      preparePoDetailOptimistic(qc, code, old => ({
        ...old,
        note: body.note !== undefined ? body.note : old.note,
        orderDate: body.orderDate ?? old.orderDate,
        lines: body.lines
          ? old.lines.map(line => {
              const updated = body.lines?.find(b => b.planLineId === line.planLineId);
              if (!updated) return line;
              return {
                ...line,
                ordered: updated.qty,
                poPrice: updated.unitPrice,
                expectedDeliveryDate:
                  updated.expectedDeliveryDate !== undefined
                    ? updated.expectedDeliveryDate
                    : line.expectedDeliveryDate,
                note: updated.note !== undefined ? updated.note : line.note,
                warrantyMonths: updated.warrantyMonths ?? line.warrantyMonths,
                warrantyAnchorType:
                  updated.warrantyAnchorType ?? line.warrantyAnchorType,
              };
            })
          : old.lines,
      })),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePurchaseOrders(qc, vars.code),
  });
}

export function useSubmitPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.submit(code),
    onMutate: code =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, approvalStatus: 'pending_l1' })),
    onError: (_err, code, ctx) => rollbackPoCaches(qc, code, ctx),
    onSettled: (_data, _err, code) => invalidatePurchaseOrders(qc, code),
  });
}

export function useApprovePurchaseOrderL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approveL1(code),
    onMutate: code =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, approvalStatus: 'pending_l2' })),
    onError: (_err, code, ctx) => rollbackPoCaches(qc, code, ctx),
    onSettled: (_data, _err, code) => invalidatePurchaseOrders(qc, code),
  });
}

export function useApprovePurchaseOrderL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approveL2(code),
    onMutate: code =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, approvalStatus: 'approved' })),
    onError: (_err, code, ctx) => rollbackPoCaches(qc, code, ctx),
    onSettled: (_data, _err, code) => invalidatePurchaseOrders(qc, code),
  });
}

export function useRejectPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchaseOrdersService.reject(code, reason),
    onMutate: ({ code }) =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, approvalStatus: 'rejected' })),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePurchaseOrders(qc, vars.code),
  });
}

export function useApprovePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approve(code),
    onMutate: code =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, approvalStatus: 'approved' })),
    onError: (_err, code, ctx) => rollbackPoCaches(qc, code, ctx),
    onSettled: (_data, _err, code) => invalidatePurchaseOrders(qc, code),
  });
}

export function useUnapprovePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.unapprove(code),
    onMutate: code =>
      preparePoDetailOptimistic(qc, code, old => ({
        ...old,
        approvalStatus: 'draft',
        orderPlacementStatus: 'not_placed',
      })),
    onError: (_err, code, ctx) => rollbackPoCaches(qc, code, ctx),
    onSettled: (_data, _err, code) => invalidatePurchaseOrders(qc, code),
  });
}

export function usePlacePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.place(code),
    onMutate: code =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, orderPlacementStatus: 'placed' })),
    onError: (_err, code, ctx) => rollbackPoCaches(qc, code, ctx),
    onSettled: (_data, _err, code) => invalidatePurchaseOrders(qc, code),
  });
}

export function useCancelPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchaseOrdersService.cancel(code, reason),
    onMutate: ({ code }) =>
      preparePoDetailOptimistic(qc, code, old => ({ ...old, approvalStatus: 'cancelled' })),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePurchaseOrders(qc, vars.code),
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

function updateRevisionItem(
  revisions: PurchaseOrderRevisionApiDto[],
  revisionId: number,
  updater: (rev: PurchaseOrderRevisionApiDto) => PurchaseOrderRevisionApiDto,
): PurchaseOrderRevisionApiDto[] {
  return revisions.map(rev => (rev.id === revisionId ? updater(rev) : rev));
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
    onMutate: ({ code, revisionId, body }) =>
      preparePoRevisionOptimistic(qc, code, old =>
        updateRevisionItem(old, revisionId, rev => ({
          ...rev,
          reason: body.reason !== undefined ? body.reason : rev.reason,
          orderDate: body.orderDate !== undefined ? body.orderDate : rev.orderDate,
          note: body.note !== undefined ? body.note : rev.note,
        })),
      ),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePoRevisions(qc, vars.code),
  });
}

export function useSubmitPoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.submitRevision(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePoRevisionOptimistic(qc, code, old =>
        updateRevisionItem(old, revisionId, rev => ({ ...rev, status: 'pending_l1' })),
      ),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePoRevisions(qc, vars.code),
  });
}

export function useApprovePoRevisionL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.approveRevisionL1(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePoRevisionOptimistic(qc, code, old =>
        updateRevisionItem(old, revisionId, rev => ({ ...rev, status: 'pending_l2' })),
      ),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePoRevisions(qc, vars.code),
  });
}

export function useApprovePoRevisionL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.approveRevisionL2(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePoRevisionOptimistic(
        qc,
        code,
        old =>
          old.map(rev => {
            if (rev.id === revisionId) return { ...rev, status: 'approved' };
            if (rev.status === 'approved') return { ...rev, status: 'superseded' };
            return rev;
          }),
        (oldDetail, revisions) => {
          const target = revisions?.find(r => r.id === revisionId);
          if (!target) return oldDetail;
          return {
            ...oldDetail,
            currentRevisionNumber: target.revisionNumber,
            totalAmount: target.totalAmount,
          };
        },
      ),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePoRevisions(qc, vars.code),
  });
}

export function useRejectPoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId, reason }: { code: string; revisionId: number; reason?: string }) =>
      purchaseOrdersService.rejectRevision(code, revisionId, reason),
    onMutate: ({ code, revisionId, reason }) =>
      preparePoRevisionOptimistic(qc, code, old =>
        updateRevisionItem(old, revisionId, rev => ({
          ...rev,
          status: 'rejected',
          rejectReason: reason !== undefined ? reason : rev.rejectReason,
        })),
      ),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePoRevisions(qc, vars.code),
  });
}

export function useDeletePoRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchaseOrdersService.deleteRevision(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePoRevisionOptimistic(qc, code, old => old.filter(rev => rev.id !== revisionId)),
    onError: (_err, vars, ctx) => rollbackPoCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePoRevisions(qc, vars.code),
  });
}
