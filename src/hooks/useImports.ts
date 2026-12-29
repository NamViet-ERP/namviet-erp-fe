import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { importsService, type CreateImportDto, type UpdateImportDto } from '../services/importsService';
import type { CreateImportFromPoRequest } from '../types/api/poImportApi';
import type { ApproveImportRequestApiDto } from '../types/api/importBudgetApi';
import { queryKeys } from '../services/queryKeys';
import type { Import } from '../types';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import { suppressOwnWmsBellToast } from '../lib/wms/ownWmsBellToast';
import {
  optimisticPatchCollection,
  rollbackOptimisticCollection,
  syncEntityInCache,
} from './optimisticCache';

const isImportCacheKey = (key: readonly unknown[]) => key[1] !== 'from-po-preview';

function patchImportFromDto(item: Import, dto: UpdateImportDto): Import {
  return {
    ...item,
    ...(dto.supplier !== undefined ? { supplier: dto.supplier } : {}),
    ...(dto.referenceCode !== undefined ? { referenceCode: dto.referenceCode } : {}),
    ...(dto.totalValue !== undefined ? { totalValue: dto.totalValue } : {}),
    ...(dto.date !== undefined ? { date: dto.date } : {}),
    ...(dto.note !== undefined ? { note: dto.note } : {}),
    ...(dto.items !== undefined ? { items: dto.items } : {}),
    ...(dto.status !== undefined ? { status: dto.status } : {}),
  };
}

function invalidateImportSideEffects(qc: ReturnType<typeof useQueryClient>, imp?: Import | null) {
  if (imp?.status === 'pending') suppressOwnWmsBellToast(imp.voucherCode);
  qc.invalidateQueries({ queryKey: queryKeys.imports.all });
  qc.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
  qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
  qc.invalidateQueries({ queryKey: queryKeys.stock.companyAvailability });
  qc.invalidateQueries({ queryKey: queryKeys.projects.all });
  qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
  const projectCode = imp?.project?.trim();
  if (projectCode) {
    qc.invalidateQueries({ queryKey: queryKeys.projects.detail(projectCode) });
    qc.invalidateQueries({ queryKey: queryKeys.projects.inventory(projectCode) });
    qc.invalidateQueries({ queryKey: queryKeys.projects.ledger(projectCode) });
  }
}

/** List all import vouchers. */
export function useImports(params?: VoucherListParams) {
  return useQuery({
    queryKey: [...queryKeys.imports.all, params?.dateFrom ?? '', params?.dateTo ?? ''],
    queryFn: () => importsService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateImportDto) => importsService.create(dto),
    onSuccess: data => invalidateImportSideEffects(qc, data),
  });
}

/** Preview dòng PO còn nhập được (trừ pending NK). excludeTicketCode khi sửa phiếu. */
export function usePoImportPreview(
  poCode: string | undefined,
  enabled = true,
  excludeTicketCode?: string,
) {
  return useQuery({
    queryKey: [
      ...queryKeys.imports.all,
      'from-po-preview',
      poCode ?? '',
      excludeTicketCode ?? '',
    ] as const,
    queryFn: () =>
      importsService.previewFromPurchaseOrder(poCode as string, {
        excludeTicketCode,
      }),
    enabled: Boolean(poCode) && enabled,
  });
}

/** Tạo phiếu nhập nháp từ PO đã đặt (chọn dòng + SL). */
export function useCreateImportFromPo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      poCode,
      request,
    }: {
      poCode: string;
      request?: CreateImportFromPoRequest | null;
    }) => importsService.createFromPurchaseOrder(poCode, request),
    onSuccess: (data, { poCode }) => {
      invalidateImportSideEffects(qc, data);
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(poCode) });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: [...queryKeys.imports.all, 'from-po-preview', poCode] });
    },
  });
}

export function useUpdateImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateImportDto }) =>
      importsService.update(id, dto),
    onMutate: ({ id, dto }) =>
      optimisticPatchCollection<Import>(qc, {
        queryKey: queryKeys.imports.all,
        includeQueryKey: isImportCacheKey,
        matchesItem: item => item.id === id,
        updater: item => patchImportFromDto(item, dto),
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.imports.all,
          detailKey: queryKeys.imports.detail(id),
          includeQueryKey: isImportCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      invalidateImportSideEffects(qc, data);
      qc.invalidateQueries({ queryKey: queryKeys.imports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
    },
  });
}

