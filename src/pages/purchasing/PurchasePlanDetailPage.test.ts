import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '../../auth/AuthProvider';
import { purchasePlansService } from '../../services/purchasePlansService';
import type { PurchasePlanDetailApiDto } from '../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import PurchasePlanDetailPage from './PurchasePlanDetailPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../auth/AuthProvider', () => ({
  useSession: vi.fn(),
}));

vi.mock('../../services/purchasePlansService', () => ({
  purchasePlansService: {
    getByCode: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    submit: vi.fn(),
    approveL1: vi.fn(),
    approveL2: vi.fn(),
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
    lookupSupplierMaterialRisks: vi.fn(),
  },
}));

vi.mock('../../hooks/useMaterials', () => ({
  useMaterials: () => ({ data: { items: [] } }),
}));

vi.mock('../../hooks/useServiceExpenseItems', () => ({
  useServiceExpenseItems: () => ({ data: { items: [] } }),
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
    hasAny: () => true,
    hasAll: () => true,
  }),
}));

vi.mock('../../components/purchasing/CreatePurchasePlanModal', () => ({
  default: ({ open, editCode }: { open: boolean; editCode?: string | null }) =>
    open ? createElement('div', { 'data-testid': 'edit-plan-modal' }, `Edit:${editCode ?? ''}`) : null,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

function makePlanDetail(overrides: Partial<PurchasePlanDetailApiDto> = {}): PurchasePlanDetailApiDto {
  return {
    code: 'KHMH-2026-014',
    projectCode: 'DA-NHONTRACH-03',
    projectName: 'Nhà máy Nhiệt điện Nhơn Trạch 3',
    createdAt: '2026-11-10T08:00:00Z',
    updatedAt: '2026-11-10T09:00:00Z',
    budgetTotal: 185_000_000,
    proposalTotal: 172_500_000,
    purchaseTotal: 168_000_000,
    paidTotal: 84_000_000,
    status: 'draft',
    revisionNumber: 1,
    isLatestRevision: true,
    kind: 'plan',
    note: 'Cấp thép kết cấu đợt 1',
    createdByName: 'Nguyễn Thị Lan Anh',
    lines: [
      {
        id: 101,
        lineNo: 1,
        systemName: 'Hệ kết cấu thép',
        category: 'Vật tư chính',
        materialGroup: 'Thép hình',
        materialCode: 'VT-THEP-I300',
        productName: 'Thép hình I300x150x6.5x9',
        spec: 'SS400 · dài 12m',
        description: 'Cột chính nhà turbine',
        unit: 'Cây',
        quantity: 20,
        kgPerUnit: 440,
        lineNote: 'Giao tại cổng số 2',
        purchaseStatus: 'Đã đặt hàng',
        budgetUnitPrice: 6_500_000,
        budgetAmount: 130_000_000,
        proposalUnitPrice: 6_100_000,
        proposalSupplierName: 'Công ty Thép Hòa Phát',
        proposalAmount: 122_000_000,
        purchaseUnitPrice: 6_000_000,
        purchaseSupplierName: 'Công ty Thép Hòa Phát',
        purchaseAmount: 120_000_000,
        selectedSupplierName: 'Công ty Thép Hòa Phát',
        selectedUnitPrice: 6_000_000,
        selectionReason: 'Đạt chuẩn CO/CQ và tiến độ nhanh',
        orderedQty: 20,
        receivedQty: 12,
        defectQty: 1,
        remainingOrderableQty: 0,
        expectedDeliveryDate: '2026-11-25',
        actualReceiptDate: '2026-11-22',
        quotes: [
          {
            id: 1,
            sortOrder: 1,
            unitPrice: 6_000_000,
            supplierName: 'Công ty Thép Hòa Phát',
            note: 'Bao vận chuyển',
          },
          {
            id: 2,
            sortOrder: 2,
            unitPrice: 6_250_000,
            supplierName: 'Công ty Thép Pomina',
            note: 'Giao sau 7 ngày',
          },
        ],
        pos: [
          { poCode: 'PO-2026-041', orderedQty: 12, receivedQty: 12 },
          { poCode: 'PO-2026-042', orderedQty: 8, receivedQty: 0 },
        ],
      },
      {
        id: 102,
        lineNo: 2,
        systemName: 'Hệ đường ống',
        category: 'Vật tư MEP',
        materialGroup: 'Van công nghiệp',
        materialCode: 'VT-VAN-DN100',
        productName: 'Van cổng mặt bích DN100 PN16',
        spec: 'Gang dẻo JIS 10K',
        unit: 'Cái',
        quantity: 10,
        kgPerUnit: 28,
        budgetUnitPrice: 5_500_000,
        budgetAmount: 55_000_000,
        proposalUnitPrice: 5_050_000,
        proposalSupplierName: 'Công ty Thiết bị Minh Hòa',
        proposalAmount: 50_500_000,
        purchaseUnitPrice: 4_800_000,
        purchaseSupplierName: 'Công ty Thiết bị Minh Hòa',
        purchaseAmount: 48_000_000,
        selectedSupplierName: 'Công ty Thiết bị Minh Hòa',
        selectedUnitPrice: 4_800_000,
        orderedQty: 10,
        receivedQty: 0,
        defectQty: 0,
        remainingOrderableQty: 0,
        quotes: [],
        pos: [{ poCode: 'PO-2026-043', orderedQty: 10, receivedQty: 0 }],
      },
    ],
    relatedOrders: [
      {
        code: 'PO-2026-041',
        supplierName: 'Công ty Thép Hòa Phát',
        totalAmount: 72_000_000,
        approvalStatus: 'approved',
        orderPlacementStatus: 'placed',
        deliveryStatus: 'partial',
        paymentStatus: 'partial',
        itemCount: 1,
        createdAt: '2026-11-12T08:30:00Z',
      },
    ],
    ...overrides,
  };
}

const adminSession = {
  user: {
    id: 'usr-admin',
    username: 'admin',
    fullName: 'Quản trị hệ thống',
    role: 'admin',
    roleLabel: 'Quản trị viên',
  },
  permissions: ['purchasing.plans.view'],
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
  permissions: ['purchasing.plans.view'],
  refresh: vi.fn(),
};

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
  vi.mocked(purchasePlansService.listRevisions).mockResolvedValue([]);
  vi.mocked(purchasePlansService.lookupSupplierMaterialRisks).mockResolvedValue([
    {
      materialCode: 'VT-THEP-I300',
      supplierName: 'Công ty Thép Hòa Phát',
      warn: true,
      reasons: ['Tỷ lệ giao hàng trễ 20% trong quý trước'],
    } as never,
  ]);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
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

async function flushQueries() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 60));
  });
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 60));
  });
}

