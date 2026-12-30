import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { projectsService } from '../../services/projectsService';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import { findSupplierByName, type SupplierApiDto } from '../../services/suppliersService';
import type { PurchaseOrderApiDto } from '../../types/api/purchasingApi';
import PurchaseOrdersPage from './PurchaseOrdersPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    list: vi.fn(),
    submit: vi.fn(),
    approveL1: vi.fn(),
    approveL2: vi.fn(),
    reject: vi.fn(),
    unapprove: vi.fn(),
    place: vi.fn(),
  },
}));

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
    hasAny: () => true,
    hasAll: () => true,
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleProjects = [
  {
    projectCode: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    projectType: 'EPC',
    pmId: 'pm-1',
    pmName: 'Nguyễn Hữu Phước',
    startDate: '2026-01-10T00:00:00Z',
    endDate: null,
    materialBudget: 2_000_000_000,
    status: 'Active',
    clientName: 'Ban QLDA Mỹ Thuận',
    scMembers: null,
    stockActualQty: 0,
    stockPlannedQty: 0,
    stockReservedQty: 0,
    stockMaterialCount: 0,
    approvedImportValue: 500_000_000,
    materialBudgetRemaining: 1_500_000_000,
    warehouseKeepers: [],
    stage: null,
  },
];

const sampleOrders: PurchaseOrderApiDto[] = [
  {
    code: 'PO-2026-041',
    planCode: 'KHMH-2026-015',
    projectCode: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    supplierId: 1,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    orderDate: '2026-11-12',
    createdAt: '2026-11-12T08:30:00Z',
    createdByName: 'Nguyễn Văn Hoàng',
    totalAmount: 350_000_000,
    planTotalAmount: 370_000_000,
    priceVarianceAmount: -20_000_000,
    priceVariancePercent: -5.41,
    approvalStatus: 'draft',
    orderPlacementStatus: 'not_placed',
    deliveryStatus: 'none',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    note: 'Giao tại bãi đúc dầm',
    supplierPaymentTermsDays: 30,
  },
  {
    code: 'PO-2026-042',
    planCode: 'MHPS-2026-004',
    projectCode: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    supplierId: 2,
    supplierName: 'Công ty TNHH Xi măng Hà Tiên',
    orderDate: '2026-11-14',
    createdAt: '2026-11-14T10:15:00Z',
    totalAmount: 185_000_000,
    approvalStatus: 'approved',
    orderPlacementStatus: 'placed',
    deliveryStatus: 'partial',
    paymentStatus: 'overdue',
    paymentWarning: true,
    note: 'Đợt 2 xi măng PCB40',
    supplierPaymentTermsDays: 15,
    approvedByName: 'Trần Văn Minh',
    approvedAt: '2026-11-14T11:00:00Z',
  },
  {
    code: 'PO-2026-043',
    planCode: 'KHMH-2026-016',
    projectCode: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    supplierId: 3,
    supplierName: 'Công ty TNHH Cáp Điện Cadivi',
    orderDate: '2026-11-15',
    createdAt: '2026-11-15T09:00:00Z',
    totalAmount: 105_000_000,
    planTotalAmount: 100_000_000,
    priceVarianceAmount: 5_000_000,
    priceVariancePercent: 5,
    approvalStatus: 'pending_l2',
    orderPlacementStatus: 'not_placed',
    deliveryStatus: 'none',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    note: 'Chờ sếp duyệt C2',
    supplierPaymentTermsDays: 30,
    l1ApprovedByName: 'Nguyễn Thị Kiều Anh',
    l1ApprovedAt: '2026-11-15T10:15:00Z',
  },
];

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

async function clickHrmSelectOption(
  rootEl: ParentNode,
  ariaLabel: string,
  optionText: string,
) {
  const trigger = rootEl.querySelector(`button[role="combobox"][aria-label="${ariaLabel}"]`) as HTMLButtonElement;
  if (!trigger) throw new Error(`HrmSelect trigger "${ariaLabel}" not found`);
  await act(async () => {
    trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    trigger.click();
  });
  const menu = document.body.querySelector('.hrm-select__menu[role="listbox"]');
  if (!menu) throw new Error(`HrmSelect menu for "${ariaLabel}" did not open`);
  const option = Array.from(menu.querySelectorAll('[role="option"]')).find(el =>
    el.textContent?.trim() === optionText,
  ) as HTMLButtonElement | undefined;
  if (!option) throw new Error(`Option "${optionText}" not found in "${ariaLabel}"`);
  await act(async () => {
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    option.click();
  });
}

