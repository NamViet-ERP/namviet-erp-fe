import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  purchasePaymentDocTypesService,
  type CreatePurchasePaymentDocTypeRequest,
  type UpdatePurchasePaymentDocTypeRequest,
} from '../services/purchasePaymentDocTypesService';
import { queryKeys } from '../services/queryKeys';

export interface UsePurchasePaymentDocTypesOptions {
  activeOnly?: boolean;
  search?: string;
  enabled?: boolean;
}

export function usePurchasePaymentDocTypes(options: UsePurchasePaymentDocTypesOptions = {}) {
  const activeOnly = options.activeOnly ?? false;
  const search = options.search ?? '';

  return useQuery({
    queryKey: queryKeys.purchasingDocTypes.list(activeOnly, search),
    queryFn: () => purchasePaymentDocTypesService.list({ activeOnly, search }),
    enabled: options.enabled ?? true,
  });
}

export function useCreatePurchasePaymentDocType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchasePaymentDocTypeRequest) =>
      purchasePaymentDocTypesService.create(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingDocTypes.all });
    },
  });
}

export function useUpdatePurchasePaymentDocType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdatePurchasePaymentDocTypeRequest }) =>
      purchasePaymentDocTypesService.update(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingDocTypes.all });
    },
  });
}

export function useDeletePurchasePaymentDocType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => purchasePaymentDocTypesService.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingDocTypes.all });
    },
  });
}
