import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchasePlansService } from '../services/purchasePlansService';
import { queryKeys } from '../services/queryKeys';
import type {
  PurchasePlanApiDto,
  PurchasePlanDetailApiDto,
  PurchasePlanPagedApiDto,
  PurchasePlanRevisionApiDto,
} from '../types/api/purchasingApi';
import {
  useApproveL1PurchasePlanRevision,
  useApproveL2PurchasePlanRevision,
  useApprovePurchasePlanL1,
  useApprovePurchasePlanL2,
  useCreatePurchasePlan,
  useCreatePurchasePlanRevision,
  useDeletePurchasePlan,
  useDeletePurchasePlanRevision,
  usePurchasePlanImportConfirm,
  useRejectPurchasePlan,
  useRejectPurchasePlanRevision,
  useSubmitPurchasePlan,
  useSubmitPurchasePlanRevision,
  useUnapprovePurchasePlan,
  useUpdatePurchasePlan,
  useUpdatePurchasePlanRevision,
} from './usePurchasePlans';

vi.mock('../services/purchasePlansService', () => ({
  purchasePlansService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    submit: vi.fn(),
    approveL1: vi.fn(),
    approveL2: vi.fn(),
    unapprove: vi.fn(),
    reject: vi.fn(),
    remake: vi.fn(),
    revise: vi.fn(),
    listRevisions: vi.fn(),
    createRevision: vi.fn(),
    updateRevision: vi.fn(),
    submitRevision: vi.fn(),
    approveRevisionL1: vi.fn(),
    approveRevisionL2: vi.fn(),
    rejectRevision: vi.fn(),
    deleteRevision: vi.fn(),
    downloadImportTemplate: vi.fn(),
    importPreview: vi.fn(),
    importConfirm: vi.fn(),
    getVariance: vi.fn(),
    lookupSupplierMaterialRisks: vi.fn(),
  },
}));

const PLAN_CODE = 'KHMH-2026-001';
const OTHER_PLAN_CODE = 'MHPS-2026-099';

function makePlanSummary(overrides: Partial<PurchasePlanApiDto> = {}): PurchasePlanApiDto {
  return {
    code: PLAN_CODE,
    projectCode: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    createdAt: '2026-12-01T08:00:00Z',
    budgetTotal: 150_000_000,
    proposalTotal: 145_000_000,
    purchaseTotal: 0,
    paidTotal: 0,
    status: 'draft',
    kind: 'plan',
    note: 'Ghi chú ban đầu',
    revisionNumber: 1,
    currentRevisionNumber: 1,
    isLatestRevision: true,
    targetScope: 'project',
    isUsed: false,
    ...overrides,
  };
}

function makePlanDetail(overrides: Partial<PurchasePlanDetailApiDto> = {}): PurchasePlanDetailApiDto {
  return {
    ...makePlanSummary(),
    updatedAt: '2026-12-01T08:00:00Z',
    lines: [],
    ...overrides,
  };
}

function makePagedPlans(items: PurchasePlanApiDto[]): PurchasePlanPagedApiDto {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 20,
    totalPages: 1,
  };
}

function makeRevisions(planCode = PLAN_CODE): PurchasePlanRevisionApiDto[] {
  return [
    {
      id: 1,
      planCode,
      revisionNumber: 1,
      status: 'approved',
      reason: 'Phiên bản gốc',
      note: 'Gốc',
      budgetTotal: 150_000_000,
      previousBudgetTotal: 0,
      lines: [],
      diffLines: [],
      createdAt: '2026-12-01T08:00:00Z',
    },
    {
      id: 2,
      planCode,
      revisionNumber: 2,
      status: 'draft',
      reason: 'Điều chỉnh khối lượng thép',
      note: 'Bản nháp',
      budgetTotal: 180_000_000,
      previousBudgetTotal: 150_000_000,
      lines: [],
      diffLines: [],
      createdAt: '2026-12-05T08:00:00Z',
    },
  ];
}

