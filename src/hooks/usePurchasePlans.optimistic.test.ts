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

describe('usePurchasePlans server-confirmed mutations', () => {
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

  it('keeps plan detail and list caches untouched while workflow/edit mutations are pending or failed, updating only after HTTP 200', async () => {
    const detailKey = queryKeys.purchasePlans.detail(PLAN_CODE);
    const otherDetailKey = queryKeys.purchasePlans.detail(OTHER_PLAN_CODE);
    const pagedListKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan' }] as const;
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
    };

    // 1. Update
    seedCaches('draft');
    await verifyServerConfirmed(
      useUpdatePurchasePlan,
      vi.mocked(purchasePlansService.update),
      { code: PLAN_CODE, body: { note: 'Ghi chú mới', status: 'closed' } },
      makePlanDetail({ note: 'Ghi chú mới', status: 'closed' }),
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('draft');
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.note).toBe('Ghi chú ban đầu');
        expect(qc.getQueryData(varianceKey)).toEqual(varianceSentinel);
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('closed');
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.note).toBe('Ghi chú mới');
      },
    );

    // 2. Submit
    seedCaches('draft');
    await verifyServerConfirmed(
      useSubmitPurchasePlan,
      vi.mocked(purchasePlansService.submit),
      PLAN_CODE,
      makePlanDetail({ status: 'pending_l1' }),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('draft'),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l1'),
    );

    // 3. Approve L1
    seedCaches('pending_l1');
    await verifyServerConfirmed(
      useApprovePurchasePlanL1,
      vi.mocked(purchasePlansService.approveL1),
      PLAN_CODE,
      makePlanDetail({ status: 'pending_l2' }),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l1'),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l2'),
    );

    // 4. Approve L2
    seedCaches('pending_l2');
    await verifyServerConfirmed(
      useApprovePurchasePlanL2,
      vi.mocked(purchasePlansService.approveL2),
      PLAN_CODE,
      makePlanDetail({ status: 'approved' }),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l2'),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('approved'),
    );

    // 5. Unapprove
    seedCaches('approved');
    await verifyServerConfirmed(
      useUnapprovePurchasePlan,
      vi.mocked(purchasePlansService.unapprove),
      PLAN_CODE,
      makePlanDetail({ status: 'draft' }),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('approved'),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('draft'),
    );

    // 6. Reject
    seedCaches('pending_l1');
    await verifyServerConfirmed(
      useRejectPurchasePlan,
      vi.mocked(purchasePlansService.reject),
      { code: PLAN_CODE, reason: 'Đơn giá vượt khung' },
      makePlanDetail({ status: 'rejected', rejectReason: 'Đơn giá vượt khung' }),
      () => expect(qc.getQueryData<PurchasePlanDetailApiDto>(detailKey)?.status).toBe('pending_l1'),
      () => {
        const detail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
        expect(detail?.status).toBe('rejected');
        expect(detail?.rejectReason).toBe('Đơn giá vượt khung');
      },
    );
  });

  it('keeps deleted plan in list cache while pending and on error, invalidating non-deleted list only after resolve', async () => {
    const pagedListKey = [...queryKeys.purchasePlans.all, { page: 1 }] as const;
    const target = makePlanSummary({ code: PLAN_CODE });
    const other = makePlanSummary({ code: OTHER_PLAN_CODE, kind: 'adhoc' });
    qc.setQueryData(pagedListKey, makePagedPlans([target, other]));

    await verifyServerConfirmed(
      useDeletePurchasePlan,
      vi.mocked(purchasePlansService.delete),
      PLAN_CODE,
      undefined,
      () => {
        const paged = qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey);
        expect(paged?.items.map(i => i.code)).toEqual([PLAN_CODE, OTHER_PLAN_CODE]);
        expect(paged?.totalCount).toBe(2);
      },
      () => {
        const paged = qc.getQueryData<PurchasePlanPagedApiDto>(pagedListKey);
        expect(paged?.items.map(i => i.code)).toEqual([PLAN_CODE, OTHER_PLAN_CODE]);
      },
    );
  });

  it('keeps plan revisions unchanged while pending and on error, updating only after HTTP 200', async () => {
    const revKey = queryKeys.purchasePlans.revisions(PLAN_CODE);
    const otherRevKey = queryKeys.purchasePlans.revisions(OTHER_PLAN_CODE);
    const initialOtherRevs = makeRevisions(OTHER_PLAN_CODE);
    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    qc.setQueryData(otherRevKey, initialOtherRevs);

    await verifyServerConfirmed(
      useUpdatePurchasePlanRevision,
      vi.mocked(purchasePlansService.updateRevision),
      {
        code: PLAN_CODE,
        revisionId: 2,
        body: { reason: 'Lý do cập nhật', note: 'Ghi chú cập nhật', lines: [] },
      },
      { ...makeRevisions(PLAN_CODE)[1], reason: 'Lý do cập nhật', note: 'Ghi chú cập nhật' },
      () => {
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.reason).toBe(
          'Điều chỉnh khối lượng thép',
        );
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(otherRevKey)).toEqual(initialOtherRevs);
      },
      () => {
        expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.reason).toBe(
          'Lý do cập nhật',
        );
      },
    );

    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    await verifyServerConfirmed(
      useSubmitPurchasePlanRevision,
      vi.mocked(purchasePlansService.submitRevision),
      { code: PLAN_CODE, revisionId: 2 },
      { ...makeRevisions(PLAN_CODE)[1], status: 'pending_l1' },
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('pending_l1'),
    );

    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    await verifyServerConfirmed(
      useApproveL1PurchasePlanRevision,
      vi.mocked(purchasePlansService.approveRevisionL1),
      { code: PLAN_CODE, revisionId: 2 },
      { ...makeRevisions(PLAN_CODE)[1], status: 'pending_l2' },
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('pending_l2'),
    );

    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    await verifyServerConfirmed(
      useApproveL2PurchasePlanRevision,
      vi.mocked(purchasePlansService.approveRevisionL2),
      { code: PLAN_CODE, revisionId: 2 },
      { ...makeRevisions(PLAN_CODE)[1], status: 'approved' },
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('approved'),
    );

    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    await verifyServerConfirmed(
      useRejectPurchasePlanRevision,
      vi.mocked(purchasePlansService.rejectRevision),
      { code: PLAN_CODE, revisionId: 2, reason: 'Chưa đủ báo giá' },
      { ...makeRevisions(PLAN_CODE)[1], status: 'rejected', rejectReason: 'Chưa đủ báo giá' },
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2)?.status).toBe('draft'),
      () => {
        const rev2 = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.find(r => r.id === 2);
        expect(rev2?.status).toBe('rejected');
        expect(rev2?.rejectReason).toBe('Chưa đủ báo giá');
      },
    );

    qc.setQueryData(revKey, makeRevisions(PLAN_CODE));
    await verifyServerConfirmed(
      useDeletePurchasePlanRevision,
      vi.mocked(purchasePlansService.deleteRevision),
      { code: PLAN_CODE, revisionId: 2 },
      undefined,
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey)?.map(r => r.id)).toEqual([1, 2]),
      () => expect(qc.getQueryData<PurchasePlanRevisionApiDto[]>(otherRevKey)).toEqual(initialOtherRevs),
    );
  });

  it('does NOT insert provisional Đang tạo… plan on useCreatePurchasePlan or usePurchasePlanImportConfirm', async () => {
    const planAllKey = [...queryKeys.purchasePlans.all, { page: 1, kind: 'plan', targetScope: 'project' }] as const;
    const existing = makePlanSummary();
    qc.setQueryData(planAllKey, makePagedPlans([existing]));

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
        },
      ],
    };
    const serverCreated = makePlanDetail({ code: 'KHMH-2026-888', budgetTotal: 40_000_000 });

    await verifyServerConfirmed(
      useCreatePurchasePlan,
      vi.mocked(purchasePlansService.create),
      createReq,
      serverCreated,
      () => {
        const list = qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey);
        expect(list?.items.map(i => i.code)).toEqual([PLAN_CODE]);
        expect(list?.totalCount).toBe(1);
        expect(qc.getQueryData(queryKeys.purchasePlans.detail('KHMH-2026-888'))).toBeUndefined();
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(queryKeys.purchasePlans.detail('KHMH-2026-888'))).toEqual(
          serverCreated,
        );
      },
    );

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
          quotes: [],
          isValid: true,
        },
      ],
    };
    const importCreated = makePlanDetail({ code: 'KHMH-2026-999', budgetTotal: 10_000_000 });
    await verifyServerConfirmed(
      usePurchasePlanImportConfirm,
      vi.mocked(purchasePlansService.importConfirm),
      importReq,
      importCreated,
      () => {
        expect(qc.getQueryData<PurchasePlanPagedApiDto>(planAllKey)?.items.map(i => i.code)).toEqual([PLAN_CODE]);
        expect(qc.getQueryData(queryKeys.purchasePlans.detail('KHMH-2026-999'))).toBeUndefined();
      },
      () => {
        expect(qc.getQueryData<PurchasePlanDetailApiDto>(queryKeys.purchasePlans.detail('KHMH-2026-999'))).toEqual(
          importCreated,
        );
      },
    );
  });

  it('does NOT insert provisional negative-id revision on useCreatePurchasePlanRevision', async () => {
    const revKey = queryKeys.purchasePlans.revisions(PLAN_CODE);
    qc.setQueryData(revKey, [makeRevisions(PLAN_CODE)[0]]);

    const serverCreatedRev: PurchasePlanRevisionApiDto = {
      ...makeRevisions(PLAN_CODE)[1],
      id: 42,
      reason: 'Tạo bản điều chỉnh mới',
    };

    await verifyServerConfirmed(
      useCreatePurchasePlanRevision,
      vi.mocked(purchasePlansService.createRevision),
      { code: PLAN_CODE, body: { reason: 'Tạo bản điều chỉnh mới' } },
      serverCreatedRev,
      () => {
        const revs = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey);
        expect(revs).toHaveLength(1);
        expect(revs?.[0].id).toBe(1);
      },
      () => {
        const revs = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revKey);
        expect(revs).toHaveLength(2);
        expect(revs?.[1].id).toBe(42);
      },
    );
  });
});