describe('PurchaseOrdersPage characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 24,
      y: 120,
      top: 120,
      left: 24,
      right: 344,
      bottom: 160,
      width: 320,
      height: 40,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });

    vi.mocked(projectsService.list).mockResolvedValue({
      items: sampleProjects as never,
      totalCount: sampleProjects.length,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(purchaseOrdersService.list).mockResolvedValue({
      items: sampleOrders,
      totalCount: sampleOrders.length,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });
    vi.mocked(purchaseOrdersService.submit).mockResolvedValue({
      ...sampleOrders[0],
      approvalStatus: 'pending_l1',
      lines: [],
    } as never);
    vi.mocked(purchaseOrdersService.approveL2).mockResolvedValue({
      ...sampleOrders[2],
      approvalStatus: 'approved',
      lines: [],
    } as never);
    vi.mocked(purchaseOrdersService.reject).mockResolvedValue({
      ...sampleOrders[2],
      approvalStatus: 'rejected',
      rejectReason: 'Giá vượt kế hoạch 5%',
      lines: [],
    } as never);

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

  async function renderPage() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(PurchaseOrdersPage)),
        ),
      );
    });
    await flush();
  }

  it('renders PO list, filters by text/selects, and shows project budget hint banner', async () => {
    await renderPage();

    expect(container.querySelector('thead')?.textContent).not.toContain('Ngày tạo');
    const approvalTh = container.querySelector('thead th.pur-erp__th-status--approval');
    expect(approvalTh?.textContent?.trim()).toBe('Trạng thái');
    expect(approvalTh?.classList.contains('pur-erp__th-status')).toBe(true);
    const wrappedStatusThs = Array.from(
      container.querySelectorAll('thead th.pur-erp__th-status:not(.pur-erp__th-status--approval)'),
    ).map(el => el.textContent?.trim());
    expect(wrappedStatusThs).toEqual([
      'Trạng thái đặt',
      'Trạng thái giao',
      'Tình trạng thanh toán',
      'Cảnh báo thanh toán',
    ]);
    expect(container.querySelector('tbody td.pur-erp__td-status.pur-erp__td-status--approval')).not.toBeNull();
    expect(container.textContent).toContain('PO-2026-041');
    const firstCodeCell = container.querySelector('tbody tr .pur-erp__td-code .nv-code-cell');
    expect(firstCodeCell?.querySelector('.nv-code-cell__creator')?.textContent).toBe('Nguyễn Văn Hoàng');
    expect(firstCodeCell?.querySelector('.nv-code-cell__time')?.textContent).toBeTruthy();
    expect(firstCodeCell?.querySelector('.nv-approval-actor__avatar')).toBeNull();
    expect(container.textContent).toContain('Công ty Cổ phần Thép Hòa Phát');
    expect(container.textContent).toContain('-5,4%');
    expect(container.textContent).toContain('PO-2026-042');
    expect(container.textContent).toContain('Trần Văn Minh');
    expect(container.textContent).toContain('TM');
    expect(container.textContent).toContain('PO-2026-043');
    expect(container.textContent).toContain('Cấp 1');
    expect(container.textContent).toContain('Nguyễn Thị Kiều Anh');
    expect(container.textContent).toContain('NA');
    expect(container.textContent).toContain('Chờ duyệt cấp 2');
    expect(container.textContent).toContain('+5%');
    expect(container.textContent).toContain('Có cảnh báo');

    const supplierInput = container.querySelector('input[aria-label="Lọc nhà cung cấp"]') as HTMLInputElement;
    const planInput = container.querySelector('input[aria-label="Lọc mã KHMH"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(supplierInput, 'Hòa Phát');
      setInputValue(planInput, 'KHMH-2026-015');
    });
    await flush(420);

    expect(container.querySelector('.pur-erp__filter-grid select')).toBeNull();

    await clickHrmSelectOption(container, 'Lọc trạng thái duyệt', 'Chờ duyệt cấp 2');
    await clickHrmSelectOption(container, 'Lọc trạng thái đặt', 'Đã đặt');
    await clickHrmSelectOption(container, 'Lọc trạng thái giao', '1 phần');
    await clickHrmSelectOption(container, 'Lọc tình trạng thanh toán', 'Quá hạn');
    await clickHrmSelectOption(container, 'Lọc đơn đang có cảnh báo thanh toán', 'Đang có cảnh báo');
    await flush();

    expect(purchaseOrdersService.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: 'Hòa Phát',
        planCode: 'KHMH-2026-015',
        approvalStatus: 'pending_l2',
        orderPlacementStatus: 'placed',
        deliveryStatus: 'partial',
        paymentStatus: 'overdue',
        paymentWarning: true,
      }),
    );

    // Project selection shows budget hint banner
    const projectCombobox = container.querySelector('input[placeholder="Mã / tên dự án"]') as HTMLInputElement;
    await act(async () => {
      projectCombobox.focus();
      setInputValue(projectCombobox, 'DA-CRM2');
    });
    const projectOpt = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('DA-CRM2'),
    ) as HTMLElement;
    expect(projectOpt).toBeTruthy();
    await act(async () => {
      projectOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(container.textContent).toContain('Ngân sách:');
    expect(container.textContent).toContain('2.000.000.000');
    expect(container.textContent).toContain('1.500.000.000');
  });

  it('supports direct click-to-submit / click-to-approve on status pill AND Tác vụ dropdown without triggering row navigation', async () => {
    await renderPage();

    // Direct one-click submit on draft status pill
    const directSubmitBtn = container.querySelector('button[aria-label="Gửi duyệt PO PO-2026-041"]') as HTMLButtonElement;
    expect(directSubmitBtn).not.toBeNull();
    await act(async () => {
      directSubmitBtn.click();
    });
    await flush();
    expect(purchaseOrdersService.submit).toHaveBeenCalledWith('PO-2026-041');
    expect(mockNavigate).not.toHaveBeenCalled();

    // Direct one-click approve L2 on pending_l2 status pill
    const directApproveL2Btn = container.querySelector('button[aria-label="Duyệt cấp 2 PO PO-2026-043"]') as HTMLButtonElement;
    expect(directApproveL2Btn).not.toBeNull();
    expect(directApproveL2Btn.textContent).toContain('Chờ duyệt cấp 2');
    await act(async () => {
      directApproveL2Btn.click();
    });
    await flush();
    expect(purchaseOrdersService.approveL2).toHaveBeenCalledWith('PO-2026-043');
    expect(mockNavigate).not.toHaveBeenCalled();

    const rows = container.querySelectorAll('tbody tr');
    const pendingL2MenuBtn = rows[2]?.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(pendingL2MenuBtn).not.toBeNull();

    // Open menu to test Reject modal
    await act(async () => {
      pendingL2MenuBtn.click();
    });
    const rejectItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(el =>
      el.textContent?.includes('Từ chối'),
    ) as HTMLButtonElement;
    expect(rejectItem).toBeTruthy();
    await act(async () => {
      rejectItem.click();
    });

    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const textarea = dialog.querySelector('textarea') as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      setter?.call(textarea, 'Giá vượt kế hoạch 5%');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const confirmRejectBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.trim() === 'Từ chối',
    ) as HTMLButtonElement;
    await act(async () => {
      confirmRejectBtn.click();
    });
    await flush();
    expect(purchaseOrdersService.reject).toHaveBeenCalledWith('PO-2026-043', 'Giá vượt kế hoạch 5%');

    const firstRow = rows[0] as HTMLTableRowElement;
    await act(async () => {
      firstRow.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/orders/PO-2026-041');
  });

  it('persists filters across remount, prioritizes URL ?search= query, and clears on Xóa lọc', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: ['/purchasing/orders'] },
            createElement(PurchaseOrdersPage),
          ),
        ),
      );
    });
    await flush();

    const supplierInput = container.querySelector('input[aria-label="Lọc nhà cung cấp"]') as HTMLInputElement;
    expect(supplierInput).not.toBeNull();
    await act(async () => {
      setInputValue(supplierInput, 'Hòa Phát');
    });

    await clickHrmSelectOption(container, 'Lọc trạng thái duyệt', 'Đã duyệt');
    await flush();

    expect(window.sessionStorage.getItem('purchasing.orders.filters.project.v1')).not.toBeNull();

    // Unmount and remount without URL query -> restores persisted filters
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: ['/purchasing/orders'] },
            createElement(PurchaseOrdersPage),
          ),
        ),
      );
    });
    await flush();

    const restoredInput = container.querySelector('input[aria-label="Lọc nhà cung cấp"]') as HTMLInputElement;
    expect(restoredInput.value).toBe('Hòa Phát');
    const restoredApproval = container.querySelector('button[role="combobox"][aria-label="Lọc trạng thái duyệt"]') as HTMLButtonElement;
    expect(restoredApproval.textContent).toContain('Đã duyệt');

    // Click Xóa lọc -> resets state and removes sessionStorage key
    const resetBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xóa lọc'),
    ) as HTMLButtonElement;
    expect(resetBtn).toBeDefined();
    await act(async () => {
      resetBtn.click();
    });
    await flush();

    expect(restoredInput.value).toBe('');
    expect(window.sessionStorage.getItem('purchasing.orders.filters.project.v1')).toBeNull();

    // Remount with ?search=Vinamilk -> URL query takes precedence for supplierName
    window.sessionStorage.setItem(
      'purchasing.orders.filters.project.v1',
      JSON.stringify({ supplierName: 'Cũ', approvalStatus: 'draft', page: 2 }),
    );
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: ['/purchasing/orders?search=Vinamilk'] },
            createElement(PurchaseOrdersPage),
          ),
        ),
      );
    });
    await flush();

    const urlInput = container.querySelector('input[aria-label="Lọc nhà cung cấp"]') as HTMLInputElement;
    expect(urlInput.value).toBe('Vinamilk');
  });

  it('renders PO version badge and clickable ?revisionId links when pending revision exists', async () => {
    vi.mocked(purchaseOrdersService.list).mockResolvedValue({
      items: [
        {
          ...sampleOrders[1],
          code: 'PO-2026-099',
          currentRevisionNumber: 2,
          revisionCount: 2,
          pendingRevisionId: 12,
          pendingRevisionNumber: 2,
          pendingRevisionStatus: 'pending_l2',
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    const verBadge = container.querySelector('tbody tr .pur-plan-code-cell__ver') as HTMLElement;
    expect(verBadge?.textContent?.trim()).toBe('v2 (2 phiên bản)');

    const pendingLinks = [...container.querySelectorAll('tbody tr a.pur-plan-code-cell__pending')] as HTMLAnchorElement[];
    expect(pendingLinks).toHaveLength(2);
    expect(pendingLinks[0]?.getAttribute('href')).toBe('/purchasing/orders/PO-2026-099?revisionId=12');
    expect(pendingLinks[0]?.textContent?.trim()).toBe('Điều chỉnh v2: Chờ duyệt cấp 2');
    expect(pendingLinks[1]?.getAttribute('href')).toBe('/purchasing/orders/PO-2026-099?revisionId=12');
    expect(pendingLinks[1]?.textContent?.trim()).toBe('v2 · Chờ duyệt cấp 2');
  });
});

describe('findSupplierByName', () => {
  const masterSuppliers = [
    {
      id: 17,
      supplierCode: 'NCC-BAO-BAOSON',
      supplierName: 'CÔNG TY TNHH CÔNG NGHIỆP BẢO SƠN',
      maxDebtDays: 30,
      isBlacklisted: false,
      approvalStatus: 'approved',
    } as SupplierApiDto,
  ];

  it('matches supplier by supplierCode (case-insensitive, trimmed) as well as supplierName', () => {
    expect(findSupplierByName(masterSuppliers, 'NCC-BAO-BAOSON')?.id).toBe(17);
    expect(findSupplierByName(masterSuppliers, ' ncc-bao-baoson ')?.id).toBe(17);
    expect(findSupplierByName(masterSuppliers, 'CÔNG TY TNHH CÔNG NGHIỆP BẢO SƠN')?.id).toBe(17);
    expect(findSupplierByName(masterSuppliers, '')).toBeUndefined();
    expect(findSupplierByName(masterSuppliers, 'NCC-UNKNOWN')).toBeUndefined();
  });
});
