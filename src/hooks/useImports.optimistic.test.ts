import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importsService } from '../services/importsService';
import { queryKeys } from '../services/queryKeys';
import type { Import } from '../types';
import {
  useApproveImport,
  useDeleteImport,
  useSubmitImport,
  useUnapproveImport,
  useUpdateImport,
  useUpdateImportInvoice,
} from './useImports';

vi.mock('../services/importsService', () => ({
  importsService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    submit: vi.fn(),
    remove: vi.fn(),
    updateInvoice: vi.fn(),
  },
}));

function makeImport(overrides: Partial<Import> = {}): Import {
  return {
    id: 'imp-1',
    voucherCode: 'NK-2026-001',
    date: '2026-12-20',
    supplier: 'Công ty TNHH Thép Hòa Phát',
    referenceCode: 'PO-2026-001',
    totalValue: 120_000_000,
    status: 'approved',
    warehouseApproval: 'approved',
    approvedBy: 'Trần Minh Quang',
    warehouseKeeper: 'Trần Minh Quang',
    createdBy: 'Nguyễn Văn Thành',
    note: 'Nhập thép công trình Cầu Rạch Miễu 2',
    warehouseId: 'WH-CRM2',
    project: 'DA-CRM2',
    items: [],
    invoiceNumber: null,
    isInvoiced: false,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useUpdateImportInvoice optimistic UI + rollback', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: Infinity },
        mutations: { retry: false },
      },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  function renderHook() {
    let mutateAsync!: ReturnType<typeof useUpdateImportInvoice>['mutateAsync'];
    function Harness() {
      const mutation = useUpdateImportInvoice();
      mutateAsync = mutation.mutateAsync;
      return null;
    }
    act(() => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness)));
    });
    return mutateAsync;
  }

  it('optimistically updates list and detail queries, leaves non-array queries intact, and rolls back on error', async () => {
    const listKeyDefault = [...queryKeys.imports.all, '', ''] as const;
    const listKeyFiltered = [...queryKeys.imports.all, '2026-12-01', '2026-12-31'] as const;
    const detailKey = queryKeys.imports.detail('imp-1');
    const poPreviewKey = [...queryKeys.imports.all, 'from-po-preview', 'PO-2026-001', ''] as const;

    const initialTarget = makeImport({ id: 'imp-1', invoiceNumber: 'HD-OLD', isInvoiced: false });
    const otherImport = makeImport({ id: 'imp-2', voucherCode: 'NK-2026-002', invoiceNumber: 'HD-OTHER', isInvoiced: true });
    const poPreviewPayload = { poCode: 'PO-2026-001', lines: [] };

    client.setQueryData(listKeyDefault, [initialTarget, otherImport]);
    client.setQueryData(listKeyFiltered, [initialTarget]);
    client.setQueryData(detailKey, initialTarget);
    client.setQueryData(poPreviewKey, poPreviewPayload);

    const def = deferred<Import>();
    vi.mocked(importsService.updateInvoice).mockReturnValueOnce(def.promise);

    const mutateAsync = renderHook();

    let mutPromise!: Promise<Import>;
    await act(async () => {
      mutPromise = mutateAsync({
        id: 'imp-1',
        invoiceNumber: '  HD-NEW-001  ',
        isInvoiced: true,
      });
    });

    // Optimistic state before server resolves
    expect(client.getQueryData<Import[]>(listKeyDefault)?.[0]).toMatchObject({
      id: 'imp-1',
      invoiceNumber: 'HD-NEW-001',
      isInvoiced: true,
    });
    expect(client.getQueryData<Import[]>(listKeyDefault)?.[1]).toEqual(otherImport);
    expect(client.getQueryData<Import[]>(listKeyFiltered)?.[0]).toMatchObject({
      id: 'imp-1',
      invoiceNumber: 'HD-NEW-001',
      isInvoiced: true,
    });
    expect(client.getQueryData<Import>(detailKey)).toMatchObject({
      id: 'imp-1',
      invoiceNumber: 'HD-NEW-001',
      isInvoiced: true,
    });
    expect(client.getQueryData(poPreviewKey)).toEqual(poPreviewPayload);

    // Reject -> rollback all snapshotted list + detail queries
    await act(async () => {
      def.reject(new Error('Invoice update failed'));
      await mutPromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKeyDefault)).toEqual([initialTarget, otherImport]);
    expect(client.getQueryData<Import[]>(listKeyFiltered)).toEqual([initialTarget]);
    expect(client.getQueryData<Import>(detailKey)).toEqual(initialTarget);
    expect(client.getQueryData(poPreviewKey)).toEqual(poPreviewPayload);
  });

  it('preserves isInvoiced when omitted, applies server payload on success, and invalidates imports + wmsReports', async () => {
    const listKey = [...queryKeys.imports.all, '', ''] as const;
    const detailKey = queryKeys.imports.detail('imp-1');
    const reportsKey = [...queryKeys.wmsReports.all, 'accounting-summary', '2026-12-01', '2026-12-31'] as const;

    const initialTarget = makeImport({ id: 'imp-1', invoiceNumber: null, isInvoiced: true });
    client.setQueryData(listKey, [initialTarget]);
    client.setQueryData(detailKey, initialTarget);
    client.setQueryData(reportsKey, []);

    const def = deferred<Import>();
    vi.mocked(importsService.updateInvoice).mockReturnValueOnce(def.promise);
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const mutateAsync = renderHook();

    let mutPromise!: Promise<Import>;
    await act(async () => {
      mutPromise = mutateAsync({
        id: 'imp-1',
        invoiceNumber: 'HD-SAVED-999',
      });
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toMatchObject({
      invoiceNumber: 'HD-SAVED-999',
      isInvoiced: true,
    });
    expect(client.getQueryData<Import>(detailKey)).toMatchObject({
      invoiceNumber: 'HD-SAVED-999',
      isInvoiced: true,
    });

    const serverResponse = makeImport({
      id: 'imp-1',
      invoiceNumber: 'HD-SAVED-999',
      isInvoiced: true,
      invoicedBy: 'Kế toán trưởng',
      invoicedAt: '2026-12-24T10:00:00.000Z',
    });

    await act(async () => {
      def.resolve(serverResponse);
      await mutPromise;
    });

    expect(client.getQueryData<Import>(detailKey)).toEqual(serverResponse);
    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(serverResponse);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.imports.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.imports.detail('imp-1') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.wmsReports.all });
  });
});

