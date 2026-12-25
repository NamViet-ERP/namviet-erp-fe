import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defectsService } from '../services/defectsService';
import { exportReturnsService } from '../services/exportReturnsService';
import { materialsService } from '../services/materialsService';
import { queryKeys } from '../services/queryKeys';
import { stocktakesService } from '../services/stocktakesService';
import { transfersService } from '../services/transfersService';
import type { ExportReturn, ExportReturnableExport, Stocktake, Transfer } from '../types';
import type {
  PoDefectEligiblePurchaseOrderApiDto,
  PurchaseDefectApiDto,
} from '../types/api/poDefectApi';
import type { MaterialApiDto, PagedApiResult } from '../types/wms';
import {
  useApproveDefect,
  useCancelDefect,
  useDeleteDefect,
  useSubmitDefect,
  useUnapproveDefect,
  useUpdateDefectItems,
  useUpdateDefectProcessing,
} from './useDefects';
import {
  useApproveExportReturn,
  useSubmitExportReturn,
  useUnapproveExportReturn,
  useUpdateExportReturn,
} from './useExportReturns';
import { useDiscontinueMaterial, useMaterials, useReactivateMaterial } from './useMaterials';
import {
  useApproveStocktake,
  useUnapproveStocktake,
  useUpdateStocktake,
} from './useStocktakes';
import {
  useApproveTransfer,
  useSubmitTransfer,
  useTransfers,
  useUnapproveTransfer,
  useUpdateTransfer,
} from './useTransfers';

