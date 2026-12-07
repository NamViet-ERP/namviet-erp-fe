import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '../../auth/AuthProvider';
import { projectsService } from '../../services/projectsService';
import { purchaseEstimatesService } from '../../services/purchaseEstimatesService';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import { purchasePlansService } from '../../services/purchasePlansService';
import { materialsService } from '../../services/materialsService';
import { purchaseRfqService } from '../../services/purchaseRfqService';
import { categoriesService } from '../../services/categoriesService';
import { suppliersService } from '../../services/suppliersService';
import type {
  PurchaseEstimateDetailApiDto,
  PurchaseEstimateListItemApiDto,
  PurchaseOrderApiDto,
  PurchaseOrderDetailApiDto,
  PurchasePlanApiDto,
  PurchasePlanDetailApiDto,
} from '../../types/api/purchasingApi';
import PurchaseOrdersPage from './PurchaseOrdersPage';
import { PurchaseOrderDetailView } from './purchaseOrderDetail/PurchaseOrderDetailView';
import PurchasePlansPage from './PurchasePlansPage';
import PurchasePlanDetailPage from './PurchasePlanDetailPage';
import PurchaseEstimateProcurementPage from './PurchaseEstimateProcurementPage';
import PurchaseEstimateDetailPage from './PurchaseEstimateDetailPage';

vi.mock('../../auth/AuthProvider', () => ({
  useSession: vi.fn(),
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) =>
      perm === 'purchasing.orders.unapprove' ||
      perm === 'purchasing.orders.approve' ||
      perm === 'purchasing.estimates.view' ||
      perm === 'purchasing.plans.view',
    hasAny: () => true,
    hasAll: () => true,
  }),
}));

vi.mock('../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    place: vi.fn(),
    cancel: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../../services/purchasePlansService', () => ({
  purchasePlansService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    unapprove: vi.fn(),
    lookupSupplierMaterialRisks: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../../services/purchaseEstimatesService', () => ({
  purchaseEstimatesService: {
    list: vi.fn(),
    getById: vi.fn(),
    unapprove: vi.fn(),
  },
}));

vi.mock('../../services/projectsService', () => ({
  projectsService: { list: vi.fn() },
}));

vi.mock('../../services/materialsService', () => ({
  materialsService: { list: vi.fn() },
}));

vi.mock('../../services/categoriesService', () => ({
  categoriesService: { getTree: vi.fn() },
}));

vi.mock('../../services/purchaseRfqService', () => ({
  purchaseRfqService: {
    list: vi.fn(),
    averages: vi.fn(),
    winRates: vi.fn(),
  },
}));

vi.mock('../../services/suppliersService', async () => {
  const actual = await vi.importActual<typeof import('../../services/suppliersService')>('../../services/suppliersService');
  return {
    ...actual,
    suppliersService: { ...actual.suppliersService, list: vi.fn() },
  };
});

vi.mock('../../components/purchasing/PoAttachmentsPanel', () => ({ default: () => null }));
vi.mock('../../components/purchasing/PoCommentsPanel', () => ({ default: () => null }));
vi.mock('../../components/purchasing/PoVoucherPreview', () => ({ default: () => null }));
vi.mock('./purchaseOrderDetail/PoDeliveryEvaluationsSection', () => ({ PoDeliveryEvaluationsSection: () => null }));
vi.mock('./purchaseOrderDetail/PoInstallmentsSection', () => ({ PoInstallmentsSection: () => null }));
vi.mock('./purchaseOrderDetail/PoRelatedImportsSection', () => ({ PoRelatedImportsSection: () => null }));
vi.mock('./purchaseOrderDetail/PoServiceAcceptanceSection', () => ({ PoServiceAcceptanceSection: () => null }));
vi.mock('../../components/purchasing/CreatePurchasePlanModal', () => ({ default: () => null }));
vi.mock('../../components/purchasing/PurchasePlanVariancePanel', () => ({ default: () => null }));
vi.mock('../../components/ui/Toast', () => ({ showToast: vi.fn() }));

