import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchaseOrdersService } from '../services/purchaseOrdersService';
import { queryKeys } from '../services/queryKeys';
import type {
  PurchaseOrderDetailApiDto,
  PurchaseOrderRevisionApiDto,
} from '../types/api/purchasingApi';
import {
  useApprovePoRevisionL1,
  useApprovePoRevisionL2,
  useApprovePurchaseOrderL1,
  useApprovePurchaseOrderL2,
  useCancelPurchaseOrder,
  useDeletePoRevision,
  usePlacePurchaseOrder,
  useRejectPoRevision,
  useRejectPurchaseOrder,
  useSubmitPoRevision,
  useSubmitPurchaseOrder,
  useUnapprovePurchaseOrder,
  useUpdatePoRevision,
  useUpdatePurchaseOrder,
} from './usePurchaseOrders';

vi.mock('../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    submit: vi.fn(),
    approveL1: vi.fn(),
    approveL2: vi.fn(),
    reject: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    place: vi.fn(),
    cancel: vi.fn(),
    acceptServices: vi.fn(),
    listAttachments: vi.fn(),
    listRevisions: vi.fn(),
    createRevision: vi.fn(),
    updateRevision: vi.fn(),
    submitRevision: vi.fn(),
    approveRevisionL1: vi.fn(),
    approveRevisionL2: vi.fn(),
    rejectRevision: vi.fn(),
    deleteRevision: vi.fn(),
  },
}));

const PO_CODE = 'PO-2026-001';

function makeOrder(overrides: Partial<PurchaseOrderDetailApiDto> = {}): PurchaseOrderDetailApiDto {
  return {
    code: PO_CODE,
    supplierId: 10,
    supplierName: 'Công ty Thép Hòa Phát',
    orderDate: '2026-12-01',
    note: 'Ghi chú ban đầu',
    approvalStatus: 'draft',
    orderPlacementStatus: 'not_placed',
    totalAmount: 2_400_000,
    currentRevisionNumber: 1,
    lines: [
      {
        id: 101,
        planLineId: 201,
        materialCode: 'VT-THP-01',
        sku: 'SKU-01',
        name: 'Thép tấm Q345B',
        spec: '10mm',
        unit: 'Tấm',
        ordered: 2,
        received: 0,
        poPrice: 1_200_000,
        estPrice: 1_250_000,
        lineAmount: 2_400_000,
        expectedDeliveryDate: '2026-12-10',
        note: 'Giao cổng A',
        warrantyMonths: 12,
        warrantyAnchorType: 'delivery',
      },
    ],
    ...overrides,
  } as PurchaseOrderDetailApiDto;
}

function makeRevisions(): PurchaseOrderRevisionApiDto[] {
  return [
    {
      id: 1,
      poCode: PO_CODE,
      revisionNumber: 1,
      status: 'approved',
      reason: 'Phiên bản gốc',
      orderDate: '2026-12-01',
      note: 'Gốc',
      totalAmount: 2_400_000,
      previousTotalAmount: 0,
      lines: [],
      createdAt: '2026-12-01T08:00:00Z',
    },
    {
      id: 2,
      poCode: PO_CODE,
      revisionNumber: 2,
      status: 'draft',
      reason: 'Điều chỉnh đơn giá',
      orderDate: '2026-12-05',
      note: 'Bản nháp',
      totalAmount: 3_000_000,
      previousTotalAmount: 2_400_000,
      lines: [],
      createdAt: '2026-12-05T08:00:00Z',
    },
  ];
}