async function renderPlanDetail(initialPath = '/purchasing/plans/KHMH-2026-014') {
  const pattern = initialPath.startsWith('/purchasing/adhoc')
    ? '/purchasing/adhoc/:code'
    : '/purchasing/plans/:code';
  await act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          MemoryRouter,
          { initialEntries: [initialPath] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: pattern,
              element: createElement(PurchasePlanDetailPage),
            }),
          ),
        ),
      ),
    );
  });
  await flushQueries();
}

function findButtonByText(rootEl: ParentNode, text: string): HTMLButtonElement {
  const buttons = Array.from(rootEl.querySelectorAll('button'));
  const found = buttons.find(b => b.textContent?.includes(text));
  if (!found) {
    throw new Error(`Button containing "${text}" not found`);
  }
  return found;
}

describe('PurchasePlanDetailPage characterization', () => {
  it('renders header, totals strip, risk banner, related POs, lines table, and toggles LineQuotes and LinePoCell', async () => {
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(makePlanDetail());
    await renderPlanDetail();

    expect(container.querySelector('.page-header__title')?.textContent?.trim()).toBe('KHMH-2026-014');
    expect(container.textContent).toContain('Nhà máy Nhiệt điện Nhơn Trạch 3');
    expect(container.textContent).toContain('Nguyễn Thị Lan Anh');
    expect(container.textContent).toContain('Cấp thép kết cấu đợt 1');

    // Totals strip
    const totalsText = container.querySelector('.pur-detail__totals')?.textContent ?? '';
    expect(totalsText).toContain('Dự toán');
    expect(totalsText).toContain('Đề xuất');
    expect(totalsText).toContain('Mua hàng');
    expect(totalsText).toContain('Tổng chi');

    // Risk banner
    const riskSection = container.querySelector('.pur-create-plan__risk-list');
    expect(riskSection?.textContent).toContain('Cảnh báo NCC Công ty Thép Hòa Phát / VT-THEP-I300');
    expect(riskSection?.textContent).toContain('Tỷ lệ giao hàng trễ 20% trong quý trước');

    // Related POs card
    expect(container.textContent).toContain('Đơn mua hàng liên quan (1)');
    expect(container.textContent).toContain('PO-2026-041');

    // Lines table (34 columns: includes Nhóm vật tư + Khả dụng Kho tồn & Khả dụng Kho VT phụ)
    const headerCols = container.querySelectorAll('.pur-detail__lines-table thead th');
    expect(headerCols.length).toBe(34);
    expect([...headerCols].map(th => th.textContent?.trim())).toEqual(
      expect.arrayContaining(['Danh mục', 'Nhóm vật tư']),
    );
    expect(container.textContent).toContain('Thép hình I300x150x6.5x9');
    expect(container.textContent).toContain('Van công nghiệp');
    expect(container.textContent).toContain('Van cổng mặt bích DN100 PN16');
    expect(container.textContent).toContain('PO-2026-043');

    // Toggle LineQuotes ("2 báo giá")
    const quoteToggle = findButtonByText(container, '2 báo giá');
    expect(quoteToggle.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      quoteToggle.click();
    });
    expect(quoteToggle.getAttribute('aria-expanded')).toBe('true');
    expect(container.textContent).toContain('Công ty Thép Pomina');
    expect(container.textContent).toContain('Bao vận chuyển');

    // Toggle LinePoCell ("2 PO")
    const poToggle = findButtonByText(container, '2 PO');
    expect(poToggle.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      poToggle.click();
    });
    expect(poToggle.getAttribute('aria-expanded')).toBe('true');
    expect(container.textContent).toContain('PO-2026-042');
    expect(container.textContent).toContain('12 đặt (12 nhận)');
  });

  it('supports draft actions: opens edit modal on Chỉnh sửa and calls submit on Gửi duyệt', async () => {
    const plan = makePlanDetail({ status: 'draft' });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.submit).mockResolvedValue({ ...plan, status: 'pending_l1' });
    await renderPlanDetail();

    const editBtn = findButtonByText(container, 'Chỉnh sửa');
    act(() => {
      editBtn.click();
    });
    expect(container.querySelector('[data-testid="edit-plan-modal"]')?.textContent).toBe('Edit:KHMH-2026-014');

    const submitBtn = findButtonByText(container, 'Gửi duyệt');
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();
    expect(purchasePlansService.submit).toHaveBeenCalledWith('KHMH-2026-014');
  });

  it('supports pending_l1 actions: Duyệt cấp 1 and Từ chối dialog with reason', async () => {
    const plan = makePlanDetail({ status: 'pending_l1' });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.approveL1).mockResolvedValue({ ...plan, status: 'pending_l2' });
    vi.mocked(purchasePlansService.reject).mockResolvedValue({ ...plan, status: 'rejected' });
    await renderPlanDetail();

    const approveL1Btn = findButtonByText(container, 'Duyệt cấp 1');
    await act(async () => {
      approveL1Btn.click();
    });
    await flushQueries();
    expect(purchasePlansService.approveL1).toHaveBeenCalledWith('KHMH-2026-014');

    const rejectBtn = findButtonByText(container, 'Từ chối');
    act(() => {
      rejectBtn.click();
    });
    const dialog = document.body.querySelector('[role="alertdialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Từ chối duyệt?');

    const textarea = dialog?.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
      setter?.call(textarea, 'Đơn giá thép vượt khung dự toán 12%');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const confirmRejectBtn = findButtonByText(dialog!, 'Từ chối');
    await act(async () => {
      confirmRejectBtn.click();
    });
    await flushQueries();
    expect(purchasePlansService.reject).toHaveBeenCalledWith('KHMH-2026-014', {
      reason: 'Đơn giá thép vượt khung dự toán 12%',
    });
  });

  it('supports pending_l2 action: Duyệt cấp 2', async () => {
    const plan = makePlanDetail({ status: 'pending_l2' });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.approveL2).mockResolvedValue({ ...plan, status: 'approved' });
    await renderPlanDetail();

    const approveL2Btn = findButtonByText(container, 'Duyệt cấp 2');
    await act(async () => {
      approveL2Btn.click();
    });
    await flushQueries();
    expect(purchasePlansService.approveL2).toHaveBeenCalledWith('KHMH-2026-014');
  });

  it('supports approved action: Đóng kế hoạch dialog confirms closing', async () => {
    const plan = makePlanDetail({ status: 'approved' });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.update).mockResolvedValue({ ...plan, status: 'closed' });
    await renderPlanDetail();

    const closeBtn = findButtonByText(container, 'Đóng kế hoạch');
    act(() => {
      closeBtn.click();
    });

    const dialog = document.body.querySelector('[role="alertdialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('Đóng kế hoạch mua hàng');

    const confirmCloseBtn = findButtonByText(dialog!, 'Đóng');
    await act(async () => {
      confirmCloseBtn.click();
    });
    await flushQueries();
    expect(purchasePlansService.update).toHaveBeenCalledWith('KHMH-2026-014', { status: 'closed' });
  });

  it('prefixes header title with KHMH only when code does not already begin with KHMH', async () => {
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(makePlanDetail({ code: '2026-014' }));
    await renderPlanDetail('/purchasing/plans/2026-014');

    expect(container.querySelector('.page-header__title')?.textContent?.trim()).toBe('KHMH 2026-014');
  });

  it('paginates PurchasePlanDetailLinesTable when a KHMH has more than 15 lines', async () => {
    const manyLines = Array.from({ length: 22 }, (_, index) => {
      const n = index + 1;
      return {
        id: 200 + n,
        lineNo: n,
        systemName: 'Hệ kết cấu thép',
        category: 'Thép hình',
        materialCode: `VT-THEP-${String(n).padStart(3, '0')}`,
        productName: `Thép hình H${200 + n} tiêu chuẩn`,
        spec: 'SS400',
        unit: 'Cây',
        quantity: 10 + n,
        kgPerUnit: 120,
        budgetUnitPrice: 1_500_000,
        budgetAmount: (10 + n) * 1_500_000,
        orderedQty: 0,
        receivedQty: 0,
        defectQty: 0,
        remainingOrderableQty: 10 + n,
        quotes: [],
        pos: [],
      };
    });

    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(makePlanDetail({ lines: manyLines }));
    await renderPlanDetail();

    const getBodyRows = () => container.querySelectorAll('.pur-detail__lines-table tbody tr');
    const getPaginationCount = () => container.querySelector('.pagination-bar__count')?.textContent?.trim();

    // Initially renders 15 rows (1–15 / 22 mặt hàng), shows page 1 & page 2 buttons, does NOT render row 16 yet
    expect(getBodyRows().length).toBe(15);
    expect(getPaginationCount()).toBe('1–15 / 22 mặt hàng');
    expect(container.querySelector('button[aria-label="Trang 1"]')).toBeTruthy();
    const page2Btn = container.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement | null;
    expect(page2Btn).toBeTruthy();
    expect(container.textContent).toContain('Thép hình H215 tiêu chuẩn');
    expect(container.textContent).not.toContain('Thép hình H216 tiêu chuẩn');

    // Clicking Trang 2 renders rows 16–22 (16–22 / 22 mặt hàng)
    act(() => {
      page2Btn!.click();
    });
    expect(getBodyRows().length).toBe(7);
    expect(getPaginationCount()).toBe('16–22 / 22 mặt hàng');
    expect(container.textContent).toContain('Thép hình H216 tiêu chuẩn');
    expect(container.textContent).toContain('Thép hình H222 tiêu chuẩn');
    expect(container.textContent).not.toContain('Thép hình H201 tiêu chuẩn');

    // Changing page size select (#pagination-page-size) to 25 shows all 22 rows (1–22 / 22 mặt hàng)
    const sizeSelect = container.querySelector('#pagination-page-size') as HTMLSelectElement | null;
    expect(sizeSelect).toBeTruthy();
    act(() => {
      sizeSelect!.value = '25';
      sizeSelect!.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(getBodyRows().length).toBe(22);
    expect(getPaginationCount()).toBe('1–22 / 22 mặt hàng');
    expect(container.textContent).toContain('Thép hình H201 tiêu chuẩn');
    expect(container.textContent).toContain('Thép hình H222 tiêu chuẩn');
  });

  it('shows Điều chỉnh KHMH for approved latest revision, calls createRevision(code), and opens PlanRevisionModal in-place without navigating', async () => {
    const plan = makePlanDetail({
      code: 'KHMH-2026-014',
      status: 'approved',
      revisionNumber: 1,
      currentRevisionNumber: 1,
      isLatestRevision: true,
    });
    const createdRevision = {
      id: 11,
      planCode: 'KHMH-2026-014',
      revisionNumber: 2,
      status: 'draft',
      reason: null,
      note: null,
      budgetTotal: 185_000_000,
      previousBudgetTotal: 185_000_000,
      createdByName: 'Nguyễn Thị Hương',
      createdAt: '2026-12-15T08:00:00Z',
      lines: [
        {
          planLineId: 101,
          lineNo: 1,
          lineType: 'material',
          materialCode: 'VT-THEP-I300',
          productName: 'Thép hình I300x150x6.5x9',
          unit: 'Cây',
          quantity: 20,
          budgetUnitPrice: 6_500_000,
          budgetAmount: 130_000_000,
          orderedQty: 20,
          receivedQty: 12,
          defectQty: 1,
          factoryIssuedQty: 0,
        },
      ],
      diffLines: [],
    };
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.createRevision).mockResolvedValue(createdRevision);
    await renderPlanDetail();

    const reviseBtn = findButtonByText(container, 'Điều chỉnh KHMH');
    await act(async () => {
      reviseBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.createRevision).toHaveBeenCalledWith('KHMH-2026-014', {});
    expect(mockNavigate).not.toHaveBeenCalled();
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Điều chỉnh KHMH KHMH-2026-014 · v2');
  });

  it('shows Xem điều chỉnh vN when an open in-place revision exists and Điều chỉnh MHPS for adhoc plans', async () => {
    const adhocPlan = makePlanDetail({
      code: 'MHPS-2026-009',
      kind: 'adhoc',
      status: 'approved',
      currentRevisionNumber: 1,
      isLatestRevision: true,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(adhocPlan);
    vi.mocked(purchasePlansService.listRevisions).mockResolvedValue([
      {
        id: 22,
        planCode: 'MHPS-2026-009',
        revisionNumber: 2,
        status: 'pending_l1',
        reason: 'Bổ sung vật tư phát sinh',
        budgetTotal: 15_000_000,
        previousBudgetTotal: 10_000_000,
        createdAt: '2026-12-15T09:00:00Z',
        lines: [],
        diffLines: [],
      },
    ]);

    await renderPlanDetail('/purchasing/adhoc/MHPS-2026-009');

    expect(container.textContent).toContain('PHIÊN BẢN MHPS');
    const viewRevBtn = findButtonByText(container, 'Xem điều chỉnh v2');
    await act(async () => {
      viewRevBtn.click();
    });
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Điều chỉnh MHPS MHPS-2026-009 · v2');
  });

  it('renders superseded status as Đã thay thế with link to supersededByPlanCode and no edit/approve/close actions', async () => {
    const plan = makePlanDetail({
      code: 'KHMH-2026-014',
      status: 'superseded',
      revisionNumber: 1,
      supersededByPlanCode: 'KHMH-2026-014-R2',
      isLatestRevision: false,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    await renderPlanDetail();

    expect(container.textContent).toContain('Đã thay thế');
    expect(container.textContent).toContain('v1');
    const links = [...container.querySelectorAll('a')];
    const supersededLink = links.find(a => a.textContent?.trim() === 'KHMH-2026-014-R2');
    expect(supersededLink).toBeTruthy();
    expect(supersededLink?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014-R2');

    const buttons = [...container.querySelectorAll('button')].map(b => b.textContent?.trim() ?? '');
    expect(buttons).not.toContain('Chỉnh sửa');
    expect(buttons).not.toContain('Duyệt cấp 1');
    expect(buttons).not.toContain('Duyệt cấp 2');
    expect(buttons).not.toContain('Đóng kế hoạch');
    expect(buttons).not.toContain('Điều chỉnh KHMH');
  });

  it('renders revision badge v2 and supersedesPlanCode lineage links for a revision draft', async () => {
    const plan = makePlanDetail({
      code: 'KHMH-2026-014-R2',
      status: 'draft',
      revisionNumber: 2,
      rootPlanCode: 'KHMH-2026-014',
      supersedesPlanCode: 'KHMH-2026-014',
      isLatestRevision: true,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    await renderPlanDetail('/purchasing/plans/KHMH-2026-014-R2');

    expect(container.textContent).toContain('v2');
    expect(container.textContent).not.toContain('Chưa có lịch sử thay đổi.');
    const links = [...container.querySelectorAll('a')];
    const prevLink = links.find(a => a.textContent?.trim() === 'KHMH-2026-014');
    expect(prevLink).toBeTruthy();
    expect(prevLink?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014');
  });

  it('renders top version switcher strip, places version history above lines table, and displays delta & open-version link', async () => {
    const plan = makePlanDetail({
      code: 'KHMH-2026-014-R2',
      status: 'draft',
      revisionNumber: 2,
      rootPlanCode: 'KHMH-2026-014',
      supersedesPlanCode: 'KHMH-2026-014',
      isLatestRevision: false,
      revisions: [
        {
          code: 'KHMH-2026-014',
          revisionNumber: 1,
          status: 'approved',
          isLatestRevision: true,
          createdAt: '2026-11-10T08:00:00Z',
          createdByName: 'Nguyễn Thị Lan Anh',
          purchaseTotal: 168_000_000,
        },
        {
          code: 'KHMH-2026-014-R2',
          revisionNumber: 2,
          status: 'draft',
          isLatestRevision: false,
          createdAt: '2026-11-15T10:30:00Z',
          createdByName: 'Trần Văn Hùng',
          purchaseTotal: 175_000_000,
          supersedesPlanCode: 'KHMH-2026-014',
        },
      ],
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    await renderPlanDetail('/purchasing/plans/KHMH-2026-014-R2');

    // Top Version Switcher Strip right below PageHeader
    const strip = container.querySelector('nav[aria-label="Thanh chuyển phiên bản KHMH"]') as HTMLElement;
    expect(strip).toBeTruthy();
    expect(strip.textContent).toContain('Phiên bản KHMH');
    expect(strip.textContent).toContain('v1');
    expect(strip.textContent).toContain('v2');
    expect(strip.textContent).toContain('Đang áp dụng');
    expect(strip.textContent).toContain('Xem v1 đang áp dụng');

    const stripLinks = [...strip.querySelectorAll('a')];
    const currentPill = stripLinks.find(a => a.getAttribute('aria-current') === 'page');
    expect(currentPill?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014-R2');
    const jumpLink = stripLinks.find(a => a.textContent?.includes('Xem v1 đang áp dụng'));
    expect(jumpLink?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014');

    // Version history card must be rendered BEFORE the material lines table
    const historySection = container.querySelector('section[aria-label="Lịch sử phiên bản"]') as HTMLElement;
    const linesSection = container.querySelector('section[aria-label="Danh sách mặt hàng"]') as HTMLElement;
    expect(historySection).toBeTruthy();
    expect(linesSection).toBeTruthy();
    const pos = historySection.compareDocumentPosition(linesSection);
    expect(pos & Node.DOCUMENT_POSITION_FOLLOWING).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    expect(historySection.textContent).toContain('Các phiên bản KHMH (2)');
    expect(historySection.textContent).toContain('Đang áp dụng (tạo PO)');
    expect(historySection.textContent).toContain('Đang xem');

    // Chênh lệch column & Thao tác column
    const rows = [...historySection.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Bản gốc');
    expect(rows[0].textContent).toContain('Mở phiên bản');
    expect(rows[1].textContent).toContain(`+${formatCurrencyFull(7_000_000)}`);
    expect(rows[1].textContent).toContain('Đang xem');
    expect(rows[1].textContent).not.toContain('Mở phiên bản');

    const revLinks = [...historySection.querySelectorAll('a')];
    const v1Link = revLinks.find(a => a.textContent?.trim() === 'KHMH-2026-014');
    const v2Link = revLinks.find(a => a.textContent?.trim() === 'KHMH-2026-014-R2');
    const openV1Btn = revLinks.find(a => a.textContent?.trim() === 'Mở phiên bản');
    expect(v1Link?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014');
    expect(v2Link?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014-R2');
    expect(openV1Btn?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-014');
  });

  it('filters lines table in real time via SearchBar (diacritic-insensitive) and clears filter', async () => {
    const plan = makePlanDetail({
      lines: [
        {
          id: 101,
          lineNo: 1,
          materialCode: 'VT-THEP-I300',
          productName: 'Thép hình I300x150x6.5x9',
          spec: 'SS400 · dài 12m',
          unit: 'Cây',
          quantity: 120,
          systemName: 'Kết cấu thép',
          category: 'Vật tư chính',
          materialGroup: 'Thép hình',
          proposalSupplierName: 'Công ty Thép Hòa Phát',
          purchaseSupplierName: 'Công ty Thép Hòa Phát',
          orderedQty: 60,
          receivedQty: 20,
          defectQty: 0,
          remainingOrderableQty: 60,
          quotes: [],
          pos: [],
        },
        {
          id: 102,
          lineNo: 2,
          materialCode: 'VT-ONG-D110',
          productName: 'Ống nhựa uPVC D110',
          spec: 'PN10 · dài 4m',
          unit: 'Cây',
          quantity: 50,
          systemName: 'Cấp thoát nước',
          category: 'Vật tư phụ',
          materialGroup: 'Ống nhựa cấp thoát',
          proposalSupplierName: 'Nhựa Bình Minh',
          purchaseSupplierName: 'Nhựa Bình Minh',
          orderedQty: 0,
          receivedQty: 0,
          defectQty: 0,
          remainingOrderableQty: 50,
          quotes: [],
          pos: [],
        },
      ],
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    await renderPlanDetail();

    const searchInput = container.querySelector('input[aria-label="Tìm kiếm dòng hàng trong KHMH"]') as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    // Diacritic-insensitive search matching "Ống nhựa uPVC D110"
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'ong nhua');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const linesCard = container.querySelector('section[aria-label="Danh sách mặt hàng"]')!;
    expect(linesCard.textContent).toContain('Hiển thị 1 / 2 dòng');
    expect(linesCard.textContent).toContain('VT-ONG-D110');
    expect(linesCard.textContent).not.toContain('VT-THEP-I300');
    expect(linesCard.querySelector('tbody tr td:first-child')?.textContent?.trim()).toBe('1');

    const clearBtn = findButtonByText(linesCard as HTMLElement, 'Xóa bộ lọc');
    await act(async () => {
      clearBtn.click();
    });

    expect(linesCard.textContent).toContain('VT-THEP-I300');
    expect(linesCard.textContent).toContain('VT-ONG-D110');
    expect(linesCard.textContent).not.toContain('Hiển thị 1 / 2 dòng');

    // Matches materialGroup ("Ống nhựa cấp thoát")
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'cap thoat');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(linesCard.textContent).toContain('Hiển thị 1 / 2 dòng');
    expect(linesCard.textContent).toContain('VT-ONG-D110');
    expect(linesCard.textContent).not.toContain('VT-THEP-I300');
  });

  it('pins sticky floating table headers below fixed .nv-header for related POs, revisions, and material lines', async () => {
    const makeRect = (top: number, left: number, width: number, height: number): DOMRect => ({
      x: left,
      y: top,
      top,
      left,
      right: left + width,
      bottom: top + height,
      width,
      height,
      toJSON: () => ({}),
    } as DOMRect);

    const chromeHeader = document.createElement('header');
    chromeHeader.className = 'nv-header';
    chromeHeader.style.position = 'fixed';
    document.body.append(chromeHeader);

    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this === chromeHeader) return makeRect(0, 0, 1440, 60);
      if (this.classList.contains('erp-table-shell__scroll')) {
        return makeRect(20, 240, 1160, 500);
      }
      if (this.tagName === 'TABLE') {
        const isLines = this.classList.contains('pur-detail__lines-table');
        return makeRect(20, 240, isLines ? 2200 : 1160, 500);
      }
      if (this.tagName === 'THEAD') {
        const table = this.closest('table');
        const isLines = table?.classList.contains('pur-detail__lines-table');
        return makeRect(20, 240, isLines ? 2200 : 1160, 44);
      }
      if (this.tagName === 'TBODY') {
        const table = this.closest('table');
        const isLines = table?.classList.contains('pur-detail__lines-table');
        return makeRect(64, 240, isLines ? 2200 : 1160, 456);
      }
      if (this.tagName === 'TH') {
        return makeRect(20, 240, 100, 44);
      }
      return makeRect(0, 0, 0, 0);
    });

    try {
      const plan = makePlanDetail({
        revisions: [
          {
            code: 'KHMH-2026-014',
            revisionNumber: 1,
            status: 'approved',
            isLatestRevision: true,
            createdAt: '2026-11-10T08:00:00Z',
            createdByName: 'Nguyễn Thị Lan Anh',
            purchaseTotal: 168_000_000,
          },
        ],
      });
      vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
      await renderPlanDetail();

      await act(async () => {
        window.dispatchEvent(new Event('scroll'));
      });

      const stickyFloats = document.body.querySelectorAll('.erp-table-shell__sticky-float');
      expect(stickyFloats.length).toBe(3);

      const stickyRelatedPo = document.body.querySelector('.erp-table-shell__sticky-table.pur-detail__related-po-table');
      const stickyRevisions = document.body.querySelector('.erp-table-shell__sticky-table.pur-rev-table');
      const stickyLines = document.body.querySelector('.erp-table-shell__sticky-table.pur-detail__lines-table');
      expect(stickyRelatedPo).toBeTruthy();
      expect(stickyRevisions).toBeTruthy();
      expect(stickyLines).toBeTruthy();
      const stickyLinesThs = stickyLines?.querySelectorAll('thead th.pur-detail__th') ?? [];
      expect(stickyLinesThs.length).toBe(34);
      expect(stickyLinesThs[stickyLinesThs.length - 1]?.classList.contains('pur-detail__th--track')).toBe(true);
      expect(stickyLinesThs[stickyLinesThs.length - 1]?.textContent).toBe('Ngày TT');
    } finally {
      rectSpy.mockRestore();
      chromeHeader.remove();
    }
  });

  it('displays factoryIssuedQty and generalIssuedQty pills when > 0', async () => {
    const base = makePlanDetail();
    const plan = makePlanDetail({
      lines: [
        {
          ...base.lines[0],
          factoryIssuedQty: 5,
          generalIssuedQty: 3,
        },
      ],
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    await renderPlanDetail();

    expect(container.textContent).toContain('Cấp từ Kho VT phụ: 5');
    expect(container.textContent).toContain('Cấp từ Kho tồn: 3');
  });

  it('allows Admin to delete unused approved plan from detail page and navigates back, while hiding Xóa when isUsed is true or for non-admin', async () => {
    // Non-admin on approved unused plan -> no Xóa button
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(
      makePlanDetail({ status: 'approved', isUsed: false }),
    );
    await renderPlanDetail();
    expect([...container.querySelectorAll('button')].some(b => b.textContent?.trim() === 'Xóa')).toBe(false);

    // Admin on used approved plan -> no Xóa button
    client.clear();
    vi.mocked(useSession).mockReturnValue(adminSession as never);
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(
      makePlanDetail({ status: 'approved', isUsed: true }),
    );
    await renderPlanDetail();
    await flushQueries();
    expect([...container.querySelectorAll('button')].some(b => b.textContent?.trim() === 'Xóa')).toBe(false);

    // Admin on unused approved plan -> sees Xóa, confirms, calls delete(code) and navigates back
    client.clear();
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(
      makePlanDetail({ status: 'approved', isUsed: false }),
    );
    vi.mocked(purchasePlansService.delete).mockResolvedValue(undefined);
    await renderPlanDetail();
    await flushQueries();

    const deleteBtn = findButtonByText(container, 'Xóa');
    act(() => {
      deleteBtn.click();
    });

    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Xóa phiếu?');
    expect(dialog.textContent).toContain(
      'Xóa KHMH-2026-014? Chỉ xóa được khi phiếu chưa sử dụng (chưa phát sinh đơn mua hàng, phiếu kho hay phiên bản kế thừa).',
    );

    const confirmBtn = findButtonByText(dialog, 'Xóa');
    await act(async () => {
      confirmBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.delete).toHaveBeenCalledWith('KHMH-2026-014');
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/plans', { replace: true });
  });

  it('does not refetch getByCode or supplier-material-risks after deleting a plan from detail page', async () => {
    vi.mocked(useSession).mockReturnValue(adminSession as never);
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(
      makePlanDetail({ status: 'approved', isUsed: false }),
    );
    vi.mocked(purchasePlansService.delete).mockResolvedValue(undefined);

    await renderPlanDetail();
    expect(purchasePlansService.getByCode).toHaveBeenCalledTimes(1);
    expect(purchasePlansService.lookupSupplierMaterialRisks).toHaveBeenCalledTimes(1);

    const deleteBtn = findButtonByText(container, 'Xóa');
    act(() => {
      deleteBtn.click();
    });

    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    const confirmBtn = findButtonByText(dialog, 'Xóa');
    await act(async () => {
      confirmBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.delete).toHaveBeenCalledWith('KHMH-2026-014');
    expect(purchasePlansService.getByCode).toHaveBeenCalledTimes(1);
    expect(purchasePlansService.lookupSupplierMaterialRisks).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/plans', { replace: true });
  });

  it('avoids duplicate PHIÊN BẢN KHMH strip label when both legacy revisions and in-place revisions exist', async () => {
    const plan = makePlanDetail({
      code: 'KHMH-2026-014-R2',
      status: 'approved',
      revisionNumber: 2,
      currentRevisionNumber: 2,
      isLatestRevision: true,
      revisions: [
        {
          code: 'KHMH-2026-014',
          revisionNumber: 1,
          status: 'superseded',
          isLatestRevision: false,
          createdAt: '2026-11-10T08:00:00Z',
          createdByName: 'Nguyễn Thị Lan Anh',
          purchaseTotal: 168_000_000,
        },
        {
          code: 'KHMH-2026-014-R2',
          revisionNumber: 2,
          status: 'approved',
          isLatestRevision: true,
          createdAt: '2026-11-15T10:30:00Z',
          createdByName: 'Trần Văn Hùng',
          purchaseTotal: 175_000_000,
          supersedesPlanCode: 'KHMH-2026-014',
        },
      ],
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.listRevisions).mockResolvedValue([
      {
        id: 31,
        planCode: 'KHMH-2026-014-R2',
        revisionNumber: 2,
        status: 'approved',
        budgetTotal: 185_000_000,
        previousBudgetTotal: 185_000_000,
        createdAt: '2026-12-15T08:00:00Z',
        lines: [],
        diffLines: [],
      },
    ]);

    await renderPlanDetail('/purchasing/plans/KHMH-2026-014-R2');

    const stripLabels = [...container.querySelectorAll('.pur-rev-strip__label')].map(el =>
      el.textContent?.trim(),
    );
    expect(stripLabels).toEqual(['PHIÊN BẢN KHMH', 'Lịch sử mã cũ']);
  });

  it('auto-opens PlanRevisionModal from ?revisionId query param and clears ?revisionId cleanly on close', async () => {
    const plan = makePlanDetail({
      code: 'KHMH-2026-014',
      status: 'approved',
      currentRevisionNumber: 1,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(plan);
    vi.mocked(purchasePlansService.listRevisions).mockResolvedValue([
      {
        id: 27,
        planCode: 'KHMH-2026-014',
        revisionNumber: 2,
        status: 'pending_l2',
        reason: 'Điều chỉnh khối lượng thép',
        budgetTotal: 190_000_000,
        previousBudgetTotal: 185_000_000,
        createdAt: '2026-12-20T08:00:00Z',
        lines: [],
        diffLines: [],
      },
    ]);

    function LocationProbe() {
      const loc = useLocation();
      return createElement('span', { 'data-testid': 'location-search' }, loc.search);
    }

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: ['/purchasing/plans/KHMH-2026-014?revisionId=27'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/purchasing/plans/:code',
                element: createElement(
                  'div',
                  null,
                  createElement(LocationProbe),
                  createElement(PurchasePlanDetailPage),
                ),
              }),
            ),
          ),
        ),
      );
    });
    await flushQueries();

    const searchProbe = container.querySelector('[data-testid="location-search"]') as HTMLElement;
    expect(searchProbe.textContent).toBe('?revisionId=27');

    const modalDialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(modalDialog).toBeTruthy();
    expect(modalDialog.textContent).toContain('Điều chỉnh KHMH KHMH-2026-014 · v2');

    const closeBtn = findButtonByText(modalDialog, 'Đóng');
    await act(async () => {
      closeBtn.click();
    });
    await flushQueries();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(searchProbe.textContent).toBe('');
  });
});
