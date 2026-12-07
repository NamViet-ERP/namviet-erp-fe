import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  purchaseOrdersService,
  type PurchaseOrderListParams,
} from '../services/purchaseOrdersService';
import { queryKeys } from '../services/queryKeys';
import type {
  AcceptServicesRequest,
  CreatePurchaseOrderRequest,
  UpdatePurchaseOrderRequest,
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

function invalidatePurchaseOrders(qc: ReturnType<typeof useQueryClient>, code?: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
  qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
  qc.invalidateQueries({ queryKey: queryKeys.projects.all });
  qc.invalidateQueries({ queryKey: queryKeys.supplierSpend.all });
  qc.invalidateQueries({ queryKey: queryKeys.supplierPriceHistory.all });
  qc.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
  if (code) qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(code) });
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
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useSubmitPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.submit(code),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useApprovePurchaseOrderL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approveL1(code),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useApprovePurchaseOrderL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approveL2(code),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useRejectPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchaseOrdersService.reject(code, reason),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useApprovePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.approve(code),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useUnapprovePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.unapprove(code),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function usePlacePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchaseOrdersService.place(code),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
  });
}

export function useCancelPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchaseOrdersService.cancel(code, reason),
    onSuccess: order => invalidatePurchaseOrders(qc, order.code),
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
