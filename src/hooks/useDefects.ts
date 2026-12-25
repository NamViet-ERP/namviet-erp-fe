import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { defectsService } from '../services/defectsService';
import { queryKeys } from '../services/queryKeys';
import type {
  CreateDefectFromPoRequest,
  CreateDefectFromStockRequest,
  PurchaseDefectApiDto,
  UpdateDefectItemsRequest,
  UpdateDefectProcessingRequest,
} from '../types/api/poDefectApi';
import {
  optimisticPatchCollection,
  rollbackOptimisticCollection,
  syncEntityInCache,
} from './optimisticCache';

const isDefectCollectionKey = (key: readonly unknown[]) =>
  key.length === 1 || (key[1] !== 'eligiblePos' && key[1] !== 'poPreview' && key[1] !== 'stockPreview');

const matchesDefect = (item: PurchaseDefectApiDto, id: string) =>
  item.ticketCode === id || String(item.id) === id;

function computeProcessingPhase(
  currentPhase: string,
  status: string,
  causeSource: string | null | undefined,
  supplierFeedback: string | null | undefined,
  handlingMethod: string | null | undefined,
): string {
  const isPostApprove =
    currentPhase === 'approved'
    || currentPhase === 'processing'
    || currentPhase === 'processed'
    || status === 'approved';
  if (!isPostApprove) return currentPhase;
  const filledCount = [causeSource, supplierFeedback, handlingMethod].filter(
    v => typeof v === 'string' && v.trim().length > 0,
  ).length;
  if (filledCount >= 3) return 'processed';
  if (filledCount > 0) return 'processing';
  return 'approved';
}

export function useDefects(enabled = true) {
  return useQuery({
    queryKey: queryKeys.defects.all,
    queryFn: () => defectsService.list(),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function usePoDefectPreview(poCode: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.defects.poPreview(poCode ?? ''),
    queryFn: () => defectsService.previewFromPo(poCode!),
    enabled: enabled && Boolean(poCode),
  });
}

export function useEligibleDefectPurchaseOrders(enabled = true) {
  return useQuery({
    queryKey: queryKeys.defects.eligiblePos,
    queryFn: () => defectsService.listEligiblePurchaseOrders(),
    enabled,
  });
}

export function useStockDefectPreview(projectCode: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.defects.stockPreview(projectCode ?? ''),
    queryFn: () => defectsService.previewFromStock(projectCode!),
    enabled: enabled && Boolean(projectCode),
  });
}

export function useCreateDefectFromPo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ poCode, request }: { poCode: string; request: CreateDefectFromPoRequest }) =>
      defectsService.createFromPo(poCode, request),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useCreateDefectFromStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateDefectFromStockRequest) => defectsService.createFromStock(request),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useSubmitDefect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => defectsService.submit(id),
    onMutate: id =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: item => ({ ...item, status: 'pending', processingPhase: 'pending' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: dto => {
      if (dto) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.defects.all,
          detailKey: queryKeys.defects.detail(dto.ticketCode),
          includeQueryKey: isDefectCollectionKey,
          matchesItem: item => matchesDefect(item, dto.ticketCode) || matchesDefect(item, String(dto.id)),
          entity: dto,
        });
      }
    },
    onSettled: (dto, _err, id) => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.detail(dto?.ticketCode ?? id) });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useApproveDefect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => defectsService.approve(id),
    onMutate: id =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: item => ({ ...item, status: 'approved', processingPhase: 'approved' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: dto => {
      if (dto) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.defects.all,
          detailKey: queryKeys.defects.detail(dto.ticketCode),
          includeQueryKey: isDefectCollectionKey,
          matchesItem: item => matchesDefect(item, dto.ticketCode) || matchesDefect(item, String(dto.id)),
          entity: dto,
        });
      }
    },
    onSettled: (dto, _err, id) => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.detail(dto?.ticketCode ?? id) });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      void qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useUnapproveDefect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => defectsService.unapprove(id),
    onMutate: id =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: item => ({
          ...item,
          status: 'pending',
          processingPhase: 'pending',
          approvedByName: null,
          approvedAt: null,
        }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: dto => {
      if (dto) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.defects.all,
          detailKey: queryKeys.defects.detail(dto.ticketCode),
          includeQueryKey: isDefectCollectionKey,
          matchesItem: item => matchesDefect(item, dto.ticketCode) || matchesDefect(item, String(dto.id)),
          entity: dto,
        });
      }
    },
    onSettled: (dto, _err, id) => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.detail(dto?.ticketCode ?? id) });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      void qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      void qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      void qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