export function useApproveImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      confirmOverBudget,
      lines,
      shortageReport,
      defectReason,
    }: {
      id: string;
      confirmOverBudget?: boolean;
      lines?: ApproveImportRequestApiDto['lines'];
      shortageReport?: string | null;
      defectReason?: string | null;
    }) =>
      importsService.approve(id, {
        confirmOverBudget: confirmOverBudget ?? false,
        lines: lines ?? null,
        shortageReport: shortageReport ?? null,
        defectReason: defectReason ?? null,
      }),
    onMutate: ({ id }) =>
      optimisticPatchCollection<Import>(qc, {
        queryKey: queryKeys.imports.all,
        includeQueryKey: isImportCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'approved', warehouseApproval: 'approved' }),
      }),
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.imports.all,
          detailKey: queryKeys.imports.detail(id),
          includeQueryKey: isImportCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      invalidateImportSideEffects(qc, data);
      qc.invalidateQueries({ queryKey: queryKeys.imports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      const ref = data?.referenceCode?.trim();
      if (ref) qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(ref) });
    },
  });
}

export function useUnapproveImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => importsService.unapprove(id),
    onMutate: id =>
      optimisticPatchCollection<Import>(qc, {
        queryKey: queryKeys.imports.all,
        includeQueryKey: isImportCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({
          ...item,
          status: 'pending',
          warehouseApproval: 'pending',
          approvedBy: '',
          approvedAt: undefined,
        }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.imports.all,
          detailKey: queryKeys.imports.detail(id),
          includeQueryKey: isImportCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
      invalidateImportSideEffects(qc, data);
      qc.invalidateQueries({ queryKey: queryKeys.imports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.defects.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      const ref = data?.referenceCode?.trim();
      if (ref) qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(ref) });
    },
  });
}

export function useSubmitImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => importsService.submit(id),
    onMutate: id =>
      optimisticPatchCollection<Import>(qc, {
        queryKey: queryKeys.imports.all,
        includeQueryKey: isImportCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({ ...item, status: 'pending', warehouseApproval: 'pending' }),
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, id) => {
      suppressOwnWmsBellToast(data?.voucherCode);
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.imports.all,
          detailKey: queryKeys.imports.detail(id),
          includeQueryKey: isImportCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: queryKeys.imports.all });
      qc.invalidateQueries({ queryKey: queryKeys.imports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
    },
  });
}

export function useUpdateImportInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      invoiceNumber,
      isInvoiced,
      invoiceDate,
      dnttNumber,
    }: {
      id: string;
      invoiceNumber: string | null;
      isInvoiced?: boolean;
      invoiceDate?: string | null;
      dnttNumber?: string | null;
    }) =>
      importsService.updateInvoice(id, {
        invoiceNumber,
        isInvoiced,
        ...(invoiceDate !== undefined ? { invoiceDate } : {}),
        ...(dnttNumber !== undefined ? { dnttNumber } : {}),
      }),
    onMutate: ({ id, invoiceNumber, isInvoiced, invoiceDate, dnttNumber }) => {
      const normalizedInvoiceNumber = invoiceNumber?.trim() || null;
      const normalizedDnttNumber = dnttNumber === undefined ? undefined : (dnttNumber?.trim() || null);
      const normalizedInvoiceDate = invoiceDate === undefined ? undefined : (invoiceDate?.trim() || null);
      return optimisticPatchCollection<Import>(qc, {
        queryKey: queryKeys.imports.all,
        includeQueryKey: isImportCacheKey,
        matchesItem: item => item.id === id,
        updater: item => ({
          ...item,
          invoiceNumber: normalizedInvoiceNumber,
          ...(isInvoiced !== undefined ? { isInvoiced } : {}),
          ...(normalizedInvoiceDate !== undefined ? { invoiceDate: normalizedInvoiceDate } : {}),
          ...(normalizedDnttNumber !== undefined ? { dnttNumber: normalizedDnttNumber } : {}),
        }),
      });
    },
    onError: (_err, _vars, context) => rollbackOptimisticCollection(qc, context),
    onSuccess: (data, { id }) => {
      if (data) {
        syncEntityInCache(qc, {
          queryKey: queryKeys.imports.all,
          detailKey: queryKeys.imports.detail(id),
          includeQueryKey: isImportCacheKey,
          matchesItem: item => item.id === id,
          entity: data,
        });
      }
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.imports.all });
      qc.invalidateQueries({ queryKey: queryKeys.imports.detail(id) });
      qc.invalidateQueries({ queryKey: queryKeys.wmsReports.all });
    },
  });
}

export function useDeleteImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => importsService.remove(id),
    onMutate: id =>
      optimisticPatchCollection<Import>(qc, {
        queryKey: queryKeys.imports.all,
        includeQueryKey: isImportCacheKey,
        matchesItem: item => item.id === id,
        updater: () => null,
      }),
    onError: (_err, _id, context) => rollbackOptimisticCollection(qc, context),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.imports.all });
      qc.invalidateQueries({ queryKey: queryKeys.wmsNotifications.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.exports.all });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
      qc.invalidateQueries({ queryKey: queryKeys.stock.matrix });
      qc.invalidateQueries({ queryKey: queryKeys.stock.companyAvailability });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}