describe('usePurchaseOrders server-confirmed mutations', () => {
  let container: HTMLDivElement;
  let root: Root;
  let qc: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    qc = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    qc.clear();
    vi.unstubAllGlobals();
  });

  function renderHook<T>(useHookFn: () => T): { current: T } {
    const result = {} as { current: T };
    function Harness() {
      result.current = useHookFn();
      return null;
    }
    act(() => {
      root.render(
        createElement(QueryClientProvider, { client: qc }, createElement(Harness)),
      );
    });
    return result;
  }

  async function verifyServerConfirmed<TVars, TResult>(
    useHookFn: () => { mutateAsync: (vars: TVars) => Promise<TResult> },
    mockFn: ReturnType<typeof vi.fn>,
    vars: TVars,
    resolvedResult: TResult,
    assertUnchanged: () => void,
    assertConfirmed: () => void,
  ) {
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

    let rejectFn!: (err: Error) => void;
    mockFn.mockImplementationOnce(
      () =>
        new Promise((_, rej) => {
          rejectFn = rej;
        }),
    );

    const hook = renderHook(useHookFn);
    let promise!: Promise<TResult>;
    await act(async () => {
      promise = hook.current.mutateAsync(vars);
    });
    assertUnchanged();

    await act(async () => {
      rejectFn(new Error('Simulated network failure'));
      await expect(promise).rejects.toThrow('Simulated network failure');
    });
    assertUnchanged();
    expect(invalidateSpy).not.toHaveBeenCalled();

    let resolveFn!: (val: TResult) => void;
    mockFn.mockImplementationOnce(
      () =>
        new Promise(res => {
          resolveFn = res;
        }),
    );
    await act(async () => {
      promise = hook.current.mutateAsync(vars);
    });
    assertUnchanged();

    await act(async () => {
      resolveFn(resolvedResult);
      await promise;
    });
    assertConfirmed();
    expect(invalidateSpy).toHaveBeenCalled();
    invalidateSpy.mockRestore();
  }

  it('keeps PO workflow statuses unchanged while pending and on error, updating only after HTTP 200', async () => {
    const detailKey = queryKeys.purchaseOrders.detail(PO_CODE);

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'draft' }));
    await verifyServerConfirmed(
      useSubmitPurchaseOrder,
      vi.mocked(purchaseOrdersService.submit),
      PO_CODE,
      makeOrder({ approvalStatus: 'pending_l1' }),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('draft'),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('pending_l1'),
    );

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'pending_l1' }));
    await verifyServerConfirmed(
      useApprovePurchaseOrderL1,
      vi.mocked(purchaseOrdersService.approveL1),
      PO_CODE,
      makeOrder({ approvalStatus: 'pending_l2' }),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('pending_l1'),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('pending_l2'),
    );

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'pending_l2' }));
    await verifyServerConfirmed(
      useApprovePurchaseOrderL2,
      vi.mocked(purchaseOrdersService.approveL2),
      PO_CODE,
      makeOrder({ approvalStatus: 'approved' }),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('pending_l2'),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('approved'),
    );

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'pending_l1' }));
    await verifyServerConfirmed(
      useRejectPurchaseOrder,
      vi.mocked(purchaseOrdersService.reject),
      { code: PO_CODE, reason: 'Sai giá' },
      makeOrder({ approvalStatus: 'rejected' }),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('pending_l1'),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('rejected'),
    );

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'approved', orderPlacementStatus: 'placed' }));
    await verifyServerConfirmed(
      useUnapprovePurchaseOrder,
      vi.mocked(purchaseOrdersService.unapprove),
      PO_CODE,
      makeOrder({ approvalStatus: 'draft', orderPlacementStatus: 'not_placed' }),
      () => {
        const cached = qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey);
        expect(cached?.approvalStatus).toBe('approved');
        expect(cached?.orderPlacementStatus).toBe('placed');
      },
      () => {
        const cached = qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey);
        expect(cached?.approvalStatus).toBe('draft');
        expect(cached?.orderPlacementStatus).toBe('not_placed');
      },
    );

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'approved', orderPlacementStatus: 'not_placed' }));
    await verifyServerConfirmed(
      usePlacePurchaseOrder,
      vi.mocked(purchaseOrdersService.place),
      PO_CODE,
      makeOrder({ approvalStatus: 'approved', orderPlacementStatus: 'placed' }),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.orderPlacementStatus).toBe('not_placed'),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.orderPlacementStatus).toBe('placed'),
    );

    qc.setQueryData(detailKey, makeOrder({ approvalStatus: 'draft' }));
    await verifyServerConfirmed(
      useCancelPurchaseOrder,
      vi.mocked(purchaseOrdersService.cancel),
      { code: PO_CODE, reason: 'Hủy đơn' },
      makeOrder({ approvalStatus: 'cancelled' }),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('draft'),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)?.approvalStatus).toBe('cancelled'),
    );
  });

  it('keeps PO detail fields and lines unchanged while pending and on error in useUpdatePurchaseOrder, updating only on resolve', async () => {
    const detailKey = queryKeys.purchaseOrders.detail(PO_CODE);
    const initial = makeOrder();
    const updatedOrder = makeOrder({
      note: 'Ghi chú mới',
      orderDate: '2026-12-15',
      lines: [
        {
          ...initial.lines[0],
          ordered: 5,
          poPrice: 1_500_000,
          vatPercent: 10,
          expectedDeliveryDate: '2026-12-22',
          note: 'Giao cổng B',
          warrantyMonths: 24,
          warrantyAnchorType: 'invoice',
        },
      ],
    });
    qc.setQueryData(detailKey, initial);

    await verifyServerConfirmed(
      useUpdatePurchaseOrder,
      vi.mocked(purchaseOrdersService.update),
      {
        code: PO_CODE,
        body: {
          note: 'Ghi chú mới',
          orderDate: '2026-12-15',
          lines: [
            {
              planLineId: 201,
              qty: 5,
              unitPrice: 1_500_000,
              vatPercent: 10,
              expectedDeliveryDate: '2026-12-22',
              note: 'Giao cổng B',
              warrantyMonths: 24,
              warrantyAnchorType: 'invoice',
            },
          ],
        },
      },
      updatedOrder,
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)).toEqual(initial),
      () => expect(qc.getQueryData<PurchaseOrderDetailApiDto>(detailKey)).toEqual(updatedOrder),
    );
  });

  it('keeps PO revisions unchanged while pending and on error, updating only after HTTP 200', async () => {
    const detailKey = queryKeys.purchaseOrders.detail(PO_CODE);
    const revKey = queryKeys.purchaseOrders.revisions(PO_CODE);

    qc.setQueryData(detailKey, makeOrder());
    qc.setQueryData(revKey, makeRevisions());

    const rev2Updated: PurchaseOrderRevisionApiDto = {
      ...makeRevisions()[1],
      reason: 'Lý do mới',
      orderDate: '2026-12-09',
      note: 'Ghi chú mới',
    };
    await verifyServerConfirmed(
      useUpdatePoRevision,
      vi.mocked(purchaseOrdersService.updateRevision),
      {
        code: PO_CODE,
        revisionId: 2,
        body: { reason: 'Lý do mới', orderDate: '2026-12-09', note: 'Ghi chú mới', lines: [] },
      },
      rev2Updated,
      () => {
        const rev2 = qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.reason).toBe('Điều chỉnh đơn giá');
      },
      () => {
        const rev2 = qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.reason).toBe('Lý do mới');
      },
    );

    qc.setQueryData(revKey, makeRevisions());
    await verifyServerConfirmed(
      useSubmitPoRevision,
      vi.mocked(purchaseOrdersService.submitRevision),
      { code: PO_CODE, revisionId: 2 },
      { ...makeRevisions()[1], status: 'pending_l1' },
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('pending_l1'),
    );

    qc.setQueryData(revKey, makeRevisions());
    await verifyServerConfirmed(
      useApprovePoRevisionL1,
      vi.mocked(purchaseOrdersService.approveRevisionL1),
      { code: PO_CODE, revisionId: 2 },
      { ...makeRevisions()[1], status: 'pending_l2' },
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('pending_l2'),
    );

    qc.setQueryData(revKey, makeRevisions());
    await verifyServerConfirmed(
      useApprovePoRevisionL2,
      vi.mocked(purchaseOrdersService.approveRevisionL2),
      { code: PO_CODE, revisionId: 2 },
      { ...makeRevisions()[1], status: 'approved' },
      () => {
        const revs = qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey);
        expect(revs?.find(r => r.id === 1)?.status).toBe('approved');
        expect(revs?.find(r => r.id === 2)?.status).toBe('draft');
      },
      () => {
        const revs = qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey);
        expect(revs?.find(r => r.id === 2)?.status).toBe('approved');
      },
    );

    qc.setQueryData(revKey, makeRevisions());
    await verifyServerConfirmed(
      useRejectPoRevision,
      vi.mocked(purchaseOrdersService.rejectRevision),
      { code: PO_CODE, revisionId: 2, reason: 'Không hợp lệ' },
      { ...makeRevisions()[1], status: 'rejected', rejectReason: 'Không hợp lệ' },
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => {
        const rev2 = qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('rejected');
        expect(rev2?.rejectReason).toBe('Không hợp lệ');
      },
    );

    qc.setQueryData(revKey, makeRevisions());
    await verifyServerConfirmed(
      useDeletePoRevision,
      vi.mocked(purchaseOrdersService.deleteRevision),
      { code: PO_CODE, revisionId: 2 },
      undefined,
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)).toHaveLength(2),
      () => expect(qc.getQueryData<PurchaseOrderRevisionApiDto[]>(revKey)).toHaveLength(2),
    );
  });
});