export function useUpdateDefectProcessing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, request }: { id: string; request: UpdateDefectProcessingRequest }) =>
      defectsService.updateProcessing(id, request),
    onMutate: ({ id, request }) =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: item => {
          const causeSource = request.causeSource !== undefined ? request.causeSource : item.causeSource;
          const supplierFeedback =
            request.supplierFeedback !== undefined ? request.supplierFeedback : item.supplierFeedback;
          const handlingMethod =
            request.handlingMethod !== undefined ? request.handlingMethod : item.handlingMethod;
          return {
            ...item,
            causeSource,
            supplierFeedback,
            handlingMethod,
            processingPhase: computeProcessingPhase(
              item.processingPhase,
              item.status,
              causeSource,
              supplierFeedback,
              handlingMethod,
            ),
          };
        },
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: dto => {
      if (dto) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.defects.all,
          detailKey: queryKeys.defects.detail(dto.ticketCode),
          includeQueryKey: isDefectCollectionKey,
          matchesItem: item => matchesDefect(item, dto.ticketCode) || matchesDefect(item, String(dto.id)),
          entity: dto,
        });
      }
    },
    onSettled: (dto, _err, { id }) => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.detail(dto?.ticketCode ?? id) });
    },
  });
}

export function useDeleteDefect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => defectsService.remove(id),
    onMutate: id =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: () => null,
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useUpdateDefectItems() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, request }: { id: string; request: UpdateDefectItemsRequest }) =>
      defectsService.updateItems(id, request),
    onMutate: ({ id, request }) =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: item => {
          const patchById = new Map(request.items.map(it => [it.id, it]));
          return {
            ...item,
            items: (item.items ?? []).map(line => {
              const patch = patchById.get(line.id);
              if (!patch) return line;
              return {
                ...line,
                quantity: patch.quantity,
                ...(patch.lineReason !== undefined ? { lineReason: patch.lineReason } : {}),
              };
            }),
          };
        },
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: dto => {
      if (dto) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.defects.all,
          detailKey: queryKeys.defects.detail(dto.ticketCode),
          includeQueryKey: isDefectCollectionKey,
          matchesItem: item => matchesDefect(item, dto.ticketCode) || matchesDefect(item, String(dto.id)),
          entity: dto,
        });
      }
    },
    onSettled: (dto, _err, { id }) => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.detail(dto?.ticketCode ?? id) });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}

export function useCancelDefect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => defectsService.cancel(id),
    onMutate: id =>
      optimisticPatchCollection<PurchaseDefectApiDto>(qc, {
        queryKey: queryKeys.defects.all,
        includeQueryKey: isDefectCollectionKey,
        matchesItem: item => matchesDefect(item, id),
        updater: item => ({ ...item, status: 'rejected', processingPhase: 'rejected' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: dto => {
      if (dto) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.defects.all,
          detailKey: queryKeys.defects.detail(dto.ticketCode),
          includeQueryKey: isDefectCollectionKey,
          matchesItem: item => matchesDefect(item, dto.ticketCode) || matchesDefect(item, String(dto.id)),
          entity: dto,
        });
      }
    },
    onSettled: (dto, _err, id) => {
      void qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.detail(dto?.ticketCode ?? id) });
      void qc.invalidateQueries({ queryKey: queryKeys.defects.eligiblePos });
      void qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
    },
  });
}
