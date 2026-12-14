import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchasePaymentsService } from '../services/purchasePaymentsService';
import { queryKeys } from '../services/queryKeys';
import type { PurchasePaymentPagedApiDto } from '../types/api/poPaymentApi';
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

describe('useCreatePurchasePayment optimistic UI', () => {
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

  it('adds optimistic payment immediately and rolls back on error', async () => {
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
    const otherPoKey = [...queryKeys.purchasePayments.all, { poCode: 'PO-OTHER', pageSize: 50 }] as const;
    const paidStatusKey = [...queryKeys.purchasePayments.all, { status: 'paid' }] as const;
    const samePoKey = [...queryKeys.purchasePayments.all, { poCode: 'PO-2026-002', status: 'draft' }] as const;
    client.setQueryData(listKey, initialList);
    client.setQueryData(otherPoKey, initialList);
    client.setQueryData(paidStatusKey, initialList);
    client.setQueryData(samePoKey, { ...initialList, items: [], totalCount: 0 });

    let rejectCreate!: (err: Error) => void;
    vi.mocked(purchasePaymentsService.create).mockImplementation(
      () => new Promise((_resolve, reject) => {
        rejectCreate = reject;
      }),
    );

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

    let mutationPromise!: Promise<unknown>;
    await act(async () => {
      mutationPromise = mutateFn.mutateAsync({
        poCode: 'PO-2026-002',
        invoiceNo: 'HD-002',
        amount: 55_000_000,
        vatPercent: 10,
        vatAmount: 5_000_000,
        vatScope: 'custom',
        vatBasePercent: 50,
        dueDate: '2026-12-15',
        note: 'Test optimistic',
      }).catch(() => undefined);
    });

    const optimisticList = client.getQueryData<PurchasePaymentPagedApiDto>(listKey);
    expect(optimisticList?.items).toHaveLength(2);
    expect(optimisticList?.totalCount).toBe(2);
    expect(optimisticList?.items[0].poCode).toBe('PO-2026-002');
    expect(optimisticList?.items[0].vatBasePercent).toBe(50);
    expect(optimisticList?.items[0].code).toMatch(/^DNTT-PENDING-/);

    const samePoList = client.getQueryData<PurchasePaymentPagedApiDto>(samePoKey);
    expect(samePoList?.items).toHaveLength(1);
    expect(samePoList?.totalCount).toBe(1);
    expect(samePoList?.items[0].vatBasePercent).toBe(50);

    const otherPoList = client.getQueryData<PurchasePaymentPagedApiDto>(otherPoKey);
    expect(otherPoList?.items).toHaveLength(1);
    expect(otherPoList?.items[0].code).toBe('DNTT-2026-001');

    const paidStatusList = client.getQueryData<PurchasePaymentPagedApiDto>(paidStatusKey);
    expect(paidStatusList?.items).toHaveLength(1);
    expect(paidStatusList?.items[0].code).toBe('DNTT-2026-001');

    // Reject API call -> should rollback all lists
    await act(async () => {
      rejectCreate(new Error('Network error'));
      await mutationPromise;
    });

    const rolledBackList = client.getQueryData<PurchasePaymentPagedApiDto>(listKey);
    expect(rolledBackList?.items).toHaveLength(1);
    expect(rolledBackList?.totalCount).toBe(1);
    expect(rolledBackList?.items[0].code).toBe('DNTT-2026-001');

    const rolledBackSamePo = client.getQueryData<PurchasePaymentPagedApiDto>(samePoKey);
    expect(rolledBackSamePo?.items).toHaveLength(0);
    expect(rolledBackSamePo?.totalCount).toBe(0);
  });
});