describe('usePurchasePlans optimistic UI + rollback', () => {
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

  async function verifyOptimisticAndRollback<TVars>(
    useHookFn: () => { mutateAsync: (vars: TVars) => Promise<unknown> },
    mockFn: ReturnType<typeof vi.fn>,
    vars: TVars,
    assertOptimistic: () => void,
    assertRolledBack: () => void,
  ) {
    let rejectFn!: (err: Error) => void;
    mockFn.mockImplementation(
      () =>
        new Promise((_, rej) => {
          rejectFn = rej;
        }),
    );

    const hook = renderHook(useHookFn);
    let promise!: Promise<unknown>;
    await act(async () => {
      promise = hook.current.mutateAsync(vars);
    });

    assertOptimistic();

    await act(async () => {
      rejectFn(new Error('Simulated network failure'));
      await expect(promise).rejects.toThrow('Simulated network failure');
    });

    assertRolledBack();
  }

  it('optimistically updates plan detail + paged/array list caches for workflow & edit mutations and rolls back on error', async () => {
    const detailKey = queryKeys.purchasePlans.detail(PLAN_CODE);
    const otherDetailKey = queryKeys.purchasePlans.detail(OTHER_PLAN_CODE);
    const pagedListKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan' }] as const;
    const arrayListKey = [...queryKeys.purchasePlans.all, { kind: 'all' }] as const;
    const varianceKey = queryKeys.purchasePlans.variance(PLAN_CODE);

    const otherPlan = makePlanSummary({ code: OTHER_PLAN_CODE, kind: 'adhoc', status: 'approved' });
    const otherDetail = makePlanDetail({ code: OTHER_PLAN_CODE, kind: 'adhoc', status: 'approved' });
    const varianceSentinel = [{ planCode: PLAN_CODE, budgetTotal: 150_000_000 }];

    qc.setQueryData(otherDetailKey, otherDetail);
    qc.setQueryData(varianceKey, varianceSentinel);

    const seedCaches = (status: string, extra?: Partial<PurchasePlanApiDto>) => {
      const targetSummary = makePlanSummary({ status, ...extra });
      qc.setQueryData(detailKey, makePlanDetail({ status, ...extra }));
      qc.setQueryData(pagedListKey, makePagedPlans([targetSummary, otherPlan]));
      qc.setQueryData(arrayListKey, [targetSummary, otherPlan]);
    };

    const getPagedTarget = () =>
      qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey)?.items.find(i => i.code === PLAN_CODE);
    const getArrayTarget = () =>
      qc.getQueryData<PurchasePlanApiDto[]>(arrayListKey)?.find(i => i.code === PLAN_CODE);

    // 1. Update note & status
    seedCaches('draft');
    await verifyOptimisticAndRollback(
      useUpdatePurchasePlan,
      vi.mocked(purchasePlansService.update),
      { code: PLAN_CODE, body: { note: 'Ghi chú mới', status: 'closed' } },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.note).toBe('Ghi chú mới');
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('closed');
        expect(getPagedTarget()?.note).toBe('Ghi chú mới');
        expect(getArrayTarget()?.status).toBe('closed');
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(otherDetailKey)).toEqual(otherDetail);
        expect(qc.getQueryData(varianceKey)).toEqual(varianceSentinel);
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.note).toBe('Ghi chú ban đầu');
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('draft');
        expect(getPagedTarget()?.note).toBe('Ghi chú ban đầu');
        expect(getArrayTarget()?.status).toBe('draft');
      },
    );

    // 2. Submit
    seedCaches('draft');
    await verifyOptimisticAndRollback(
      useSubmitPurchasePlan,
      vi.mocked(purchasePlansService.submit),
      PLAN_CODE,
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l1');
        expect(getPagedTarget()?.status).toBe('pending_l1');
        expect(getArrayTarget()?.status).toBe('pending_l1');
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('draft');
        expect(getPagedTarget()?.status).toBe('draft');
      },
    );

    // 3. Approve L1
    seedCaches('pending_l1');
    await verifyOptimisticAndRollback(
      useApprovePurchasePlanL1,
      vi.mocked(purchasePlansService.approveL1),
      PLAN_CODE,
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l2');
        expect(getPagedTarget()?.status).toBe('pending_l2');
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l1');
        expect(getPagedTarget()?.status).toBe('pending_l1');
      },
    );

    // 4. Approve L2
    seedCaches('pending_l2');
    await verifyOptimisticAndRollback(
      useApprovePurchasePlanL2,
      vi.mocked(purchasePlansService.approveL2),
      PLAN_CODE,
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('approved');
        expect(getPagedTarget()?.status).toBe('approved');
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l2');
        expect(getPagedTarget()?.status).toBe('pending_l2');
      },
    );

    // 5. Unapprove
    seedCaches('approved');
    await verifyOptimisticAndRollback(
      useUnapprovePurchasePlan,
      vi.mocked(purchasePlansService.unapprove),
      PLAN_CODE,
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('draft');
        expect(getPagedTarget()?.status).toBe('draft');
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('approved');
        expect(getPagedTarget()?.status).toBe('approved');
      },
    );

    // 6. Reject with reason
    seedCaches('pending_l1');
    await verifyOptimisticAndRollback(
      useRejectPurchasePlan,
      vi.mocked(purchasePlansService.reject),
      { code: PLAN_CODE, reason: 'Đơn giá vượt khung' },
      () => {
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.status).toBe('rejected');
        expect(detail?.rejectReason).toBe('Đơn giá vượt khung');
        expect(getPagedTarget()?.status).toBe('rejected');
        expect(getPagedTarget()?.rejectReason).toBe('Đơn giá vượt khung');
      },
      () => {
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.status).toBe('pending_l1');
        expect(detail?.rejectReason).toBeUndefined();
        expect(getPagedTarget()?.status).toBe('pending_l1');
      },
    );
  });

  it('optimistically removes deleted plan from paged & array list caches, preserves other items, and rolls back on error', async () => {
    const pagedListKey = [...queryKeys.purchasePlans.all, { page: 1 }] as const;
    const arrayListKey = [...queryKeys.purchasePlans.all, { kind: 'adhoc' }] as const;
    const target = makePlanSummary({ code: PLAN_CODE });
    const other = makePlanSummary({ code: OTHER_PLAN_CODE, kind: 'adhoc' });

    qc.setQueryData(pagedListKey, makePagedPlans([target, other]));
    qc.setQueryData(arrayListKey, [target, other]);

    await verifyOptimisticAndRollback(
      useDeletePurchasePlan,
      vi.mocked(purchasePlansService.delete),
      PLAN_CODE,
      () => {
        const paged = qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey);
        expect(paged?.items.map(i => i.code)).toEqual([OTHER_PLAN_CODE]);
        expect(paged?.totalCount).toBe(1);
        expect(qc.getQueryData<PurchasePlanApiDto[]>(arrayListKey)?.map(i => i.code)).toEqual([
          OTHER_PLAN_CODE,
        ]);
      },
      () => {
        const paged = qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey);
        expect(paged?.items.map(i => i.code)).toEqual([PLAN_CODE, OTHER_PLAN_CODE]);
        expect(paged?.totalCount).toBe(2);
        expect(qc.getQueryData<PurchasePlanApiDto[]>(arrayListKey)?.map(i => i.code)).toEqual([
          PLAN_CODE,
          OTHER_PLAN_CODE,
        ]);
      },
    );
  });

  it('optimistically updates plan revisions + detail summary and leaves non-matching plan caches intact', async () => {
    const detailKey = queryKeys.purchasePlans.detail(PLAN_CODE);
    const revKey = queryKeys.purchasePlans.revisions(PLAN_CODE);
    const otherRevKey = queryKeys.purchasePlans.revisions(OTHER_PLAN_CODE);
    const pagedListKey = [...queryKeys.purchasePlans.all, { page: 1 }] as const;

    const initialOtherRevs = makeRevisions(OTHER_PLAN_CODE);
    qc.setQueryData(detailKey, makePlanDetail({ currentRevisionNumber: 1, budgetTotal: 150_000_000 }));
    qc.setQueryData(pagedListKey, makePagedPlans([makePlanSummary({ currentRevisionNumber: 1 })]));
    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    qc.setQueryData(otherRevKey, initialOtherRevs);

    // 1. Update revision
    await verifyOptimisticAndRollback(
      useUpdatePurchasePlanRevision,
      vi.mocked(purchasePlansService.updateRevision),
      {
        code: PLAN_CODE,
        revisionId: 2,
        body: { reason: 'Lý do cập nhật', note: 'Ghi chú cập nhật', lines: [] },
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.reason).toBe('Lý do cập nhật');
        expect(rev2?.note).toBe('Ghi chú cập nhật');
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(otherRevKey)).toEqual(initialOtherRevs);
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.reason).toBe('Điều chỉnh khối lượng thép');
        expect(rev2?.note).toBe('Bản nháp');
      },
    );

    // 2. Submit revision
    await verifyOptimisticAndRollback(
      useSubmitPurchasePlanRevision,
      vi.mocked(purchasePlansService.submitRevision),
      { code: PLAN_CODE, revisionId: 2 },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('pending_l1');
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('draft');
      },
    );

    // 3. Approve L1 revision
    await verifyOptimisticAndRollback(
      useApproveL1PurchasePlanRevision,
      vi.mocked(purchasePlansService.approveRevisionL1),
      { code: PLAN_CODE, revisionId: 2 },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('pending_l2');
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('draft');
      },
    );

    // 4. Approve L2 revision (marks target approved + updates currentRevisionNumber & budgetTotal on plan detail & list)
    await verifyOptimisticAndRollback(
      useApproveL2PurchasePlanRevision,
      vi.mocked(purchasePlansService.approveRevisionL2),
      { code: PLAN_CODE, revisionId: 2 },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('approved');
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.currentRevisionNumber).toBe(2);
        expect(detail?.budgetTotal).toBe(180_000_000);
        const listItem = qc
          .getQueryData<PurchasePlanPagedApiDto>(pagedListKey)
          ?.items.find(i => i.code === PLAN_CODE);
        expect(listItem?.currentRevisionNumber).toBe(2);
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('draft');
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.currentRevisionNumber).toBe(1);
        expect(detail?.budgetTotal).toBe(150_000_000);
        const listItem = qc
          .getQueryData<PurchasePlanPagedApiDto>(pagedListKey)
          ?.items.find(i => i.code === PLAN_CODE);
        expect(listItem?.currentRevisionNumber).toBe(1);
      },
    );

    // 5. Reject revision
    await verifyOptimisticAndRollback(
      useRejectPurchasePlanRevision,
      vi.mocked(purchasePlansService.rejectRevision),
      { code: PLAN_CODE, revisionId: 2, reason: 'Chưa đủ báo giá' },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('rejected');
        expect(rev2?.rejectReason).toBe('Chưa đủ báo giá');
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('draft');
        expect(rev2?.rejectReason).toBeUndefined();
      },
    );

    // 6. Delete revision
    await verifyOptimisticAndRollback(
      useDeletePurchasePlanRevision,
      vi.mocked(purchasePlansService.deleteRevision),
      { code: PLAN_CODE, revisionId: 2 },
      () => {
        const revs = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey);
        expect(revs?.map(r => r.id)).toEqual([1]);
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(otherRevKey)).toEqual(initialOtherRevs);
      },
      () => {
        const revs = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey);
        expect(revs?.map(r => r.id)).toEqual([1, 2]);
      },
    );
  });

  it('optimistically inserts provisional plan on useCreatePurchasePlan, swaps on success, and rolls back on error', async () => {
    const planAllKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan', targetScope: 'project' }] as const;
    const planDraftKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan', status: 'draft' }] as const;
    const planApprovedKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan', status: 'approved' }] as const;
    const adhocKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'adhoc', targetScope: 'project' }] as const;
    const factoryKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan', targetScope: 'factory' }] as const;

    const existing = makePlanSummary();
    qc.setQueryData(planAllKey, makePagedPlans([existing]));
    qc.setQueryData(planDraftKey, makePagedPlans([existing]));
    qc.setQueryData(planApprovedKey, makePagedPlans([makePlanSummary({ code: 'KHMH-APP', status: 'approved' })]));
    qc.setQueryData(adhocKey, makePagedPlans([makePlanSummary({ code: OTHER_PLAN_CODE, kind: 'adhoc' })]));
    qc.setQueryData(factoryKey, makePagedPlans([makePlanSummary({ code: 'KHMH-FAC', targetScope: 'factory' })]));

    const createReq = {
      projectCode: 'DA-CRM2',
      targetScope: 'project',
      kind: 'plan',
      note: 'KHMH tạo mới',
      lines: [
        {
          materialCode: 'VT-THEP-H300',
          productName: 'Thép hình H300',
          unit: 'Cây',
          quantity: 10,
          budgetUnitPrice: 4_000_000,
          proposalUnitPrice: 3_800_000,
          selectedUnitPrice: 3_700_000,
        },
        {
          materialCode: 'VT-BULONG',
          productName: 'Bu lông M16',
          unit: 'Bộ',
          quantity: 20,
          budgetUnitPrice: 100_000,
          purchaseUnitPrice: 95_000,
        },
      ],
    };

    // 1. Success path: optimistic prepend -> swap with created + populate detail cache
    let resolveFn!: (v: PurchasePlanDetailApiDto) => void;
    vi.mocked(purchasePlansService.create).mockImplementation(
      () => new Promise(res => { resolveFn = res; }),
    );
    const createHook = renderHook(useCreatePurchasePlan);
    let createPromise!: Promise<PurchasePlanDetailApiDto>;
    await act(async () => {
      createPromise = createHook.current.mutateAsync(createReq);
    });

    const optAll = qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey);
    expect(optAll?.totalCount).toBe(2);
    expect(optAll?.items[0].code).toBe('Đang tạo…');
    expect(optAll?.items[0].budgetTotal).toBe(42_000_000);
    expect(optAll?.items[0].proposalTotal).toBe(38_000_000);
    expect(optAll?.items[0].purchaseTotal).toBe(38_900_000);
    expect(optAll?.items[0].lineCount).toBe(2);

    const optDraft = qc.getQueryData<PurchasePlanPagedApiDto>(planDraftKey);
    expect(optDraft?.totalCount).toBe(2);
    expect(optDraft?.items[0].code).toBe('Đang tạo…');

    // Non-matching caches are untouched
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(planApprovedKey)?.items.map(i => i.code)).toEqual(['KHMH-APP']);
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(adhocKey)?.items.map(i => i.code)).toEqual([OTHER_PLAN_CODE]);
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(factoryKey)?.items.map(i => i.code)).toEqual(['KHMH-FAC']);

    const serverCreated = makePlanDetail({
      code: 'KHMH-2026-888',
      budgetTotal: 42_000_000,
      proposalTotal: 38_000_000,
      purchaseTotal: 38_900_000,
      note: 'KHMH tạo mới',
    });
    await act(async () => {
      resolveFn(serverCreated);
      await createPromise;
    });

    expect(qc.getQueryData<PurchasePlanDetailApiDto>(queryKeys.purchasePlans.detail('KHMH-2026-888'))).toEqual(serverCreated);
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey)?.items[0].code).toBe('KHMH-2026-888');
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(planDraftKey)?.items[0].code).toBe('KHMH-2026-888');

    // 2. Rollback path
    qc.setQueryData(planAllKey, makePagedPlans([existing]));
    qc.setQueryData(planDraftKey, makePagedPlans([existing]));
    await verifyOptimisticAndRollback(
      useCreatePurchasePlan,
      vi.mocked(purchasePlansService.create),
      createReq,
      () => {
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey)?.items[0].code).toBe('Đang tạo…');
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey)?.totalCount).toBe(2);
      },
      () => {
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey)?.items.map(i => i.code)).toEqual([PLAN_CODE]);
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey)?.totalCount).toBe(1);
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planDraftKey)?.items.map(i => i.code)).toEqual([PLAN_CODE]);
      },
    );
  });

  it('optimistically inserts provisional plan on usePurchasePlanImportConfirm, swaps on success, and rolls back on error', async () => {
    const planListKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan', targetScope: 'project' }] as const;
    const adhocListKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'adhoc', targetScope: 'project' }] as const;
    const existing = makePlanSummary();
    qc.setQueryData(planListKey, makePagedPlans([existing]));
    qc.setQueryData(adhocListKey, makePagedPlans([makePlanSummary({ code: OTHER_PLAN_CODE, kind: 'adhoc' })]));

    const importReq = {
      projectCode: 'DA-CRM2',
      targetScope: 'project',
      note: 'Import từ Excel',
      lines: [
        {
          rowNumber: 1,
          lineNo: 1,
          lineType: 'material' as const,
          materialCode: 'VT-THEP-H300',
          productName: 'Thép H300',
          unit: 'Cây',
          quantity: 5,
          budgetUnitPrice: 2_000_000,
          budgetAmount: 10_000_000,
          proposalUnitPrice: 1_900_000,
          proposalAmount: 9_500_000,
          quotes: [],
          isValid: true,
        },
      ],
    };

    let resolveFn!: (v: PurchasePlanDetailApiDto) => void;
    vi.mocked(purchasePlansService.importConfirm).mockImplementation(
      () => new Promise(res => { resolveFn = res; }),
    );
    const importHook = renderHook(usePurchasePlanImportConfirm);
    let importPromise!: Promise<PurchasePlanDetailApiDto>;
    await act(async () => {
      importPromise = importHook.current.mutateAsync(importReq);
    });

    const optList = qc.getQueryData<PurchasePlanPagedApiDto>(planListKey);
    expect(optList?.totalCount).toBe(2);
    expect(optList?.items[0].code).toBe('Đang tạo…');
    expect(optList?.items[0].budgetTotal).toBe(10_000_000);
    expect(optList?.items[0].proposalTotal).toBe(9_500_000);
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(adhocListKey)?.items.map(i => i.code)).toEqual([OTHER_PLAN_CODE]);

    const serverCreated = makePlanDetail({ code: 'KHMH-2026-999', budgetTotal: 10_000_000 });
    await act(async () => {
      resolveFn(serverCreated);
      await importPromise;
    });
    expect(qc.getQueryData<PurchasePlanDetailApiDto>(queryKeys.purchasePlans.detail('KHMH-2026-999'))).toEqual(serverCreated);
    expect(qc.getQueryData<PurchasePlanPagedApiDto>(planListKey)?.items[0].code).toBe('KHMH-2026-999');

    qc.setQueryData(planListKey, makePagedPlans([existing]));
    await verifyOptimisticAndRollback(
      usePurchasePlanImportConfirm,
      vi.mocked(purchasePlansService.importConfirm),
      importReq,
      () => {
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planListKey)?.items[0].code).toBe('Đang tạo…');
      },
      () => {
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planListKey)?.items.map(i => i.code)).toEqual([PLAN_CODE]);
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planListKey)?.totalCount).toBe(1);
      },
    );
  });

  it('optimistically updates lines, totals, and lineCount on useUpdatePurchasePlan and rolls back on error', async () => {
    const detailKey = queryKeys.purchasePlans.detail(PLAN_CODE);
    const pagedListKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan' }] as const;
    const initialLine = {
      id: 501,
      lineNo: 1,
      lineType: 'material' as const,
      materialCode: 'VT-THEP-H300',
      productName: 'Thép hình H300',
      unit: 'Cây',
      quantity: 10,
      orderedQty: 2,
      receivedQty: 1,
      defectQty: 0,
      remainingOrderableQty: 8,
      factoryIssuedQty: 0,
      generalIssuedQty: 0,
      budgetUnitPrice: 4_000_000,
      budgetAmount: 40_000_000,
      quotes: [],
    };
    qc.setQueryData(
      detailKey,
      makePlanDetail({ budgetTotal: 40_000_000, proposalTotal: 0, purchaseTotal: 0, lines: [initialLine] }),
    );
    qc.setQueryData(
      pagedListKey,
      makePagedPlans([makePlanSummary({ budgetTotal: 40_000_000, proposalTotal: 0, purchaseTotal: 0 })]),
    );

    await verifyOptimisticAndRollback(
      useUpdatePurchasePlan,
      vi.mocked(purchasePlansService.update),
      {
        code: PLAN_CODE,
        body: {
          note: 'Cập nhật 2 dòng',
          lines: [
            {
              materialCode: 'VT-THEP-H300',
              productName: 'Thép hình H300',
              unit: 'Cây',
              quantity: 15,
              budgetUnitPrice: 4_000_000,
              proposalUnitPrice: 3_800_000,
            },
            {
              materialCode: 'VT-VAN',
              productName: 'Van DN100',
              unit: 'Cái',
              quantity: 5,
              budgetUnitPrice: 2_000_000,
              selectedUnitPrice: 1_900_000,
            },
          ],
        },
      },
      () => {
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.lines).toHaveLength(2);
        expect(detail?.lines[0].id).toBe(501);
        expect(detail?.lines[0].orderedQty).toBe(2);
        expect(detail?.lines[0].remainingOrderableQty).toBe(13);
        expect(detail?.lines[1].id).toBe(-2);
        expect(detail?.budgetTotal).toBe(70_000_000);
        expect(detail?.proposalTotal).toBe(57_000_000);
        expect(detail?.purchaseTotal).toBe(9_500_000);
        expect(detail?.lineCount).toBe(2);

        const listItem = qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey)?.items[0];
        expect(listItem?.budgetTotal).toBe(70_000_000);
        expect(listItem?.proposalTotal).toBe(57_000_000);
        expect(listItem?.purchaseTotal).toBe(9_500_000);
        expect(listItem?.lineCount).toBe(2);
      },
      () => {
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.lines).toHaveLength(1);
        expect(detail?.budgetTotal).toBe(40_000_000);
        const listItem = qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey)?.items[0];
        expect(listItem?.budgetTotal).toBe(40_000_000);
      },
    );
  });

  it('optimistically appends draft revision on useCreatePurchasePlanRevision, swaps on success, and rolls back on error', async () => {
    const detailKey = queryKeys.purchasePlans.detail(PLAN_CODE);
    const revKey = queryKeys.purchasePlans.revisions(PLAN_CODE);
    qc.setQueryData(detailKey, makePlanDetail({ currentRevisionNumber: 1, budgetTotal: 150_000_000 }));
    qc.setQueryData(revKey, [makeRevisions(PLAN_CODE)[0]]);

    let resolveFn!: (v: PurchasePlanRevisionApiDto) => void;
    vi.mocked(purchasePlansService.createRevision).mockImplementation(
      () => new Promise(res => { resolveFn = res; }),
    );
    const createRevHook = renderHook(useCreatePurchasePlanRevision);
    let promise!: Promise<PurchasePlanRevisionApiDto>;
    await act(async () => {
      promise = createRevHook.current.mutateAsync({
        code: PLAN_CODE,
        body: { reason: 'Tạo bản điều chỉnh mới' },
      });
    });

    const optimisticRevs = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey);
    expect(optimisticRevs).toHaveLength(2);
    expect(optimisticRevs?.[1].id).toBeLessThan(0);
    expect(optimisticRevs?.[1].revisionNumber).toBe(2);
    expect(optimisticRevs?.[1].status).toBe('draft');
    expect(optimisticRevs?.[1].reason).toBe('Tạo bản điều chỉnh mới');

    const serverCreatedRev: PurchasePlanRevisionApiDto = {
      ...makeRevisions(PLAN_CODE)[1],
      id: 42,
      reason: 'Tạo bản điều chỉnh mới',
    };
    await act(async () => {
      resolveFn(serverCreatedRev);
      await promise;
    });

    const finalRevs = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey);
    expect(finalRevs).toHaveLength(2);
    expect(finalRevs?.[1].id).toBe(42);

    // Rollback on error
    qc.setQueryData(revKey, [makeRevisions(PLAN_CODE)[0]]);
    await verifyOptimisticAndRollback(
      useCreatePurchasePlanRevision,
      vi.mocked(purchasePlansService.createRevision),
      { code: PLAN_CODE, body: { reason: 'Lỗi' } },
      () => {
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)).toHaveLength(2);
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.[1].id).toBeLessThan(0);
      },
      () => {
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)).toHaveLength(1);
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.[0].id).toBe(1);
      },
    );
  });

  it('optimistically updates revision lines and budgetTotal on useUpdatePurchasePlanRevision and rolls back on error', async () => {
    const revKey = queryKeys.purchasePlans.revisions(PLAN_CODE);
    qc.setQueryData(revKey, [
      {
        ...makeRevisions(PLAN_CODE)[1],
        lines: [
          {
            planLineId: 101,
            lineNo: 1,
            lineType: 'material',
            materialCode: 'VT-THEP-I300',
            productName: 'Thép I300',
            unit: 'Cây',
            quantity: 10,
            budgetUnitPrice: 5_000_000,
            budgetAmount: 50_000_000,
            orderedQty: 4,
            receivedQty: 2,
            defectQty: 0,
            factoryIssuedQty: 1,
            generalIssuedQty: 0,
          },
        ],
        budgetTotal: 50_000_000,
      },
    ]);

    await verifyOptimisticAndRollback(
      useUpdatePurchasePlanRevision,
      vi.mocked(purchasePlansService.updateRevision),
      {
        code: PLAN_CODE,
        revisionId: 2,
        body: {
          reason: 'Tăng SL thép',
          note: 'Đợt 2',
          lines: [
            {
              planLineId: 101,
              materialCode: 'VT-THEP-I300',
              productName: 'Thép I300',
              unit: 'Cây',
              quantity: 15,
              kgPerUnit: 2,
              budgetUnitPrice: 5_000_000,
            },
          ],
        },
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.budgetTotal).toBe(150_000_000);
        expect(rev2?.lines).toHaveLength(1);
        expect(rev2?.lines[0].quantity).toBe(15);
        expect(rev2?.lines[0].orderedQty).toBe(4);
        expect(rev2?.lines[0].factoryIssuedQty).toBe(1);
      },
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.budgetTotal).toBe(50_000_000);
        expect(rev2?.lines[0].quantity).toBe(10);
      },
    );
  });
});
