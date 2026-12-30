import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchasePaymentsService } from '../services/purchasePaymentsService';
import { queryKeys } from '../services/queryKeys';
import type { PurchasePaymentApiDto, PurchasePaymentPagedApiDto } from '../types/api/poPaymentApi';
import { useCreatePurchasePayment } from './usePurchasePayments';

vi.mock('../services/purchasePaymentsService', () => ({
  purchasePaymentsService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    submit: vi.fn(),
    pay: vi.fn(),
    cancel: vi.fn(),
  },
}));

describe('useCreatePurchasePayment server-confirmed behavior', () => {
  let root: Root;
  let container: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('does NOT insert fake DNTT-PENDING item while pending or on error, and stores created entity + invalidates only on resolve', async () => {
    const initialList: PurchasePaymentPagedApiDto = {
      items: [
        {
          code: 'DNTT-2026-001',
          poCode: 'PO-2026-001',
          stageNumber: 1,
          supplierId: 1,
          supplierName: 'NCC Thép Hòa Phát',
          invoiceNo: 'HD-001',
          amount: 100_000_000,
          dueDate: '2026-12-01',
          status: 'draft',
          note: null,
          createdAt: '2026-11-01T00:00:00Z',
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    };

    const listKey = [...queryKeys.purchasePayments.all, { page: 1 }] as const;
    const samePoKey = [...queryKeys.purchasePayments.all, { poCode: 'PO-2026-002', status: 'draft' }] as const;
    client.setQueryData(listKey, initialList);
    client.setQueryData(samePoKey, { ...initialList, items: [], totalCount: 0 });

    let rejectCreate!: (err: Error) => void;
    vi.mocked(purchasePaymentsService.create).mockImplementationOnce(
      () => new Promise((_resolve, reject) => {
        rejectCreate = reject;
      }),
    );

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    let mutateFn!: ReturnType<typeof useCreatePurchasePayment>;
    function Harness() {
      mutateFn = useCreatePurchasePayment();
      return null;
    }

    await act(async () => {
      root.render(
        createElement(QueryClientProvider, { client }, createElement(Harness)),
      );
    });

    const payload = {
      poCode: 'PO-2026-002',
      invoiceNo: 'HD-002',
      amount: 55_000_000,
      vatPercent: 10,
      vatAmount: 5_000_000,
      vatScope: 'custom' as const,
      vatBasePercent: 50,
      dueDate: '2026-12-15',
      note: 'Test server confirmed',
    };

    let mutationPromise!: Promise<unknown>;
    await act(async () => {
      mutationPromise = mutateFn.mutateAsync(payload).catch(() => undefined);
    });

    // Cache remains untouched while pending (no fake DNTT-PENDING-* entry)
    expect(client.getQueryData<PurchasePaymentPagedApiDto>(listKey)).toEqual(initialList);
    expect(client.getQueryData<PurchasePaymentPagedApiDto>(samePoKey)?.items).toHaveLength(0);

    await act(async () => {
      rejectCreate(new Error('Network error'));
      await mutationPromise;
    });

    expect(client.getQueryData<PurchasePaymentPagedApiDto>(listKey)).toEqual(initialList);
    expect(invalidateSpy).not.toHaveBeenCalled();

    // Success path
    const created: PurchasePaymentApiDto = {
      code: 'DNTT-2026-099',
      poCode: 'PO-2026-002',
      stageNumber: 1,
      supplierId: 2,
      supplierName: 'NCC Ống Thép',
      invoiceNo: 'HD-002',
      amount: 55_000_000,
      dueDate: '2026-12-15',
      status: 'draft',
      note: 'Test server confirmed',
      createdAt: '2026-12-15T00:00:00Z',
    };
    let resolveCreate!: (val: PurchasePaymentApiDto) => void;
    vi.mocked(purchasePaymentsService.create).mockImplementationOnce(
      () => new Promise(resolve => {
        resolveCreate = resolve;
      }),
    );

    await act(async () => {
      mutationPromise = mutateFn.mutateAsync(payload);
    });
    expect(client.getQueryData(queryKeys.purchasePayments.detail('DNTT-2026-099'))).toBeUndefined();

    await act(async () => {
      resolveCreate(created);
      await mutationPromise;
    });

    expect(client.getQueryData(queryKeys.purchasePayments.detail('DNTT-2026-099'))).toEqual(created);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.purchasePayments.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.purchaseOrders.all });
  });
});
