import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  purchasePaymentsService,
  type PurchasePaymentListParams,
} from '../services/purchasePaymentsService';
import { queryKeys } from '../services/queryKeys';
import type {
  CreatePurchasePaymentRequest,
  PurchasePaymentApiDto,
  PurchasePaymentPagedApiDto,
} from '../types/api/poPaymentApi';

export function usePurchasePayments(
  params: PurchasePaymentListParams = {},
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: [...queryKeys.purchasePayments.all, params] as const,
    queryFn: () => purchasePaymentsService.list(params),
    enabled: options?.enabled,
    staleTime: options?.staleTime,
  });
}

export function usePurchasePayment(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchasePayments.detail(code ?? ''),
    queryFn: () => purchasePaymentsService.getByCode(code as string),
    enabled: Boolean(code),
  });
}

export function useCreatePurchasePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchasePaymentRequest) => purchasePaymentsService.create(body),
    onMutate: async (body: CreatePurchasePaymentRequest) => {
      await qc.cancelQueries({ queryKey: queryKeys.purchasePayments.all });

      const previousLists = qc.getQueriesData<PurchasePaymentPagedApiDto>({
        queryKey: queryKeys.purchasePayments.all,
      });

      const safeAmount = body.amount ?? 0;
      const safeVatAmount = body.vatAmount ?? 0;
      const optimisticCode = `DNTT-PENDING-${Date.now()}`;
      const optimisticItem: PurchasePaymentApiDto = {
        code: optimisticCode,
        poCode: body.poCode,
        stageNumber: 1,
        supplierId: 0,
        supplierName: '',
        invoiceNo: body.invoiceNo ?? null,
        preVatAmount: Math.max(0, Math.round(safeAmount - safeVatAmount)),
        vatPercent: body.vatPercent ?? null,
        vatAmount: Math.round(safeVatAmount),
        vatScope: body.vatScope,
        vatBasePercent: body.vatBasePercent ?? null,
        amount: Math.round(safeAmount),
        dueDate: body.dueDate,
        status: 'draft',
        note: body.note ?? null,
        createdAt: new Date().toISOString(),
      };

      const targetPoCode = body.poCode.trim().toUpperCase();
      for (const [key, old] of previousLists) {
        if (!old || !Array.isArray(old.items)) continue;
        const lastSegment = key[key.length - 1];
        const params =
          lastSegment && typeof lastSegment === 'object'
            ? (lastSegment as PurchasePaymentListParams)
            : undefined;
        const poMatches = !params?.poCode || params.poCode.trim().toUpperCase() === targetPoCode;
        const statusMatches = !params?.status || params.status.trim().toLowerCase() === 'draft';
        if (!poMatches || !statusMatches) continue;
        qc.setQueryData<PurchasePaymentPagedApiDto>(key, {
          ...old,
          items: [optimisticItem, ...old.items],
          totalCount: (old.totalCount ?? old.items.length) + 1,
        });
      }
      qc.setQueryData(queryKeys.purchasePayments.detail(optimisticCode), optimisticItem);

      return { previousLists, optimisticCode };
    },
    onError: (_err, _body, context) => {
      if (context?.previousLists) {
        for (const [key, data] of context.previousLists) {
          qc.setQueryData(key, data);
        }
      }
      if (context?.optimisticCode) {
        qc.removeQueries({ queryKey: queryKeys.purchasePayments.detail(context.optimisticCode) });
      }
    },
    onSuccess: (created, _body, context) => {
      if (context?.optimisticCode) {
        qc.removeQueries({ queryKey: queryKeys.purchasePayments.detail(context.optimisticCode) });
      }
      qc.setQueryData(queryKeys.purchasePayments.detail(created.code), created);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.purchasePayments.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePaymentPlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasingDashboard.all });
      qc.invalidateQueries({ queryKey: queryKeys.supplierPayables.all });
      qc.invalidateQueries({ queryKey: queryKeys.suppliersDashboard.all });
    },
  });
}

function useInvalidatePurchasePaymentQueries() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.purchasePayments.all });
    qc.invalidateQueries({ queryKey: queryKeys.purchasePaymentPlans.all });
    qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
    qc.invalidateQueries({ queryKey: queryKeys.purchasingDashboard.all });
    qc.invalidateQueries({ queryKey: queryKeys.supplierPayables.all });
    qc.invalidateQueries({ queryKey: queryKeys.suppliersDashboard.all });
  };
}

export function useSubmitPurchasePayment() {
  const invalidate = useInvalidatePurchasePaymentQueries();
  return useMutation({
    mutationFn: (code: string) => purchasePaymentsService.submit(code),
    onSuccess: invalidate,
  });
}

export function usePayPurchasePayment() {
  const invalidate = useInvalidatePurchasePaymentQueries();
  return useMutation({
    mutationFn: (code: string) => purchasePaymentsService.pay(code),
    onSuccess: invalidate,
  });
}

export function useCancelPurchasePayment() {
  const invalidate = useInvalidatePurchasePaymentQueries();
  return useMutation({
    mutationFn: (code: string) => purchasePaymentsService.cancel(code),
    onSuccess: invalidate,
  });
}
