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

describe('useUpdateImportInvoice server-confirmed behavior', () => {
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

  it('does not mutate cache while pending or on error, and preserves non-list subqueries', async () => {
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
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const mutateAsync = renderHook();

    let mutPromise!: Promise<Import>;
    await act(async () => {
      mutPromise = mutateAsync({
        id: 'imp-1',
        invoiceNumber: '  HD-NEW-001  ',
        isInvoiced: true,
      });
    });

    // Must remain unchanged while pending
    expect(client.getQueryData<Import[]>(listKeyDefault)).toEqual([initialTarget, otherImport]);
    expect(client.getQueryData<Import[]>(listKeyFiltered)).toEqual([initialTarget]);
    expect(client.getQueryData<Import>(detailKey)).toEqual(initialTarget);
    expect(client.getQueryData(poPreviewKey)).toEqual(poPreviewPayload);

    await act(async () => {
      def.reject(new Error('Invoice update failed'));
      await mutPromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKeyDefault)).toEqual([initialTarget, otherImport]);
    expect(client.getQueryData<Import[]>(listKeyFiltered)).toEqual([initialTarget]);
    expect(client.getQueryData<Import>(detailKey)).toEqual(initialTarget);
    expect(client.getQueryData(poPreviewKey)).toEqual(poPreviewPayload);
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('syncs server payload to list and detail only after resolve and invalidates imports + wmsReports', async () => {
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

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(initialTarget);
    expect(client.getQueryData<Import>(detailKey)).toEqual(initialTarget);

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

describe('useImports workflow, edit, and delete server-confirmed behavior', () => {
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

  it('keeps workflow status unchanged while pending or on error, and updates only after server resolve', async () => {
    const listKey = [...queryKeys.imports.all, '', ''] as const;
    const detailKey = queryKeys.imports.detail('imp-1');
    const previewKey = [...queryKeys.imports.all, 'from-po-preview', 'PO-2026-001', ''] as const;
    const previewPayload = { poCode: 'PO-2026-001', lines: [{ id: 1, remainingQty: 10 }] };

    const draftImp = makeImport({ id: 'imp-1', status: 'draft', warehouseApproval: 'draft', approvedBy: '' });
    const otherImp = makeImport({ id: 'imp-2', voucherCode: 'NK-2026-002', status: 'approved', warehouseApproval: 'approved' });

    client.setQueryData(listKey, [draftImp, otherImp]);
    client.setQueryData(detailKey, draftImp);
    client.setQueryData(previewKey, previewPayload);

    // 1. Submit: stays draft while pending, stays draft on error, transitions on resolve
    const submitFail = deferred<Import>();
    vi.mocked(importsService.submit).mockReturnValueOnce(submitFail.promise);
    const submitHook = renderHook(useSubmitImport);

    let submitPromise!: Promise<Import>;
    await act(async () => {
      submitPromise = submitHook.current.mutateAsync('imp-1');
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(draftImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(draftImp);
    expect(client.getQueryData(previewKey)).toEqual(previewPayload);

    await act(async () => {
      submitFail.reject(new Error('Submit failed'));
      await submitPromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(draftImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(draftImp);

    const submitOk = deferred<Import>();
    vi.mocked(importsService.submit).mockReturnValueOnce(submitOk.promise);
    await act(async () => {
      submitPromise = submitHook.current.mutateAsync('imp-1');
    });
    expect(client.getQueryData<Import>(detailKey)?.status).toBe('draft');
    const submittedImp = makeImport({ id: 'imp-1', status: 'pending', warehouseApproval: 'pending', approvedBy: '' });
    await act(async () => {
      submitOk.resolve(submittedImp);
      await submitPromise;
    });
    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(submittedImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(submittedImp);

    // 2. Approve: stays pending while pending and on error, transitions only after resolve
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

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(pendingImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(pendingImp);

    await act(async () => {
      approveFail.reject(new Error('ImportBudgetExceeded'));
      await approvePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(pendingImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(pendingImp);

    const approveOk = deferred<Import>();
    vi.mocked(importsService.approve).mockReturnValueOnce(approveOk.promise);
    await act(async () => {
      approvePromise = approveHook.current.mutateAsync({ id: 'imp-1' });
    });
    expect(client.getQueryData<Import>(detailKey)?.status).toBe('pending');
    const approvedImp = makeImport({
      id: 'imp-1',
      status: 'approved',
      warehouseApproval: 'approved',
      approvedBy: 'Trần Minh Quang',
      approvedAt: '2026-12-20T09:00:00Z',
    });
    await act(async () => {
      approveOk.resolve(approvedImp);
      await approvePromise;
    });
    expect(client.getQueryData<Import>(detailKey)).toEqual(approvedImp);

    // 3. Unapprove: stays approved while pending and on error, transitions only after resolve
    client.setQueryData(listKey, [approvedImp, otherImp]);
    client.setQueryData(detailKey, approvedImp);

    const unapproveFail = deferred<Import>();
    vi.mocked(importsService.unapprove).mockReturnValueOnce(unapproveFail.promise);
    const unapproveHook = renderHook(useUnapproveImport);

    let unapprovePromise!: Promise<Import>;
    await act(async () => {
      unapprovePromise = unapproveHook.current.mutateAsync('imp-1');
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(approvedImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(approvedImp);

    await act(async () => {
      unapproveFail.reject(new Error('Unapprove failed'));
      await unapprovePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(approvedImp);
    expect(client.getQueryData<Import>(detailKey)).toEqual(approvedImp);

    const unapproveOk = deferred<Import>();
    vi.mocked(importsService.unapprove).mockReturnValueOnce(unapproveOk.promise);
    await act(async () => {
      unapprovePromise = unapproveHook.current.mutateAsync('imp-1');
    });
    expect(client.getQueryData<Import>(detailKey)?.status).toBe('approved');
    await act(async () => {
      unapproveOk.resolve(pendingImp);
      await unapprovePromise;
    });
    expect(client.getQueryData<Import>(detailKey)).toEqual(pendingImp);
  });

  it('keeps scalar fields and list items untouched while pending/on error in useUpdateImport and useDeleteImport, updating only on resolve', async () => {
    const listKey = [...queryKeys.imports.all, '', ''] as const;
    const detailKey = queryKeys.imports.detail('imp-1');
    const previewKey = [...queryKeys.imports.all, 'from-po-preview', 'PO-2026-001', ''] as const;
    const previewPayload = { poCode: 'PO-2026-001', lines: [] };

    const imp1 = makeImport({ id: 'imp-1', status: 'draft', warehouseApproval: 'draft', note: 'Ghi chú cũ', totalValue: 50_000_000 });
    const imp2 = makeImport({ id: 'imp-2', voucherCode: 'NK-2026-002', status: 'pending' });
    client.setQueryData(listKey, [imp1, imp2]);
    client.setQueryData(detailKey, imp1);
    client.setQueryData(previewKey, previewPayload);

    const updateDef = deferred<Import>();
    vi.mocked(importsService.update).mockReturnValueOnce(updateDef.promise);
    const updateHook = renderHook(useUpdateImport);

    let updatePromise!: Promise<Import>;
    await act(async () => {
      updatePromise = updateHook.current.mutateAsync({
        id: 'imp-1',
        dto: { supplier: 'Công ty Thép Miền Nam', totalValue: 75_000_000, note: 'Đã cập nhật' },
      });
    });

    expect(client.getQueryData<Import[]>(listKey)).toEqual([imp1, imp2]);
    expect(client.getQueryData<Import>(detailKey)).toEqual(imp1);
    expect(client.getQueryData(previewKey)).toEqual(previewPayload);

    const updatedImp1 = makeImport({
      id: 'imp-1',
      status: 'draft',
      warehouseApproval: 'draft',
      supplier: 'Công ty Thép Miền Nam',
      totalValue: 75_000_000,
      note: 'Đã cập nhật',
    });
    await act(async () => {
      updateDef.resolve(updatedImp1);
      await updatePromise;
    });

    expect(client.getQueryData<Import[]>(listKey)?.[0]).toEqual(updatedImp1);
    expect(client.getQueryData<Import>(detailKey)).toEqual(updatedImp1);

    // Delete: list stays untouched while pending and on error; invalidates only on resolve
    const deleteFail = deferred<void>();
    vi.mocked(importsService.remove).mockReturnValueOnce(deleteFail.promise);
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    const deleteHook = renderHook(useDeleteImport);

    let deletePromise!: Promise<void>;
    await act(async () => {
      deletePromise = deleteHook.current.mutateAsync('imp-1');
    });

    expect(client.getQueryData<Import[]>(listKey)?.map(i => i.id)).toEqual(['imp-1', 'imp-2']);

    await act(async () => {
      deleteFail.reject(new Error('Delete failed'));
      await deletePromise.catch(() => {});
    });

    expect(client.getQueryData<Import[]>(listKey)?.map(i => i.id)).toEqual(['imp-1', 'imp-2']);
    expect(invalidateSpy).not.toHaveBeenCalled();

    const deleteOk = deferred<void>();
    vi.mocked(importsService.remove).mockReturnValueOnce(deleteOk.promise);
    await act(async () => {
      deletePromise = deleteHook.current.mutateAsync('imp-1');
    });
    expect(client.getQueryData<Import[]>(listKey)?.map(i => i.id)).toEqual(['imp-1', 'imp-2']);
    await act(async () => {
      deleteOk.resolve(undefined);
      await deletePromise;
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.imports.all });
  });
});
