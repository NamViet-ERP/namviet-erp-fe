import { act, createElement } from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import process from 'node:process';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { factoryPurchasingService } from '../../services/factoryPurchasingService';
import { purchasePlansService } from '../../services/purchasePlansService';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import { projectsService } from '../../services/projectsService';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import { showToast } from '../../components/ui/Toast';
import FactoryPurchasingPage from './FactoryPurchasingPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../services/factoryPurchasingService', () => ({
  factoryPurchasingService: {
    getSummary: vi.fn(),
    getStock: vi.fn(),
    getProjectPlanLines: vi.fn(),
    getProjectExports: vi.fn(),
    downloadProjectExportsExcel: vi.fn(),
  },
}));

vi.mock('../../services/purchasePlansService', () => ({
  purchasePlansService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    submit: vi.fn(),
    approveL1: vi.fn(),
    approveL2: vi.fn(),
    reject: vi.fn(),
    remake: vi.fn(),
  },
}));

vi.mock('../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    list: vi.fn(),
    approve: vi.fn(),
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

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
}));

vi.mock('../../components/purchasing/CreatePurchasePlanModal', () => ({
  default: ({
    open,
    kind,
    targetScope,
  }: {
    open: boolean;
    kind?: string;
    targetScope?: string;
  }) =>
    open
      ? createElement(
          'div',
          { role: 'dialog', 'data-testid': 'factory-plan-modal' },
          `CreateModal:${kind}:${targetScope}`,
        )
      : null,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

describe('FactoryPurchasingPage characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();

    vi.mocked(factoryPurchasingService.getSummary).mockResolvedValue({
      totalPoAmount: 450_000_000,
      totalImportedValue: 320_000_000,
      totalPaidAmount: 210_000_000,
      currentStockQty: 145,
      currentStockValue: 185_000_000,
      totalAllocatedToProjectsValue: 135_000_000,
    });

    vi.mocked(factoryPurchasingService.getStock).mockResolvedValue([
      {
        materialCode: 'VT-BULONG-M16',
        materialName: 'Bu lông neo M16x300 mạ kẽm',
        unit: 'Bộ',
        actualQty: 120,
        availableQty: 110,
        latestPrice: 42_000,
        totalValue: 5_040_000,
      },
      {
        materialCode: 'VT-QUEHAN-32',
        materialName: 'Que hàn Kim Tín 3.2mm',
        unit: 'Kg',
        actualQty: 25,
        availableQty: 25,
        latestPrice: 36_000,
        totalValue: 900_000,
      },
    ]);

    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        {
          code: 'KHMH-NM-2026-001',
          projectCode: null,
          projectName: null,
          targetScope: 'factory',
          targetWarehouseId: 'wh-factory',
          createdAt: '2026-11-20T08:00:00Z',
          budgetTotal: 200_000_000,
          proposalTotal: 195_000_000,
          purchaseTotal: 190_000_000,
          paidTotal: 100_000_000,
          status: 'approved',
          kind: 'plan',
          revisionNumber: 1,
          isLatestRevision: true,
          note: 'Vật tư phụ xưởng cơ khí Q4',
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    vi.mocked(purchaseOrdersService.list).mockResolvedValue({
      items: [
        {
          code: 'PO-NM-2026-001',
          planCode: 'KHMH-NM-2026-001',
          projectCode: null,
          projectName: null,
          targetScope: 'factory',
          targetWarehouseId: 'wh-factory',
          supplierId: 12,
          supplierName: 'Công ty TNHH Kim Khí Miền Nam',
          orderDate: '2026-11-21',
          createdAt: '2026-11-21T09:00:00Z',
          totalAmount: 190_000_000,
          approvalStatus: 'approved',
          orderPlacementStatus: 'placed',
          deliveryStatus: 'partial',
          paymentStatus: 'unpaid',
          paymentWarning: false,
          note: 'Giao về Kho Nhà máy',
          supplierPaymentTermsDays: 30,
          paymentDueDate: '2026-12-21',
          approvedByName: 'Trần Giám Đốc',
          approvedAt: '2026-11-21T10:00:00Z',
          placedByName: 'Nguyễn Cung Ứng',
          placedAt: '2026-11-21T11:00:00Z',
          createdByName: 'Nguyễn Cung Ứng',
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    vi.mocked(factoryPurchasingService.getProjectExports).mockResolvedValue({
      rows: [
        {
          projectCode: 'DA-VSIP3',
          projectName: 'Nhà máy Mayzer VSIP III',
          materialCode: 'VT-BULONG-M16',
          materialName: 'Bu lông neo M16x300 mạ kẽm',
          unit: 'Bộ',
          exportPurpose: 'che_tao',
          exportPurposeLabel: 'CHẾ TẠO',
          totalQty: 30,
          unitPrice: 42_000,
          totalValue: 1_260_000,
          voucherCount: 2,
        },
        {
          projectCode: 'DA-VSIP3',
          projectName: 'Nhà máy Mayzer VSIP III',
          materialCode: 'VT-QUEHAN-32',
          materialName: 'Que hàn Kim Tín 3.2mm',
          unit: 'Kg',
          exportPurpose: 'lap_dat',
          exportPurposeLabel: 'LẮP ĐẶT',
          totalQty: 15,
          unitPrice: 36_000,
          totalValue: 540_000,
          voucherCount: 1,
        },
      ],
      projects: [
        {
          projectCode: 'DA-VSIP3',
          projectName: 'Nhà máy Mayzer VSIP III',
          totalQty: 45,
          manufactureQty: 30,
          installationQty: 15,
          totalValue: 1_800_000,
          voucherCount: 3,
        },
      ],
      grandTotalQty: 45,
      grandTotalValue: 1_800_000,
    });
    vi.mocked(factoryPurchasingService.downloadProjectExportsExcel).mockResolvedValue(true);

    vi.mocked(projectsService.list).mockResolvedValue({
      items: [
        {
          projectCode: 'DA-VSIP3',
          projectName: 'Nhà máy Mayzer VSIP III',
          projectType: 'EPC',
          pmId: 'pm-1',
          pmName: 'Nguyễn Văn Minh',
          startDate: '2026-01-01T00:00:00Z',
          endDate: null,
          materialBudget: 500_000_000,
          status: 'Active',
          clientName: null,
          scMembers: null,
          stockActualQty: 0,
          stockPlannedQty: 0,
          stockReservedQty: 0,
          stockMaterialCount: 0,
          approvedImportValue: 0,
          materialBudgetRemaining: 500_000_000,
          warehouseKeepers: [],
          stage: null,
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });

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
    vi.unstubAllGlobals();
  });

  async function flushQueries() {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  async function renderPage(initialEntry = '/purchasing/factory') {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [initialEntry] },
            createElement(FactoryPurchasingPage),
          ),
        ),
      );
    });
    await flushQueries();
  }

  function clickTab(labelPrefix: string) {
    const btn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.replace(/\s+/g, ' ').trim().startsWith(labelPrefix),
    );
    expect(btn, `Expected tab "${labelPrefix}"`).toBeDefined();
    btn!.click();
  }

  it('renders 5-card Factory Cost KPI Strip and queries plans with targetScope=factory', async () => {
    await renderPage();

    expect(container.textContent).toContain('Mua hàng Kho vật tư phụ');
    expect(container.textContent).toContain('Tổng giá trị đơn hàng');
    expect(container.textContent).toContain('Đã nhập Kho vật tư phụ');
    expect(container.textContent).toContain('Đã thanh toán');
    expect(container.textContent).toContain('Giá trị tồn Kho vật tư phụ');
    expect(container.textContent).toContain('Đã phân bổ dự án');
    expect(container.textContent).toContain(formatCurrencyFull(450_000_000));
    expect(container.textContent).toContain(formatCurrencyFull(320_000_000));
    expect(container.textContent).toContain(formatCurrencyFull(210_000_000));
    expect(container.textContent).toContain(formatCurrencyFull(185_000_000));
    expect(container.textContent).toContain(formatCurrencyFull(135_000_000));
    expect(container.textContent).toContain('Số lượng tồn: 145');

    expect(purchasePlansService.list).toHaveBeenCalledWith(
      expect.objectContaining({ targetScope: 'factory', kind: 'plan' }),
    );
    expect(container.textContent).toContain('KHMH-NM-2026-001');
    expect(container.textContent).toContain('Kho vật tư phụ');
  });

  it('switches across Phát sinh, Đơn hàng (PO), Tồn kho (Giá nhập gần nhất), and Đã xuất Kho dự án tabs', async () => {
    await renderPage();

    // Tab 2: Phát sinh Kho vật tư phụ
    await act(async () => {
      clickTab('Phát sinh Kho vật tư phụ');
    });
    await flushQueries();
    expect(purchasePlansService.list).toHaveBeenCalledWith(
      expect.objectContaining({ targetScope: 'factory', kind: 'adhoc' }),
    );

    // Tab 3: Đơn hàng (PO) Kho vật tư phụ
    await act(async () => {
      clickTab('Đơn hàng (PO) Kho vật tư phụ');
    });
    await flushQueries();
    expect(purchaseOrdersService.list).toHaveBeenCalledWith(
      expect.objectContaining({ targetScope: 'factory' }),
    );
    expect(container.textContent).toContain('PO-NM-2026-001');
    expect(container.textContent).toContain('Công ty TNHH Kim Khí Miền Nam');

    // Tab 4: Tồn kho Kho vật tư phụ
    await act(async () => {
      clickTab('Tồn kho Kho vật tư phụ');
    });
    await flushQueries();
    expect(container.textContent).toContain('Giá nhập gần nhất');
    expect(container.textContent).not.toContain('WAC 3 lô');
    expect(container.textContent).toContain('Chuyển vào Kho dự án');
    expect(container.textContent).toContain('VT-BULONG-M16');
    expect(container.textContent).toContain('Bu lông neo M16x300 mạ kẽm');
    expect(container.textContent).toContain(formatCurrencyFull(42_000));
    expect(container.textContent).toContain(formatCurrencyFull(5_040_000));
    expect(container.textContent).toContain('VT-QUEHAN-32');

    // Tab 5: Đã xuất Kho dự án
    await act(async () => {
      clickTab('Đã xuất Kho dự án');
    });
    await flushQueries();
    expect(factoryPurchasingService.getProjectExports).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Nhà máy Mayzer VSIP III');
    expect(container.textContent).toContain('CHẾ TẠO');
    expect(container.textContent).toContain('LẮP ĐẶT');
    expect(container.textContent).toContain(formatCurrencyFull(1_800_000));

    // Filter by Mục đích xuất = CHẾ TẠO
    const cheTaoRadio = [...container.querySelectorAll('[role="radiogroup"] button')].find(
      b => b.textContent?.trim() === 'CHẾ TẠO',
    ) as HTMLButtonElement;
    expect(cheTaoRadio).toBeDefined();
    await act(async () => {
      cheTaoRadio.click();
    });
    await flushQueries();
    expect(factoryPurchasingService.getProjectExports).toHaveBeenLastCalledWith(
      expect.objectContaining({ exportPurpose: 'che_tao' }),
    );

    // Export Excel with saveBlob guard
    const exportBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xuất Excel'),
    ) as HTMLButtonElement;
    expect(exportBtn).toBeDefined();
    await act(async () => {
      exportBtn.click();
    });
    expect(factoryPurchasingService.downloadProjectExportsExcel).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith('success', 'Đã xuất báo cáo vật tư xuất Kho dự án.');

    vi.mocked(showToast).mockClear();
    vi.mocked(factoryPurchasingService.downloadProjectExportsExcel).mockResolvedValueOnce(false);
    await act(async () => {
      exportBtn.click();
    });
    expect(showToast).not.toHaveBeenCalledWith('success', expect.anything());
  });

  it('renders honest empty state on Đã xuất Kho dự án tab when API returns empty report', async () => {
    vi.mocked(factoryPurchasingService.getProjectExports).mockResolvedValue({
      rows: [],
      projects: [],
      grandTotalQty: 0,
      grandTotalValue: 0,
    });
    await renderPage('/purchasing/factory?tab=project-exports');
    expect(container.textContent).toContain(
      'Chưa có vật tư nào được chuyển từ Kho vật tư phụ vào Kho dự án.',
    );
  });

  it('opens CreatePurchasePlanModal with targetScope=factory', async () => {
    await renderPage();

    const createBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Tạo KHMH Kho vật tư phụ'),
    ) as HTMLButtonElement;
    expect(createBtn).toBeDefined();

    await act(async () => {
      createBtn.click();
    });

    const modal = container.querySelector('[data-testid="factory-plan-modal"]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toBe('CreateModal:plan:factory');
  });

  it('stretches all KPI cards to equal height in .dashboard-kpi-grid.erp-metrics-strip', () => {
    const cssPath = path.resolve(process.cwd(), 'src/styles/shared-kit.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    expect(css).toMatch(/\.dashboard-kpi-grid\.erp-metrics-strip\s*\{[^}]*align-items:\s*stretch;/s);
    const stripMatch = css.match(/\.dashboard-kpi-grid\.erp-metrics-strip\s*>\s*\*\s*\{[^}]*\}/s);
    expect(stripMatch).not.toBeNull();
    if (!stripMatch) return;
    expect(stripMatch[0]).toMatch(/height:\s*auto;/);
    expect(stripMatch[0]).toMatch(/align-self:\s*stretch;/);
    expect(stripMatch[0]).not.toMatch(/height:\s*100%/);
  });
});