describe('useImports workflow, edit, and delete optimistic UI + rollback', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: Infinity },
        mutations: { retry: false },
      },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  function renderHook<T>(useHookFn: () => T): { current: T } {
    const result = {} as { current: T };
    function Harness() {
      result.current = useHookFn();
      return null;
    }
    act(() => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness)));
    });
    return result;
  }

  it('optimistically transitions useSubmitImport, useApproveImport, and useUnapproveImport while leaving preview keys intact and rolling back on error', async () => {
    const listKey = [...queryKeys.imports.all, '', ''] as const;
    const detailKey = queryKeys.imports.detail('imp-1');
    const previewKey = [...queryKeys.imports.all, 'from-po-preview', 'PO-2026-001', ''] as const;
    const previewPayload = { poCode: 'PO-2026-001', lines: [{ id: 1, remainingQty: 10 }] };

    const draftImp = makeImport({ id: 'imp-1', status: 'draft', warehouseApproval: 'draft', approvedBy: '' });
    const otherImp = makeImport({ id: 'imp-2', voucherCode: 'NK-2026-002', status: 'approved', warehouseApproval: 'approved' });

    client.setQueryData(listKey, [draftImp, otherImp]);
    client.setQueryData(detailKey, draftImp);
    client.setQueryData(previewKey, previewPayload);

    // 1. Submit: draft -> pending + rollback on error
    const submitFail = deferred<Import>();
    vi.mocked(importsService.submit).mockReturnValueOnce(submitFail.promise);
    const submitHook = renderHook(useSubmitImport);

    let submitPromise!: Promise<Import>;
    await act(async () => {
      submitPromise = submitHook.current.mutateAsync('imp-1');
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toMatchObject({
      status: 'pending',
      warehouseApproval: 'pending',
    });
    expect(client.getQueryData<Import>(detailKey)).toMatchObject({
      status: 'pending',
      warehouseApproval: 'pending',
    });
    expect(client.getQueryData<Import[]>(listKey)?.[1]).toEqual(otherImp);
    expect(client.getQueryData(previewKey)).toEqual(previewPayload);

    await act(async () => {
      submitFail.reject(new Error('Submit failed'));
      await submitPromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(draftImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(draftImp);

    // 2. Approve: pending -> approved, and rolls back cleanly on ImportBudgetExceeded / error
    const pendingImp = makeImport({ id: 'imp-1', status: 'pending', warehouseApproval: 'pending', approvedBy: '' });
    client.setQueryData(listKey, [pendingImp, otherImp]);
    client.setQueryData(detailKey, pendingImp);

    const approveFail = deferred<Import>();
    vi.mocked(importsService.approve).mockReturnValueOnce(approveFail.promise);
    const approveHook = renderHook(useApproveImport);

    let approvePromise!: Promise<Import>;
    await act(async () => {
      approvePromise = approveHook.current.mutateAsync({ id: 'imp-1' });
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toMatchObject({
      status: 'approved',
      warehouseApproval: 'approved',
    });
    expect(client.getQueryData<Import>(detailKey)).toMatchObject({
      status: 'approved',
      warehouseApproval: 'approved',
    });
    expect(client.getQueryData(previewKey)).toEqual(previewPayload);

    await act(async () => {
      approveFail.reject(new Error('ImportBudgetExceeded'));
      await approvePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(pendingImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(pendingImp);

    // 3. Unapprove: approved -> pending + rollback on error
    const approvedImp = makeImport({
      id: 'imp-1',
      status: 'approved',
      warehouseApproval: 'approved',
      approvedBy: 'Trần Minh Quang',
      approvedAt: '2026-12-20T09:00:00Z',
    });
    client.setQueryData(listKey, [approvedImp, otherImp]);
    client.setQueryData(detailKey, approvedImp);

    const unapproveFail = deferred<Import>();
    vi.mocked(importsService.unapprove).mockReturnValueOnce(unapproveFail.promise);
    const unapproveHook = renderHook(useUnapproveImport);

    let unapprovePromise!: Promise<Import>;
    await act(async () => {
      unapprovePromise = unapproveHook.current.mutateAsync('imp-1');
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toMatchObject({
      status: 'pending',
      warehouseApproval: 'pending',
      approvedBy: '',
      approvedAt: undefined,
    });
    expect(client.getQueryData<Import>(detailKey)).toMatchObject({
      status: 'pending',
      warehouseApproval: 'pending',
      approvedBy: '',
    });

    await act(async () => {
      unapproveFail.reject(new Error('Unapprove failed'));
      await unapprovePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(approvedImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(approvedImp);
  });

  it('optimistically updates scalar fields in useUpdateImport, deletes in useDeleteImport, and rolls back on error', async () => {
    const listKey = [...queryKeys.imports.all, '', ''] as const;
    const detailKey = queryKeys.imports.detail('imp-1');
    const previewKey = [...queryKeys.imports.all, 'from-po-preview', 'PO-2026-001', ''] as const;
    const previewPayload = { poCode: 'PO-2026-001', lines: [] };

    const imp1 = makeImport({ id: 'imp-1', status: 'draft', warehouseApproval: 'draft', note: 'Ghi chú cũ', totalValue: 50_000_000 });
    const imp2 = makeImport({ id: 'imp-2', voucherCode: 'NK-2026-002', status: 'pending' });
    client.setQueryData(listKey, [imp1, imp2]);
    client.setQueryData(detailKey, imp1);
    client.setQueryData(previewKey, previewPayload);

    // Update optimistic + rollback
    const updateFail = deferred<Import>();
    vi.mocked(importsService.update).mockReturnValueOnce(updateFail.promise);
    const updateHook = renderHook(useUpdateImport);

    let updatePromise!: Promise<Import>;
    await act(async () => {
      updatePromise = updateHook.current.mutateAsync({
        id: 'imp-1',
        dto: { supplier: 'Công ty Thép Miền Nam', totalValue: 75_000_000, note: 'Đã cập nhật' },
      });
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toMatchObject({
      supplier: 'Công ty Thép Miền Nam',
      totalValue: 75_000_000,
      note: 'Đã cập nhật',
      referenceCode: 'PO-2026-001',
    });
    expect(client.getQueryData<Import>(detailKey)).toMatchObject({
      supplier: 'Công ty Thép Miền Nam',
      totalValue: 75_000_000,
      note: 'Đã cập nhật',
    });
    expect(client.getQueryData(previewKey)).toEqual(previewPayload);

    await act(async () => {
      updateFail.reject(new Error('Update failed'));
      await updatePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)).toEqual([imp1, imp2]);
    expect(client.getQueryData<Import>(detailKey)).toEqual(imp1);

    // Delete optimistic + rollback
    const deleteFail = deferred<void>();
    vi.mocked(importsService.remove).mockReturnValueOnce(deleteFail.promise);
    const deleteHook = renderHook(useDeleteImport);

    let deletePromise!: Promise<void>;
    await act(async () => {
      deletePromise = deleteHook.current.mutateAsync('imp-1');
    });

    expect(client.getQueryData<Import[]>(listKey)?.map(i => i.id)).toEqual(['imp-2']);
    expect(client.getQueryData(previewKey)).toEqual(previewPayload);

    await act(async () => {
      deleteFail.reject(new Error('Delete failed'));
      await deletePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)).toEqual([imp1, imp2]);
  });
});