const adminSession = {
  user: {
    id: 'usr-admin',
    username: 'admin',
    fullName: 'Quản trị hệ thống',
    role: 'admin',
    roleLabel: 'Quản trị viên',
  },
  permissions: ['purchasing.orders.unapprove', 'purchasing.estimates.view', 'purchasing.plans.view'],
  refresh: vi.fn(),
};

const nonAdminSession = {
  user: {
    id: 'usr-pur',
    username: 'nv.muahang',
    fullName: 'Nguyễn Thị Hương',
    role: 'purchasing',
    roleLabel: 'Nhân viên mua hàng',
  },
  permissions: ['purchasing.orders.unapprove', 'purchasing.estimates.view', 'purchasing.plans.view'],
  refresh: vi.fn(),
};

const placedApprovedOrder: PurchaseOrderApiDto = {
  code: 'PO-2026-099',
  planCode: 'KHMH-2026-050',
  projectCode: 'DA-RM2',
  projectName: 'Cầu Rạch Miễu 2',
  supplierId: 10,
  supplierName: 'Công ty Thép Hòa Phát',
  orderDate: '2026-11-20',
  createdAt: '2026-11-20T08:00:00Z',
  totalAmount: 250_000_000,
  approvalStatus: 'approved',
  orderPlacementStatus: 'placed',
  deliveryStatus: 'none',
  paymentStatus: 'unpaid',
  paymentWarning: false,
  note: 'Đợt 1',
  supplierPaymentTermsDays: 30,
  approvedByName: 'Giám đốc',
  approvedAt: '2026-11-20T09:00:00Z',
};

const placedApprovedOrderDetail: PurchaseOrderDetailApiDto = {
  ...placedApprovedOrder,
  lines: [],
  installments: [],
} as unknown as PurchaseOrderDetailApiDto;

const approvedPlan: PurchasePlanApiDto = {
  code: 'KHMH-2026-050',
  projectCode: 'DA-RM2',
  projectName: 'Cầu Rạch Miễu 2',
  status: 'approved',
  kind: 'plan',
  revisionNumber: 1,
  isLatestRevision: true,
  budgetTotal: 500_000_000,
  proposalTotal: 480_000_000,
  purchaseTotal: 450_000_000,
  paidTotal: 0,
  createdAt: '2026-11-18T08:00:00Z',
  note: 'Kế hoạch đợt 1',
};

const approvedPlanDetail: PurchasePlanDetailApiDto = {
  ...approvedPlan,
  updatedAt: '2026-11-18T09:00:00Z',
  kind: 'plan',
  createdByName: 'Nguyễn Văn An',
  lines: [],
  relatedOrders: [],
} as unknown as PurchasePlanDetailApiDto;

const approvedEstimateItem: PurchaseEstimateListItemApiDto = {
  id: 'est-99',
  code: 'DT-2026-099',
  projectCode: 'DA-RM2',
  title: 'Dự toán thép cầu chính',
  status: 'approved',
  currentVersion: 1,
  lineCount: 2,
  filledLineCount: 2,
  createdAt: '2026-11-10T08:00:00Z',
} as unknown as PurchaseEstimateListItemApiDto;

const approvedEstimateDetail: PurchaseEstimateDetailApiDto = {
  id: 'est-99',
  code: 'DT-2026-099',
  projectCode: 'DA-RM2',
  title: 'Dự toán thép cầu chính',
  status: 'approved',
  currentVersion: 1,
  viewedVersion: 1,
  createdAt: '2026-11-10T08:00:00Z',
  createdByName: 'Nguyễn Văn An',
  updatedAt: '2026-11-10T09:00:00Z',
  updatedByName: 'Nguyễn Văn An',
  versions: [{ id: 'v1', versionNumber: 1, createdAt: '2026-11-10T08:00:00Z', updatedByName: 'Nguyễn Văn An' }],
  lines: [],
  proposals: [],
  approvals: [],
} as unknown as PurchaseEstimateDetailApiDto;

