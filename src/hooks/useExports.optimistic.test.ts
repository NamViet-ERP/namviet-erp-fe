import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportsService } from '../services/exportsService';
import { projectsService } from '../services/projectsService';
import { queryKeys } from '../services/queryKeys';
import type { Export } from '../types';
import type { WarehouseProjectInventoryApiDto } from '../types/wms';
import {
  useApproveExport,
  useDeleteExport,
  useSubmitExport,
  useUnapproveExport,
} from './useExports';
import { useUpdateProjectInventoryMinStock } from './useProjects';

vi.mock('../services/exportsService', () => ({
  exportsService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    submit: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/projectsService', () => ({
  projectsService: {
    updateInventoryMinStock: vi.fn(),
  },
}));

function makeExport(overrides: Partial<Export> = {}): Export {
  return {
    id: 'exp-1',
    voucherCode: 'PX-2026-001',
    date: '2026-12-18',
    soCode: 'SO-2026-001',
    customer: 'Công trình Dự án A',
    warehouseId: 'wh-central',
    warehouseName: 'Kho trung tâm',
    project: 'DA-01',
    projectName: 'Dự án A',
    status: 'draft',
    createdBy: 'Nguyễn Văn A',
    note: '',
    items: [],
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

describe('useExports (server-confirmed) & useUpdateProjectInventoryMinStock (optimistic)', () => {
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

  it('useSubmitExport keeps status as draft while pending and on error, updating only after resolve', async () => {
    const listKey = [...queryKeys.exports.all, '', ''] as const;
    client.setQueryData(listKey, [makeExport({ id: 'exp-1', status: 'draft' })]);

    const failDef = deferred<Export>();
    vi.mocked(exportsService.submit).mockReturnValueOnce(failDef.promise);

    let mutateFn!: (id: string) => Promise<Export>;
    function Harness() {
      const m = useSubmitExport();
      mutateFn = m.mutateAsync;
      return null;
    }

    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness)));
    });

    let pendingPromise!: Promise<Export>;
    await act(async () => {
      pendingPromise = mutateFn('exp-1');
    });

    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('draft');

    await act(async () => {
      failDef.reject(new Error('Submit failed'));
      await pendingPromise.catch(() => {});
    });

    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('draft');

    const okDef = deferred<Export>();
    vi.mocked(exportsService.submit).mockReturnValueOnce(okDef.promise);
    await act(async () => {
      pendingPromise = mutateFn('exp-1');
    });
    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('draft');

    await act(async () => {
      okDef.resolve(makeExport({ id: 'exp-1', status: 'pending' }));
      await pendingPromise;
    });
    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('pending');
  });

  it('useApproveExport and useUnapproveExport update status only after server resolves', async () => {
    const listKey = [...queryKeys.exports.all, '', ''] as const;
    client.setQueryData(listKey, [makeExport({ id: 'exp-2', status: 'pending' })]);

    const approveDef = deferred<Export>();
    vi.mocked(exportsService.approve).mockReturnValueOnce(approveDef.promise);

    let approveFn!: (id: string) => Promise<Export>;
    let unapproveFn!: (id: string) => Promise<Export>;
    function Harness() {
      const a = useApproveExport();
      const u = useUnapproveExport();
      approveFn = a.mutateAsync;
      unapproveFn = u.mutateAsync;
      return null;
    }

    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness)));
    });

    let approvePromise!: Promise<Export>;
    await act(async () => {
      approvePromise = approveFn('exp-2');
    });
    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('pending');

    await act(async () => {
      approveDef.resolve(makeExport({ id: 'exp-2', status: 'approved' }));
      await approvePromise;
    });
    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('approved');

    const unapproveDef = deferred<Export>();
    vi.mocked(exportsService.unapprove).mockReturnValueOnce(unapproveDef.promise);

    let unapprovePromise!: Promise<Export>;
    await act(async () => {
      unapprovePromise = unapproveFn('exp-2');
    });
    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('approved');

    await act(async () => {
      unapproveDef.resolve(makeExport({ id: 'exp-2', status: 'pending' }));
      await unapprovePromise;
    });
    expect(client.getQueryData<Export[]>(listKey)?.[0]?.status).toBe('pending');
  });

  it('useDeleteExport leaves list untouched while pending and on error, invalidating only after resolve', async () => {
    const listKey = [...queryKeys.exports.all, '', ''] as const;
    client.setQueryData(listKey, [
      makeExport({ id: 'exp-1', status: 'draft' }),
      makeExport({ id: 'exp-2', status: 'approved' }),
    ]);

    const failDef = deferred<void>();
    vi.mocked(exportsService.remove).mockReturnValueOnce(failDef.promise);
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    let deleteFn!: (id: string) => Promise<void>;
    function Harness() {
      const m = useDeleteExport();
      deleteFn = m.mutateAsync;
      return null;
    }

    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness)));
    });

    let deletePromise!: Promise<void>;
    await act(async () => {
      deletePromise = deleteFn('exp-1');
    });

    expect(client.getQueryData<Export[]>(listKey)?.map(e => e.id)).toEqual(['exp-1', 'exp-2']);

    await act(async () => {
      failDef.reject(new Error('Delete failed'));
      await deletePromise.catch(() => {});
    });

    expect(client.getQueryData<Export[]>(listKey)?.map(e => e.id)).toEqual(['exp-1', 'exp-2']);
    expect(invalidateSpy).not.toHaveBeenCalled();

    const okDef = deferred<void>();
    vi.mocked(exportsService.remove).mockReturnValueOnce(okDef.promise);
    await act(async () => {
      deletePromise = deleteFn('exp-1');
    });
    expect(client.getQueryData<Export[]>(listKey)?.map(e => e.id)).toEqual(['exp-1', 'exp-2']);

    await act(async () => {
      okDef.resolve(undefined);
      await deletePromise;
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.exports.all });
  });

  it('useUpdateProjectInventoryMinStock updates minStockQty optimistically and rolls back on error', async () => {
    const invKey = queryKeys.projects.inventory('DA-01');
    client.setQueryData<WarehouseProjectInventoryApiDto[]>(invKey, [
      {
        materialCode: 'VT-001',
        materialName: 'Thép H300',
        unit: 'Cây',
        actualInventoryQty: 10,
        minStockQty: 5,
        plannedImportQty: 0,
        plannedExportQty: 0,
        actualImportQty: 10,
        actualExportQty: 0,
      } as WarehouseProjectInventoryApiDto,
    ]);

    const def = deferred<void>();
    vi.mocked(projectsService.updateInventoryMinStock).mockReturnValueOnce(def.promise);

    let updateMinFn!: (vars: { projectCode: string; materialCode: string; minStockQty: number }) => Promise<unknown>;
    function Harness() {
      const m = useUpdateProjectInventoryMinStock();
      updateMinFn = m.mutateAsync;
      return null;
    }

    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Harness)));
    });

    let mutPromise!: Promise<unknown>;
    await act(async () => {
      mutPromise = updateMinFn({ projectCode: 'DA-01', materialCode: 'VT-001', minStockQty: 20 });
    });

    expect(client.getQueryData<WarehouseProjectInventoryApiDto[]>(invKey)?.[0]?.minStockQty).toBe(20);

    await act(async () => {
      def.reject(new Error('Update failed'));
      await mutPromise.catch(() => {});
    });

    expect(client.getQueryData<WarehouseProjectInventoryApiDto[]>(invKey)?.[0]?.minStockQty).toBe(5);
  });
});
