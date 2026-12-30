import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../services/queryKeys';
import {
  supplierPriceBookService,
  type CreateSupplierPriceEntryRequest,
  type SupplierPriceBookListParams,
  type SupplierPriceBookSettingsDto,
  type SupplierPriceImportCommitRequest,
  type UpdateSupplierPriceBookSettingsRequest,
  type UpdateSupplierPriceEntryRequest,
} from '../services/supplierPriceBookService';

export function useSupplierPriceBookList(
  params: SupplierPriceBookListParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.list(params),
    queryFn: () => supplierPriceBookService.list(params),
    enabled,
  });
}

export function useSupplierPriceHistory(
  materialCode: string,
  supplierId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.history(materialCode, supplierId),
    queryFn: () => supplierPriceBookService.history(materialCode, supplierId),
    enabled: enabled && Boolean(materialCode.trim()),
  });
}

export function useSupplierPriceSuggest(
  materialCode: string,
  supplierId?: number | null,
  asOfDate?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.suggest(materialCode, supplierId, asOfDate),
    queryFn: () => supplierPriceBookService.suggest(materialCode, supplierId, asOfDate),
    enabled: enabled && Boolean(materialCode.trim()),
  });
}

export function useLatestPurchaseSuggestion(
  materialCode: string,
  supplierId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.latestPurchase(materialCode, supplierId),
    queryFn: () => supplierPriceBookService.getLatestPurchase(materialCode, supplierId),
    enabled: enabled && Boolean(materialCode.trim()),
  });
}

export function useCreateSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSupplierPriceEntryRequest) => supplierPriceBookService.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useUpdateSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSupplierPriceEntryRequest }) =>
      supplierPriceBookService.update(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useApproveSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supplierPriceBookService.approve(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useRejectSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rejectReason }: { id: string; rejectReason: string }) =>
      supplierPriceBookService.reject(id, { rejectReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useDeactivateSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supplierPriceBookService.deactivate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useDeleteSupplierPriceEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supplierPriceBookService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useCommitSupplierPriceImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SupplierPriceImportCommitRequest) => supplierPriceBookService.commitImport(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all });
    },
  });
}

export function useSupplierPriceBookSettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.supplierPriceBook.settings,
    queryFn: () => supplierPriceBookService.getSettings(),
    enabled,
  });
}

export function useUpdateSupplierPriceBookSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateSupplierPriceBookSettingsRequest) =>
      supplierPriceBookService.updateSettings(body),
    onMutate: async (body: UpdateSupplierPriceBookSettingsRequest) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.supplierPriceBook.settings });
      const previous = queryClient.getQueryData<SupplierPriceBookSettingsDto>(
        queryKeys.supplierPriceBook.settings,
      );
      queryClient.setQueryData<SupplierPriceBookSettingsDto>(
        queryKeys.supplierPriceBook.settings,
        body,
      );
      return { previous };
    },
    onError: (_err, _body, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(queryKeys.supplierPriceBook.settings, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.settings });
    },
  });
}