vi.mock('../services/transfersService', () => ({
  transfersService: {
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

vi.mock('../services/exportReturnsService', () => ({
  exportReturnsService: {
    list: vi.fn(),
    getById: vi.fn(),
    listReturnableExports: vi.fn(),
    getReturnableLines: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    submit: vi.fn(),
  },
}));

vi.mock('../services/stocktakesService', () => ({
  stocktakesService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/defectsService', () => ({
  defectsService: {
    list: vi.fn(),
    getById: vi.fn(),
    listEligiblePurchaseOrders: vi.fn(),
    previewFromPo: vi.fn(),
    createFromPo: vi.fn(),
    previewFromStock: vi.fn(),
    createFromStock: vi.fn(),
    submit: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    updateProcessing: vi.fn(),
    updateItems: vi.fn(),
    cancel: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/materialsService', () => ({
  materialsService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    discontinue: vi.fn(),
    reactivate: vi.fn(),
  },
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeTransfer(overrides: Partial<Transfer> = {}): Transfer {
  return {
    id: 'tf-1',
    voucherCode: 'CK-2026-001',
    date: '20/12/2026',
    fromWarehouseId: 'WH-CRM2',
    fromWarehouseName: 'Kho Cầu Rạch Miễu 2',
    toWarehouseId: 'wh-general',
    toWarehouseName: 'Kho tồn',
    project: 'DA-CRM2',
    items: [
      { productId: 'VT-THEP-01', sku: 'VT-THEP-01', name: 'Thép hình H300', qty: 10, unit: 'Cây' },
    ],
    status: 'draft',
    createdBy: 'Nguyễn Văn A',
    note: 'Chuyển kho ban đầu',
    ...overrides,
  };
}

function makeExportReturn(overrides: Partial<ExportReturn> = {}): ExportReturn {
  return {
    id: 'er-1',
    voucherCode: 'HT-2026-001',
    date: '20/12/2026',
    sourceExportId: 'exp-1',
    sourceExportCode: 'XK-2026-001',
    project: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    items: [
      { productId: 'VT-THEP-01', sku: 'VT-THEP-01', name: 'Thép hình H300', qty: 4, unit: 'Cây' },
    ],
    status: 'draft',
    createdBy: 'Trần Văn B',
    note: 'Hoàn trả ban đầu',
    ...overrides,
  };
}

function makeStocktake(overrides: Partial<Stocktake> = {}): Stocktake {
  return {
    id: 'st-1',
    voucherCode: 'KK-2026-001',
    date: '20/12/2026',
    createdBy: 'Lê Thị C',
    status: 'pending',
    warehouseId: 'DA-CRM2',
    warehouseName: 'Cầu Rạch Miễu 2',
    condition: 'counting',
    isFrozen: true,
    note: 'Kiểm kê định kỳ',
    items: [
      { productId: 'VT-THEP-01', sku: 'VT-THEP-01', name: 'Thép hình H300', systemQty: 20, actualQty: 18, diff: -2 },
    ],
    ...overrides,
  };
}

function makeDefect(overrides: Partial<PurchaseDefectApiDto> = {}): PurchaseDefectApiDto {
  return {
    id: 'def-uuid-1',
    ticketCode: 'HL-2026-001',
    sourceType: 'po',
    poCode: 'PO-2026-001',
    planCode: 'KHMH-2026-001',
    projectCode: 'DA-CRM2',
    supplierName: 'Công ty Thép Hòa Phát',
    status: 'draft',
    processingPhase: 'draft',
    reason: 'Cong vênh',
    note: 'Ghi chú lỗi',
    causeSource: null,
    supplierFeedback: null,
    handlingMethod: null,
    createdByName: 'Nguyễn Văn A',
    createdAt: '2026-12-20T08:00:00Z',
    approvedByName: null,
    approvedAt: null,
    processedByName: null,
    processedAt: null,
    items: [
      { id: 101, poItemId: 501, materialCode: 'VT-THEP-01', name: 'Thép hình H300', unit: 'Cây', quantity: 5 },
    ],
    attachments: [],
    importTicketCode: null,
    ...overrides,
  };
}

function makeMaterial(overrides: Partial<MaterialApiDto> = {}): MaterialApiDto {
  return {
    materialCode: 'VT-THEP-01',
    materialName: 'Thép hình H300',
    categoryId: 1,
    isConsumable: false,
    unit: 'Cây',
    isActive: true,
    categoryPath: {
      danhMuc: 'Thép kết cấu',
      nhomVatTu: 'Thép hình',
      loaiVatTu: 'H300',
      phanLoai: null,
      kieu: null,
    },
    ...overrides,
  };
}

describe('Warehouse voucher hooks optimistic UI, cache safety, rollback & keepPreviousData', () => {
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

  async function verifyOptimisticAndRollback<TVars, TResult>(
    useHookFn: () => { mutateAsync: (vars: TVars) => Promise<TResult> },
    mockFn: { mockReturnValueOnce: (p: Promise<TResult>) => unknown },
    vars: TVars,
    assertOptimistic: () => void,
    assertRolledBack: () => void,
  ) {
    const def = deferred<TResult>();
    mockFn.mockReturnValueOnce(def.promise);
    const hook = renderHook(useHookFn);

    let promise!: Promise<TResult>;
    await act(async () => {
      promise = hook.current.mutateAsync(vars);
    });

    assertOptimistic();

    await act(async () => {
      def.reject(new Error('Network error'));
      await expect(promise).rejects.toThrow('Network error');
    });

    assertRolledBack();
  }

  it('useTransfers: optimistic submit, approve, unapprove, update and rollback on error', async () => {
    const listKey = [...queryKeys.transfers.all, '', ''] as const;
    const detailKey = queryKeys.transfers.detail('tf-1');

    const seed = (overrides: Partial<Transfer>) => {
      const t = makeTransfer(overrides);
      client.setQueryData(listKey, [t]);
      client.setQueryData(detailKey, t);
      return t;
    };

    seed({ status: 'draft' });
    await verifyOptimisticAndRollback(
      useSubmitTransfer,
      vi.mocked(transfersService.submit),
      'tf-1',
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]?.status).toBe('pending');
        expect(client.getQueryData<Transfer>(detailKey)?.status).toBe('pending');
      },
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]?.status).toBe('draft');
        expect(client.getQueryData<Transfer>(detailKey)?.status).toBe('draft');
      },
    );

    seed({ status: 'pending' });
    await verifyOptimisticAndRollback(
      useApproveTransfer,
      vi.mocked(transfersService.approve),
      'tf-1',
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]?.status).toBe('approved');
        expect(client.getQueryData<Transfer>(detailKey)?.status).toBe('approved');
      },
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]?.status).toBe('pending');
        expect(client.getQueryData<Transfer>(detailKey)?.status).toBe('pending');
      },
    );

    seed({ status: 'approved', approvedBy: 'Trần Thủ Kho', approvedAt: '2026-12-20T09:00:00Z' });
    await verifyOptimisticAndRollback(
      useUnapproveTransfer,
      vi.mocked(transfersService.unapprove),
      'tf-1',
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]).toMatchObject({
          status: 'pending',
          approvedBy: '',
          approvedAt: undefined,
        });
        expect(client.getQueryData<Transfer>(detailKey)?.status).toBe('pending');
      },
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]).toMatchObject({
          status: 'approved',
          approvedBy: 'Trần Thủ Kho',
        });
      },
    );

    const initial = seed({ status: 'draft', note: 'Ghi chú cũ', exportPurpose: 'che_tao' });
    await verifyOptimisticAndRollback(
      useUpdateTransfer,
      vi.mocked(transfersService.update),
      {
        id: 'tf-1',
        dto: { note: 'Ghi chú mới', exportPurpose: 'lap_dat', toProject: 'DA-VSIP3' },
      },
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]).toMatchObject({
          note: 'Ghi chú mới',
          exportPurpose: 'lap_dat',
          toProject: 'DA-VSIP3',
          project: 'DA-CRM2',
        });
        expect(client.getQueryData<Transfer>(detailKey)?.note).toBe('Ghi chú mới');
      },
      () => {
        expect(client.getQueryData<Transfer[]>(listKey)?.[0]).toEqual(initial);
        expect(client.getQueryData<Transfer>(detailKey)).toEqual(initial);
      },
    );
  });

  it('useExportReturns: optimistic submit, approve, unapprove, update and NEVER corrupts returnable subqueries', async () => {
    const listKey = [...queryKeys.exportReturns.all, '', ''] as const;
    const detailKey = queryKeys.exportReturns.detail('er-1');
    const returnableExportsKey = queryKeys.exportReturns.returnableExports('DA-CRM2');
    const returnableExportsData: ExportReturnableExport[] = [
      {
        id: 'er-1',
        voucherCode: 'XK-2026-001',
        date: '19/12/2026',
        status: 'approved',
        returnableLineCount: 2,
        totalRemainingQty: 15,
      },
    ];
    client.setQueryData(returnableExportsKey, returnableExportsData);

    const seed = (overrides: Partial<ExportReturn>) => {
      const r = makeExportReturn(overrides);
      client.setQueryData(listKey, [r]);
      client.setQueryData(detailKey, r);
      return r;
    };

    seed({ status: 'draft' });
    await verifyOptimisticAndRollback(
      useSubmitExportReturn,
      vi.mocked(exportReturnsService.submit),
      'er-1',
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]?.status).toBe('pending');
        expect(client.getQueryData<ExportReturn>(detailKey)?.status).toBe('pending');
        // Array query under ['exportReturns', 'returnable', ...] MUST NOT be mutated even with matching id!
        expect(client.getQueryData(returnableExportsKey)).toEqual(returnableExportsData);
      },
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]?.status).toBe('draft');
        expect(client.getQueryData(returnableExportsKey)).toEqual(returnableExportsData);
      },
    );

    seed({ status: 'pending' });
    await verifyOptimisticAndRollback(
      useApproveExportReturn,
      vi.mocked(exportReturnsService.approve),
      'er-1',
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]?.status).toBe('approved');
        expect(client.getQueryData(returnableExportsKey)).toEqual(returnableExportsData);
      },
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]?.status).toBe('pending');
      },
    );

    seed({ status: 'approved', approvedBy: 'Trần Thủ Kho', approvedAt: '2026-12-20T09:00:00Z' });
    await verifyOptimisticAndRollback(
      useUnapproveExportReturn,
      vi.mocked(exportReturnsService.unapprove),
      'er-1',
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]).toMatchObject({
          status: 'pending',
          approvedBy: '',
          approvedAt: undefined,
        });
        expect(client.getQueryData(returnableExportsKey)).toEqual(returnableExportsData);
      },
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]?.approvedBy).toBe('Trần Thủ Kho');
      },
    );

    const initial = seed({ status: 'draft', note: 'Ghi chú hoàn trả cũ' });
    await verifyOptimisticAndRollback(
      useUpdateExportReturn,
      vi.mocked(exportReturnsService.update),
      {
        id: 'er-1',
        dto: {
          voucherCode: 'HT-2026-001',
          date: '20/12/2026',
          sourceExportId: 'exp-1',
          project: 'DA-CRM2',
          items: initial.items,
          status: 'draft',
          note: 'Cập nhật ghi chú hoàn trả',
        },
      },
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]?.note).toBe('Cập nhật ghi chú hoàn trả');
        expect(client.getQueryData<ExportReturn>(detailKey)?.note).toBe('Cập nhật ghi chú hoàn trả');
        expect(client.getQueryData(returnableExportsKey)).toEqual(returnableExportsData);
      },
      () => {
        expect(client.getQueryData<ExportReturn[]>(listKey)?.[0]).toEqual(initial);
      },
    );
  });

  it('useStocktakes: optimistic approve, unapprove, update (isFrozen & cancel) and rollback on error', async () => {
    const listKey = queryKeys.stocktakes.all;
    const detailKey = queryKeys.stocktakes.detail('st-1');

    const seed = (overrides: Partial<Stocktake>) => {
      const s = makeStocktake(overrides);
      client.setQueryData(listKey, [s]);
      client.setQueryData(detailKey, s);
      return s;
    };

    seed({ status: 'pending', isFrozen: true });
    await verifyOptimisticAndRollback(
      useApproveStocktake,
      vi.mocked(stocktakesService.approve),
      'st-1',
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]).toMatchObject({
          status: 'approved',
          isFrozen: false,
        });
        expect(client.getQueryData<Stocktake>(detailKey)).toMatchObject({
          status: 'approved',
          isFrozen: false,
        });
      },
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]).toMatchObject({
          status: 'pending',
          isFrozen: true,
        });
      },
    );

    seed({ status: 'approved', isFrozen: false });
    await verifyOptimisticAndRollback(
      useUnapproveStocktake,
      vi.mocked(stocktakesService.unapprove),
      'st-1',
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]?.status).toBe('pending');
        expect(client.getQueryData<Stocktake>(detailKey)?.status).toBe('pending');
      },
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]?.status).toBe('approved');
      },
    );

    seed({ status: 'pending', isFrozen: true, note: 'Ban đầu' });
    await verifyOptimisticAndRollback(
      useUpdateStocktake,
      vi.mocked(stocktakesService.update),
      { id: 'st-1', dto: { isFrozen: false } },
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]).toMatchObject({
          isFrozen: false,
          status: 'pending',
          note: 'Ban đầu',
        });
      },
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]?.isFrozen).toBe(true);
      },
    );

    await verifyOptimisticAndRollback(
      useUpdateStocktake,
      vi.mocked(stocktakesService.update),
      { id: 'st-1', dto: { status: 'cancelled', isFrozen: false } },
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]).toMatchObject({
          status: 'cancelled',
          isFrozen: false,
        });
      },
      () => {
        expect(client.getQueryData<Stocktake[]>(listKey)?.[0]).toMatchObject({
          status: 'pending',
          isFrozen: true,
        });
      },
    );
  });

  it('useDefects: optimistic workflow, processingPhase transition, items, delete & leaves eligiblePos intact', async () => {
    const listKey = queryKeys.defects.all;
    const detailKey = queryKeys.defects.detail('HL-2026-001');
    const eligiblePosKey = queryKeys.defects.eligiblePos;
    const eligiblePosPayload = [
      {
        id: 'HL-2026-001',
        poCode: 'PO-2026-001',
        planCode: 'KHMH-2026-001',
        projectCode: 'DA-CRM2',
        supplierName: 'Công ty Thép Hòa Phát',
        receivedLineCount: 1,
        remainingDefectableQty: 5,
      } as unknown as PoDefectEligiblePurchaseOrderApiDto,
    ];
    client.setQueryData(eligiblePosKey, eligiblePosPayload);

    const seed = (overrides: Partial<PurchaseDefectApiDto>) => {
      const d = makeDefect(overrides);
      client.setQueryData(listKey, [d]);
      client.setQueryData(detailKey, d);
      return d;
    };

    // Submit by ticketCode
    seed({ status: 'draft', processingPhase: 'draft' });
    await verifyOptimisticAndRollback(
      useSubmitDefect,
      vi.mocked(defectsService.submit),
      'HL-2026-001',
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]).toMatchObject({
          status: 'pending',
          processingPhase: 'pending',
        });
        expect(client.getQueryData<PurchaseDefectApiDto>(detailKey)?.processingPhase).toBe('pending');
        expect(client.getQueryData(eligiblePosKey)).toEqual(eligiblePosPayload);
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.status).toBe('draft');
      },
    );

    // Approve by ticketCode
    seed({ status: 'pending', processingPhase: 'pending' });
    await verifyOptimisticAndRollback(
      useApproveDefect,
      vi.mocked(defectsService.approve),
      'HL-2026-001',
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]).toMatchObject({
          status: 'approved',
          processingPhase: 'approved',
        });
        expect(client.getQueryData(eligiblePosKey)).toEqual(eligiblePosPayload);
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.status).toBe('pending');
      },
    );

    // Unapprove
    seed({
      status: 'approved',
      processingPhase: 'approved',
      approvedByName: 'Trần Thủ Kho',
      approvedAt: '2026-12-20T10:00:00Z',
    });
    await verifyOptimisticAndRollback(
      useUnapproveDefect,
      vi.mocked(defectsService.unapprove),
      'HL-2026-001',
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]).toMatchObject({
          status: 'pending',
          processingPhase: 'pending',
          approvedByName: null,
          approvedAt: null,
        });
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.approvedByName).toBe('Trần Thủ Kho');
      },
    );

    // Cancel
    seed({ status: 'pending', processingPhase: 'pending' });
    await verifyOptimisticAndRollback(
      useCancelDefect,
      vi.mocked(defectsService.cancel),
      'HL-2026-001',
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]).toMatchObject({
          status: 'rejected',
          processingPhase: 'rejected',
        });
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.status).toBe('pending');
      },
    );

    // UpdateProcessing: approved -> processing (1 field) -> processed (3 fields) + rollback
    seed({ status: 'approved', processingPhase: 'approved' });
    await verifyOptimisticAndRollback(
      useUpdateDefectProcessing,
      vi.mocked(defectsService.updateProcessing),
      {
        id: 'HL-2026-001',
        request: { causeSource: 'supplier', supplierFeedback: '', handlingMethod: null },
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]).toMatchObject({
          causeSource: 'supplier',
          processingPhase: 'processing',
        });
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.processingPhase).toBe('approved');
      },
    );

    await verifyOptimisticAndRollback(
      useUpdateDefectProcessing,
      vi.mocked(defectsService.updateProcessing),
      {
        id: 'HL-2026-001',
        request: {
          causeSource: 'supplier',
          supplierFeedback: 'NCC đồng ý đổi hàng',
          handlingMethod: 'replace',
        },
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]).toMatchObject({
          causeSource: 'supplier',
          supplierFeedback: 'NCC đồng ý đổi hàng',
          handlingMethod: 'replace',
          processingPhase: 'processed',
        });
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.processingPhase).toBe('approved');
      },
    );

    // UpdateItems
    seed({ status: 'draft', processingPhase: 'draft' });
    await verifyOptimisticAndRollback(
      useUpdateDefectItems,
      vi.mocked(defectsService.updateItems),
      {
        id: 'HL-2026-001',
        request: { items: [{ id: 101, quantity: 3 }] },
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.items[0]?.quantity).toBe(3);
        expect(client.getQueryData<PurchaseDefectApiDto>(detailKey)?.items[0]?.quantity).toBe(3);
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.[0]?.items[0]?.quantity).toBe(5);
      },
    );

    // Delete
    const d1 = makeDefect({ ticketCode: 'HL-2026-001', status: 'draft' });
    const d2 = makeDefect({ id: 'def-uuid-2', ticketCode: 'HL-2026-002', status: 'pending' });
    client.setQueryData(listKey, [d1, d2]);
    await verifyOptimisticAndRollback(
      useDeleteDefect,
      vi.mocked(defectsService.remove),
      'HL-2026-001',
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.map(d => d.ticketCode)).toEqual([
          'HL-2026-002',
        ]);
        expect(client.getQueryData(eligiblePosKey)).toEqual(eligiblePosPayload);
      },
      () => {
        expect(client.getQueryData<PurchaseDefectApiDto[]>(listKey)?.map(d => d.ticketCode)).toEqual([
          'HL-2026-001',
          'HL-2026-002',
        ]);
      },
    );
  });

  it('useMaterials: optimistic discontinue & reactivate across paged MaterialPagedResponse and detail cache', async () => {
    const pagedKey = [...queryKeys.materials.all, { page: 1, pageSize: 15, status: 'active' }] as const;
    const detailKey = queryKeys.materials.detail('VT-THEP-01');

    const activeMat = makeMaterial({ materialCode: 'VT-THEP-01', isActive: true });
    const otherMat = makeMaterial({ materialCode: 'VT-VAN-02', materialName: 'Van bi DN50', isActive: true });
    const pagedInitial: PagedApiResult<MaterialApiDto> = {
      items: [activeMat, otherMat],
      totalCount: 2,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    };

    client.setQueryData(pagedKey, pagedInitial);
    client.setQueryData(detailKey, activeMat);

    await verifyOptimisticAndRollback(
      useDiscontinueMaterial,
      vi.mocked(materialsService.discontinue),
      'VT-THEP-01',
      () => {
        const paged = client.getQueryData<PagedApiResult<MaterialApiDto>>(pagedKey);
        expect(paged?.items[0]?.isActive).toBe(false);
        expect(paged?.items[1]?.isActive).toBe(true);
        expect(client.getQueryData<MaterialApiDto>(detailKey)?.isActive).toBe(false);
      },
      () => {
        expect(client.getQueryData<PagedApiResult<MaterialApiDto>>(pagedKey)).toEqual(pagedInitial);
        expect(client.getQueryData<MaterialApiDto>(detailKey)?.isActive).toBe(true);
      },
    );

    const inactiveMat = makeMaterial({ materialCode: 'VT-THEP-01', isActive: false });
    const pagedInactive: PagedApiResult<MaterialApiDto> = {
      items: [inactiveMat],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    };
    client.setQueryData(pagedKey, pagedInactive);
    client.setQueryData(detailKey, inactiveMat);

    await verifyOptimisticAndRollback(
      useReactivateMaterial,
      vi.mocked(materialsService.reactivate),
      'VT-THEP-01',
      () => {
        expect(client.getQueryData<PagedApiResult<MaterialApiDto>>(pagedKey)?.items[0]?.isActive).toBe(true);
        expect(client.getQueryData<MaterialApiDto>(detailKey)?.isActive).toBe(true);
      },
      () => {
        expect(client.getQueryData<PagedApiResult<MaterialApiDto>>(pagedKey)).toEqual(pagedInactive);
        expect(client.getQueryData<MaterialApiDto>(detailKey)?.isActive).toBe(false);
      },
    );
  });

  it('keeps previous data across filter changes via placeholderData: keepPreviousData', async () => {
    const page1Data: PagedApiResult<MaterialApiDto> = {
      items: [makeMaterial({ materialCode: 'VT-PAGE-1' })],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 2,
    };
    const page2Pending = deferred<PagedApiResult<MaterialApiDto>>();
    vi.mocked(materialsService.list)
      .mockResolvedValueOnce(page1Data)
      .mockReturnValueOnce(page2Pending.promise);

    const tf1 = [makeTransfer({ id: 'tf-prev' })];
    const tf2Pending = deferred<Transfer[]>();
    vi.mocked(transfersService.list)
      .mockResolvedValueOnce(tf1)
      .mockReturnValueOnce(tf2Pending.promise);

    let currentMatData: PagedApiResult<MaterialApiDto> | undefined;
    let currentTfData: Transfer[] | undefined;

    function Probe({ page, dateFrom }: { page: number; dateFrom: string }) {
      const m = useMaterials({ page, pageSize: 15 });
      const t = useTransfers({ dateFrom: dateFrom || undefined });
      currentMatData = m.data;
      currentTfData = t.data;
      return null;
    }

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Probe, { page: 1, dateFrom: '' }),
        ),
      );
    });
    await act(async () => {
      await new Promise(r => setTimeout(r, 20));
    });

    expect(currentMatData?.items[0]?.materialCode).toBe('VT-PAGE-1');
    expect(currentTfData?.[0]?.id).toBe('tf-prev');

    // Switch filter params while next page / filtered query is pending
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(Probe, { page: 2, dateFrom: '2026-12-01' }),
        ),
      );
    });

    // Previous data stays visible instead of flashing undefined / empty
    expect(currentMatData?.items[0]?.materialCode).toBe('VT-PAGE-1');
    expect(currentTfData?.[0]?.id).toBe('tf-prev');

    await act(async () => {
      page2Pending.resolve({
        items: [makeMaterial({ materialCode: 'VT-PAGE-2' })],
        totalCount: 1,
        page: 2,
        pageSize: 15,
        totalPages: 2,
      });
      tf2Pending.resolve([makeTransfer({ id: 'tf-next' })]);
      await new Promise(r => setTimeout(r, 20));
    });

    expect(currentMatData?.items[0]?.materialCode).toBe('VT-PAGE-2');
    expect(currentTfData?.[0]?.id).toBe('tf-next');
  });
});
