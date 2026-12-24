import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importsService } from '../services/importsService';
import { queryKeys } from '../services/queryKeys';
import type { Import } from '../types';
import { useUpdateImportInvoice } from './useImports';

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