describe('Admin Unapprove UI across Purchasing (PO, KHMH, Dự toán)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 24, y: 120, top: 120, left: 24, right: 344, bottom: 160, width: 320, height: 40, toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });

    vi.mocked(projectsService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 200, totalPages: 1 });
    vi.mocked(materialsService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 500, totalPages: 1 });
    vi.mocked(categoriesService.getTree).mockResolvedValue([]);
    vi.mocked(suppliersService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 });
    vi.mocked(purchaseRfqService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 15, totalPages: 1 } as never);
    vi.mocked(purchasePlansService.lookupSupplierMaterialRisks).mockResolvedValue([]);

    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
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

  async function flush(ms = 40) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
  }

  let renderSeq = 0;
  async function renderNode(node: ReactElement, initialEntries = ['/']) {
    renderSeq += 1;
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client, key: `q-${renderSeq}` },
          createElement(MemoryRouter, { initialEntries }, node),
        ),
      );
    });
    await flush();
  }

  it('allows Admin to see and confirm Hủy duyệt on placed approved PO (list + detail), while non-admin cannot', async () => {
    vi.mocked(purchaseOrdersService.list).mockResolvedValue({
      items: [placedApprovedOrder],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });
    vi.mocked(purchaseOrdersService.unapprove).mockResolvedValue({
      ...placedApprovedOrderDetail,
      approvalStatus: 'draft',
      orderPlacementStatus: 'not_placed',
    });

    // 1) Non-admin on PO List does NOT see Hủy duyệt for placed PO
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(createElement(PurchaseOrdersPage));
    expect(container.querySelector('tbody button[aria-haspopup="menu"]')).toBeNull();

    // 2) Admin on PO List sees Hủy duyệt for placed PO, sees warning dialog, and confirms
    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(createElement(PurchaseOrdersPage));

    const trigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(trigger).not.toBeNull();
    await act(async () => { trigger.click(); });

    const unapproveItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(el =>
      el.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(unapproveItem).toBeTruthy();

    await act(async () => { unapproveItem.click(); });
    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Đơn hàng đã đặt — hủy duyệt sẽ đưa đơn về Nháp và bỏ trạng thái Đã đặt nếu chưa nhập kho/thanh toán');

    const confirmBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận hủy duyệt'),
    ) as HTMLButtonElement;
    await act(async () => { confirmBtn.click(); });
    await flush();
    expect(purchaseOrdersService.unapprove).toHaveBeenCalledWith('PO-2026-099');

    // 3) PO Detail: Admin sees Hủy duyệt on placed PO, non-admin does NOT
    vi.mocked(purchaseOrdersService.unapprove).mockClear();
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue(placedApprovedOrderDetail);

    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(createElement(PurchaseOrderDetailView, { code: 'PO-2026-099' }));
    const nonAdminUnapproveBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Hủy duyệt'),
    );
    expect(nonAdminUnapproveBtn).toBeUndefined();

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(createElement(PurchaseOrderDetailView, { code: 'PO-2026-099' }));
    expect(container.textContent).toContain('20/11/2026');
    const adminUnapproveBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(adminUnapproveBtn).toBeTruthy();
    await act(async () => { adminUnapproveBtn.click(); });

    const detailDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(detailDialog.textContent).toContain('Đơn hàng đã đặt — hủy duyệt sẽ đưa đơn về Nháp');
    const detailConfirm = [...detailDialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận hủy duyệt'),
    ) as HTMLButtonElement;
    await act(async () => { detailConfirm.click(); });
    await flush();
    expect(purchaseOrdersService.unapprove).toHaveBeenCalledWith('PO-2026-099');
  });

  it('allows Admin to see and confirm Hủy duyệt on approved KHMH (list + detail), while non-admin does not', async () => {
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [approvedPlan],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(approvedPlanDetail);
    vi.mocked(purchasePlansService.unapprove).mockResolvedValue({
      ...approvedPlanDetail,
      status: 'draft',
    });

    // Non-admin on KHMH list
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(createElement(PurchasePlansPage));
    const nonAdminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => { nonAdminTrigger.click(); });
    expect([...document.body.querySelectorAll('[role="menuitem"]')].some(el => el.textContent?.includes('Hủy duyệt'))).toBe(false);

    // Admin on KHMH list
    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(createElement(PurchasePlansPage));
    const adminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => { adminTrigger.click(); });
    const unapproveMenuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(el =>
      el.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(unapproveMenuItem).toBeTruthy();
    await act(async () => { unapproveMenuItem.click(); });

    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const confirmBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận hủy duyệt'),
    ) as HTMLButtonElement;
    await act(async () => { confirmBtn.click(); });
    await flush();
    expect(purchasePlansService.unapprove).toHaveBeenCalledWith('KHMH-2026-050');

    // Detail page: non-admin vs admin
    vi.mocked(purchasePlansService.unapprove).mockClear();
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/purchasing/plans/:code', element: createElement(PurchasePlanDetailPage) }),
      ),
      ['/purchasing/plans/KHMH-2026-050'],
    );
    expect([...container.querySelectorAll('button')].some(b => b.textContent?.includes('Hủy duyệt'))).toBe(false);

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/purchasing/plans/:code', element: createElement(PurchasePlanDetailPage) }),
      ),
      ['/purchasing/plans/KHMH-2026-050'],
    );
    const detailBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(detailBtn).toBeTruthy();
    await act(async () => { detailBtn.click(); });
    const detailDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    const detailConfirm = [...detailDialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận hủy duyệt'),
    ) as HTMLButtonElement;
    await act(async () => { detailConfirm.click(); });
    await flush();
    expect(purchasePlansService.unapprove).toHaveBeenCalledWith('KHMH-2026-050');
  });

  it('allows Admin to see and confirm Hủy duyệt on approved Dự toán (list + detail), while non-admin does not', async () => {
    vi.mocked(purchaseEstimatesService.list).mockResolvedValue({
      items: [approvedEstimateItem],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });
    vi.mocked(purchaseEstimatesService.getById).mockResolvedValue(approvedEstimateDetail);
    vi.mocked(purchaseEstimatesService.unapprove).mockResolvedValue({
      ...approvedEstimateDetail,
      status: 'draft',
    });

    // List: non-admin vs admin
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(createElement(PurchaseEstimateProcurementPage), ['/operations/estimate-procurement?tab=estimates']);
    const nonAdminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => { nonAdminTrigger.click(); });
    expect([...document.body.querySelectorAll('[role="menuitem"]')].some(el => el.textContent?.includes('Hủy duyệt'))).toBe(false);

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(createElement(PurchaseEstimateProcurementPage), ['/operations/estimate-procurement?tab=estimates']);
    const adminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => { adminTrigger.click(); });
    const menuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(el =>
      el.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(menuItem).toBeTruthy();
    await act(async () => { menuItem.click(); });
    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    const confirmBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận hủy duyệt'),
    ) as HTMLButtonElement;
    await act(async () => { confirmBtn.click(); });
    await flush();
    expect(purchaseEstimatesService.unapprove).toHaveBeenCalledWith('est-99');

    // Detail: non-admin vs admin
    vi.mocked(purchaseEstimatesService.unapprove).mockClear();
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/operations/estimate-procurement/:id', element: createElement(PurchaseEstimateDetailPage) }),
      ),
      ['/operations/estimate-procurement/est-99'],
    );
    expect([...container.querySelectorAll('button')].some(b => b.textContent?.includes('Hủy duyệt'))).toBe(false);

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/operations/estimate-procurement/:id', element: createElement(PurchaseEstimateDetailPage) }),
      ),
      ['/operations/estimate-procurement/est-99'],
    );
    const detailBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(detailBtn).toBeTruthy();
    await act(async () => { detailBtn.click(); });
    const detailDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    const detailConfirm = [...detailDialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận hủy duyệt'),
    ) as HTMLButtonElement;
    await act(async () => { detailConfirm.click(); });
    await flush();
    expect(purchaseEstimatesService.unapprove).toHaveBeenCalledWith('est-99');
  });
});
