import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { importsService, type CreateImportDto, type UpdateImportDto } from '../services/importsService';
import type { CreateImportFromPoRequest } from '../types/api/poImportApi';
import type { ApproveImportRequestApiDto } from '../types/api/importBudgetApi';
import { queryKeys } from '../services/queryKeys';
import type { Import } from '../types';
import type { VoucherListParams } from '../lib/wms/voucherDateUtils';
import { suppressOwnWmsBellToast } from '../lib/wms/ownWmsBellToast';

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
    onSuccess: (data, { id }) => {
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
    onSuccess: (data, { id }) => {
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
    onSuccess: (data, id) => {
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
    onSuccess: (data, id) => {
      suppressOwnWmsBellToast(data?.voucherCode);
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
    }: {
      id: string;
      invoiceNumber: string | null;
      isInvoiced?: boolean;
    }) => importsService.updateInvoice(id, { invoiceNumber, isInvoiced }),
    onMutate: async ({ id, invoiceNumber, isInvoiced }) => {
      await qc.cancelQueries({ queryKey: queryKeys.imports.all });
      await qc.cancelQueries({ queryKey: queryKeys.imports.detail(id) });

      const listSnapshots = qc
        .getQueriesData<Import[]>({ queryKey: queryKeys.imports.all })
        .filter(([, data]) => Array.isArray(data));
      const detailSnapshot = qc.getQueryData<Import>(queryKeys.imports.detail(id));

      const normalizedInvoiceNumber = invoiceNumber?.trim() || null;
      const patchImport = (item: Import): Import => ({
        ...item,
        invoiceNumber: normalizedInvoiceNumber,
        ...(isInvoiced !== undefined ? { isInvoiced } : {}),
      });

      for (const [key, list] of listSnapshots) {
        if (!list) continue;
        qc.setQueryData<Import[]>(
          key,
          list.map(item => (item.id === id ? patchImport(item) : item)),
        );
      }

      if (detailSnapshot) {
        qc.setQueryData<Import>(queryKeys.imports.detail(id), patchImport(detailSnapshot));
      }

      return { listSnapshots, detailSnapshot };
    },
    onError: (_err, { id }, context) => {
      if (context?.listSnapshots) {
        for (const [key, data] of context.listSnapshots) {
          qc.setQueryData(key, data);
        }
      }
      if (context && context.detailSnapshot !== undefined) {
        qc.setQueryData(queryKeys.imports.detail(id), context.detailSnapshot);
      }
    },
    onSuccess: (data, { id }) => {
      qc.setQueryData(queryKeys.imports.detail(id), data);
      qc.setQueriesData<Import[]>({ queryKey: queryKeys.imports.all }, old =>
        Array.isArray(old) ? old.map(item => (item.id === id ? data : item)) : old,
      );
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
    onSuccess: () => {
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
