import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  purchasePaymentDocTypesService,
  suggestDocTypeCode,
  type CreatePurchasePaymentDocTypeRequest,
  type PurchasePaymentDocTypeDto,
  type UpdatePurchasePaymentDocTypeRequest,
} from '../services/purchasePaymentDocTypesService';
import { queryKeys } from '../services/queryKeys';

type DocTypeQuerySnapshot = Array<[QueryKey, PurchasePaymentDocTypeDto[] | undefined]>;

function sortDocTypes(list: PurchasePaymentDocTypeDto[]): PurchasePaymentDocTypeDto[] {
  return list.slice().sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

function isActiveOnlyKey(queryKey: QueryKey): boolean {
  return Array.isArray(queryKey) && queryKey[2] === true;
}

function rollbackDocTypeSnapshots(qc: QueryClient, snapshots?: DocTypeQuerySnapshot) {
  if (!snapshots) return;
  for (const [key, data] of snapshots) {
    qc.setQueryData(key, data);
  }
}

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
    onMutate: async body => {
      await qc.cancelQueries({ queryKey: queryKeys.purchasingDocTypes.all });
      const previous = qc.getQueriesData<PurchasePaymentDocTypeDto[]>({
        queryKey: queryKeys.purchasingDocTypes.all,
      });

      const now = new Date().toISOString();
      const tempId = -Date.now();
      const isActive = body.isActive ?? true;
      const code = (body.code?.trim() || suggestDocTypeCode(body.name)).toUpperCase();

      for (const [key, old] of previous) {
        if (!old) continue;
        if (isActiveOnlyKey(key) && !isActive) continue;
        const maxSort = old.reduce((max, item) => Math.max(max, item.sortOrder), 0);
        const optimisticItem: PurchasePaymentDocTypeDto = {
          id: tempId,
          code,
          name: body.name,
          description: body.description ?? null,
          sortOrder: body.sortOrder ?? maxSort + 1,
          isActive,
          isSystem: false,
          createdAt: now,
          updatedAt: now,
        };
        qc.setQueryData<PurchasePaymentDocTypeDto[]>(key, sortDocTypes([...old, optimisticItem]));
      }

      return { previous, tempId };
    },
    onError: (_err, _body, context) => {
      rollbackDocTypeSnapshots(qc, context?.previous);
    },
    onSuccess: (created, _body, context) => {
      const queries = qc.getQueriesData<PurchasePaymentDocTypeDto[]>({
        queryKey: queryKeys.purchasingDocTypes.all,
      });
      for (const [key, old] of queries) {
        if (!old) continue;
        const withoutTemp = old.filter(item => item.id !== context?.tempId && item.id !== created.id);
        if (isActiveOnlyKey(key) && !created.isActive) {
          qc.setQueryData<PurchasePaymentDocTypeDto[]>(key, sortDocTypes(withoutTemp));
        } else {
          qc.setQueryData<PurchasePaymentDocTypeDto[]>(key, sortDocTypes([...withoutTemp, created]));
        }
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingDocTypes.all });
    },
  });
}

export function useUpdatePurchasePaymentDocType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdatePurchasePaymentDocTypeRequest }) =>
      purchasePaymentDocTypesService.update(id, body),
    onMutate: async ({ id, body }) => {
      await qc.cancelQueries({ queryKey: queryKeys.purchasingDocTypes.all });
      const previous = qc.getQueriesData<PurchasePaymentDocTypeDto[]>({
        queryKey: queryKeys.purchasingDocTypes.all,
      });
      const now = new Date().toISOString();

      for (const [key, old] of previous) {
        if (!old) continue;
        const updated = old.map(item =>
          item.id === id
            ? {
                ...item,
                name: body.name,
                description: body.description !== undefined ? body.description : item.description,
                sortOrder: body.sortOrder !== undefined ? body.sortOrder : item.sortOrder,
                isActive: body.isActive !== undefined ? body.isActive : item.isActive,
                updatedAt: now,
              }
            : item,
        );
        const filtered = isActiveOnlyKey(key) ? updated.filter(item => item.isActive) : updated;
        qc.setQueryData<PurchasePaymentDocTypeDto[]>(key, sortDocTypes(filtered));
      }

      return { previous };
    },
    onError: (_err, _vars, context) => {
      rollbackDocTypeSnapshots(qc, context?.previous);
    },
    onSuccess: updated => {
      const queries = qc.getQueriesData<PurchasePaymentDocTypeDto[]>({
        queryKey: queryKeys.purchasingDocTypes.all,
      });
      for (const [key, old] of queries) {
        if (!old) continue;
        const next = old.map(item => (item.id === updated.id ? updated : item));
        const filtered = isActiveOnlyKey(key) ? next.filter(item => item.isActive) : next;
        qc.setQueryData<PurchasePaymentDocTypeDto[]>(key, sortDocTypes(filtered));
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingDocTypes.all });
    },
  });
}

export function useDeletePurchasePaymentDocType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => purchasePaymentDocTypesService.remove(id),
    onMutate: async id => {
      await qc.cancelQueries({ queryKey: queryKeys.purchasingDocTypes.all });
      const previous = qc.getQueriesData<PurchasePaymentDocTypeDto[]>({
        queryKey: queryKeys.purchasingDocTypes.all,
      });

      for (const [key, old] of previous) {
        if (!old) continue;
        qc.setQueryData<PurchasePaymentDocTypeDto[]>(
          key,
          old.filter(item => item.id !== id),
        );
      }

      return { previous };
    },
    onError: (_err, _id, context) => {
      rollbackDocTypeSnapshots(qc, context?.previous);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.purchasingDocTypes.all });
    },
  });
}
