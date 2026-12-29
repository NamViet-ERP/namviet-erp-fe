import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WarehouseReportsPage from './WarehouseReportsPage';

const mockMovementSummary = vi.fn();
const mockStock = vi.fn();
const mockPending = vi.fn();
const mockAccountingSummary = vi.fn();
const mockProjectXntSummary = vi.fn();
const mockProjectXntDetail = vi.fn();
const mockCompanyTotal = vi.fn();
const mockDownloadAccountingWorkbook = vi.fn();
const mockUseCanViewWmsPrices = vi.fn();
const mockShowToast = vi.fn();

vi.mock('../../components/ui/Toast', () => ({
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => mockUseCanViewWmsPrices(),
}));

vi.mock('../../services/reportsService', () => ({
  reportsService: {
    movementSummary: (...args: unknown[]) => mockMovementSummary(...args),
    stock: (...args: unknown[]) => mockStock(...args),
    pending: (...args: unknown[]) => mockPending(...args),
    accountingSummary: (...args: unknown[]) => mockAccountingSummary(...args),
    projectXntSummary: (...args: unknown[]) => mockProjectXntSummary(...args),
    projectXntDetail: (...args: unknown[]) => mockProjectXntDetail(...args),
    companyTotal: (...args: unknown[]) => mockCompanyTotal(...args),
    downloadMovementSummary: vi.fn(),
    downloadStock: vi.fn(),
    downloadPending: vi.fn(),
    downloadAccountingWorkbook: (...args: unknown[]) => mockDownloadAccountingWorkbook(...args),
  },
}));

vi.mock('../../hooks/useProjects', () => ({
  useProjects: () => ({
    data: { items: [], total: 0, page: 1, pageSize: 100 },
    isLoading: false,
  }),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

const currentDir = path.dirname(fileURLToPath(import.meta.url));

describe('WarehouseReportsPage movement summary KPI strip', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);

    mockUseCanViewWmsPrices.mockReturnValue(true);
    mockShowToast.mockReset();

    mockMovementSummary.mockResolvedValue({
      importCount: 12,
      importValue: 84_104_600,
      exportCount: 8,
      exportValue: 52_350_000,
      transferCount: 3,
    });
    mockStock.mockResolvedValue([]);
    mockPending.mockResolvedValue({
      importCount: 0,
      exportCount: 0,
      transferCount: 0,
      stocktakeCount: 0,
      items: [],
    });
    mockAccountingSummary.mockResolvedValue({
      dateFrom: null,
      dateTo: null,
      rows: [],
    });
    mockProjectXntSummary.mockResolvedValue([]);
    mockProjectXntDetail.mockResolvedValue([]);
    mockCompanyTotal.mockResolvedValue([]);
    mockDownloadAccountingWorkbook.mockResolvedValue(true);
  });

  afterEach(async () => {
    await act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders 5 movement KPI cards inside MetricsStrip with warehouse-movement-strip class when user can view prices', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            null,
            createElement(WarehouseReportsPage),
          ),
        ),
      );
    });

    await vi.waitFor(() => {
      const stripEl = container.querySelector('[aria-label="Tổng hợp nhập xuất theo kỳ"]');
      expect(stripEl?.querySelectorAll('.kpi-card__label').length).toBe(5);
    });

    const strip = container.querySelector('[aria-label="Tổng hợp nhập xuất theo kỳ"]');
    expect(strip).not.toBeNull();
    expect(strip?.className).toContain('erp-metrics-strip');
    expect(strip?.className).toContain('erp-metrics-strip--cols-5');
    expect(strip?.className).toContain('warehouse-movement-strip');

    const cards = strip?.querySelectorAll('.kpi-card');
    expect(cards?.length).toBe(5);

    const labels = Array.from(strip?.querySelectorAll('.kpi-card__label') ?? []).map(el =>
      el.textContent?.trim(),
    );
    expect(labels).toEqual([
      'Phiếu nhập',
      'Giá trị nhập',
      'Phiếu xuất',
      'Giá trị xuất',
      'Phiếu chuyển',
    ]);

    const values = Array.from(strip?.querySelectorAll('.kpi-card__value') ?? []).map(el =>
      el.textContent?.replace(/\u00a0/g, ' ').trim(),
    );
    expect(values).toEqual([
      '12',
      '84.104.600 VNĐ',
      '8',
      '52.350.000 VNĐ',
      '3',
    ]);
  });

  it('omits Giá trị nhập and Giá trị xuất and renders 3 KPI cards when user lacks price visibility', async () => {
    mockUseCanViewWmsPrices.mockReturnValue(false);

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            null,
            createElement(WarehouseReportsPage),
          ),
        ),
      );
    });

    await vi.waitFor(() => {
      const stripEl = container.querySelector('[aria-label="Tổng hợp nhập xuất theo kỳ"]');
      expect(stripEl?.querySelectorAll('.kpi-card__label').length).toBe(3);
    });

    const strip = container.querySelector('[aria-label="Tổng hợp nhập xuất theo kỳ"]');
    expect(strip).not.toBeNull();
    expect(strip?.className).toContain('erp-metrics-strip--cols-3');
    expect(strip?.className).not.toContain('warehouse-movement-strip');

    const labels = Array.from(strip?.querySelectorAll('.kpi-card__label') ?? []).map(el =>
      el.textContent?.trim(),
    );
    expect(labels).toEqual([
      'Phiếu nhập',
      'Phiếu xuất',
      'Phiếu chuyển',
    ]);
    expect(labels).not.toContain('Giá trị nhập');
    expect(labels).not.toContain('Giá trị xuất');

    const values = Array.from(strip?.querySelectorAll('.kpi-card__value') ?? []).map(el =>
      el.textContent?.replace(/\u00a0/g, ' ').trim(),
    );
    expect(values).toEqual(['12', '8', '3']);
  });

  it('enforces proportional 5-column desktop layout and no mid-word VNĐ break in CSS', () => {
    const componentsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components.css'),
      'utf-8',
    );
    const dashboardChartsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/dashboard-charts.css'),
      'utf-8',
    );

    const kpiValueMatch = componentsCss.match(/\.kpi-card__value\s*\{[^}]*\}/);
    expect(kpiValueMatch?.[0]).toContain('overflow-wrap: break-word;');
    expect(kpiValueMatch?.[0]).not.toContain('overflow-wrap: anywhere;');

    expect(dashboardChartsCss).toContain('.erp-metrics-strip.warehouse-movement-strip');
    expect(dashboardChartsCss).toContain(
      'grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.55fr) minmax(0, 0.72fr) minmax(0, 1.55fr) minmax(0, 0.72fr);',
    );
    const movementCardMatch = dashboardChartsCss.match(
      /\.erp-metrics-strip\.warehouse-movement-strip\s+\.kpi-card\s*\{[^}]*\}/s,
    );
    expect(movementCardMatch).not.toBeNull();
    if (!movementCardMatch) return;
    expect(movementCardMatch[0]).toContain('height: auto;');
    expect(movementCardMatch[0]).toContain('align-self: stretch;');
    expect(movementCardMatch[0]).not.toMatch(/height:\s*100%/);
    expect(dashboardChartsCss).toContain('white-space: nowrap;');
    expect(dashboardChartsCss).toContain('overflow-wrap: normal;');
    expect(dashboardChartsCss).toContain('font-size: clamp(1.125rem, 1.45vw, 1.5rem);');
    expect(dashboardChartsCss).toContain('@media (max-width: 1023px)');
    expect(dashboardChartsCss).toContain('grid-template-columns: repeat(2, minmax(0, 1fr));');
    expect(dashboardChartsCss).toContain('font-size: clamp(1.05rem, 3.2vw, 1.35rem);');
  });

  it('passes openVoucherCode in router state when clicking a pending voucher code link', async () => {
    mockPending.mockResolvedValue({
      importCount: 1,
      exportCount: 1,
      transferCount: 0,
      stocktakeCount: 0,
      items: [
        {
          kind: 'import',
          voucherCode: 'NK-0039',
          date: '12/12/2026',
          createdBy: 'Nguyễn Văn Hùng',
          project: 'DA-CRM2',
        },
        {
          kind: 'export',
          voucherCode: 'XK-0012',
          date: '12/12/2026',
          createdBy: 'Trần Thị Mai',
          project: 'DA-VSIP3',
        },
      ],
    });

    let capturedLocation: { pathname: string; state: unknown } | null = null;
    function LocationCapture() {
      const loc = useLocation();
      capturedLocation = { pathname: loc.pathname, state: loc.state };
      return null;
    }

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ['/warehouse/reports'] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: '/warehouse/reports', element: createElement(WarehouseReportsPage) }),
              createElement(Route, { path: '/warehouse/import', element: createElement(LocationCapture) }),
              createElement(Route, { path: '/warehouse/export', element: createElement(LocationCapture) }),
            ),
          ),
        ),
      );
    });

    let nkLink: HTMLAnchorElement | undefined;
    await vi.waitFor(() => {
      nkLink = [...container.querySelectorAll('a')].find(a => a.textContent?.trim() === 'NK-0039');
      expect(nkLink).toBeDefined();
    });

    await act(async () => {
      nkLink!.click();
    });

    expect(capturedLocation).toEqual({
      pathname: '/warehouse/import',
      state: { openVoucherCode: 'NK-0039' },
    });
  });

  it('renders Accounting XNT 4 tabs, respects price visibility, filters by sourceType, and exports 4-sheet workbook', async () => {
    mockAccountingSummary.mockResolvedValue({
      dateFrom: null,
      dateTo: null,
      rows: [
        {
          warehouseId: 'wh-general',
          warehouseName: 'Vật tư chính',
          materialCode: 'VT-THEP-001',
          materialName: 'Thép hình H300',
          unit: 'Cây',
          openingQty: 10,
          openingValue: 50_000_000,
          importQty: 5,
          importValue: 25_000_000,
          exportQty: 3,
          exportValue: 15_000_000,
          closingQty: 12,
          closingValue: 60_000_000,
        },
      ],
    });
    mockProjectXntSummary.mockResolvedValue([
      {
        projectCode: 'DA-2026-RM2',
        projectName: 'Dự án Cầu Rạch Miễu 2',
        materialCode: 'VT-THEP-001',
        materialName: 'Thép hình H300',
        unit: 'Cây',
        sourceType: 'direct',
        importWarehouseName: 'Đưa thẳng công trình',
        exportWarehouseName: 'Kho dự án RM2',
        openingQty: 0,
        openingValue: 0,
        importQty: 20,
        importValue: 100_000_000,
        exportQty: 10,
        exportValue: 50_000_000,
        closingQty: 10,
        closingValue: 50_000_000,
      },
    ]);
    mockProjectXntDetail.mockResolvedValue([
      {
        projectCode: 'DA-2026-RM2',
        projectName: 'Dự án Cầu Rạch Miễu 2',
        approvedDate: '15/12/2026',
        ticketCode: 'NK-2026-010',
        materialCode: 'VT-THEP-001',
        materialName: 'Thép hình H300',
        unit: 'Cây',
        warehouseName: 'Kho dự án RM2',
        sourceType: 'warehouse',
        supplierName: 'Công ty Thép Hòa Phát',
        invoiceNumber: 'HD-2026-088',
        exportPurpose: 'che_tao',
        exportPurposeLabel: 'CHẾ TẠO',
        createdBy: 'Nguyễn Văn Thành',
        approvedBy: 'Trần Minh Quang',
        importQty: 10,
        importUnitPrice: 5_000_000,
        importAmount: 50_000_000,
        exportQty: 0,
        exportUnitPrice: 0,
        exportAmount: 0,
      },
      {
        projectCode: 'DA-2026-RM2',
        projectName: 'Dự án Cầu Rạch Miễu 2',
        approvedDate: '16/12/2026',
        ticketCode: 'XK-2026-015',
        materialCode: 'VT-THEP-001',
        materialName: 'Thép hình H300',
        unit: 'Cây',
        warehouseName: 'Kho dự án RM2',
        sourceType: 'warehouse',
        supplierName: null,
        invoiceNumber: null,
        exportPurpose: null,
        exportPurposeLabel: null,
        createdBy: null,
        approvedBy: null,
        importQty: 0,
        importUnitPrice: 0,
        importAmount: 0,
        exportQty: 4,
        exportUnitPrice: 5_000_000,
        exportAmount: 20_000_000,
      },
    ]);
    mockCompanyTotal.mockResolvedValue([
      {
        materialCode: 'VT-THEP-001',
        materialName: 'Thép hình H300',
        unit: 'Cây',
        generalQty: 12,
        generalValue: 60_000_000,
        projectQty: 8,
        projectValue: 40_000_000,
        factoryQty: 5,
        factoryValue: 22_500_000,
        totalQty: 25,
        totalValue: 122_500_000,
      },
    ]);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(WarehouseReportsPage)),
        ),
      );
    });

    await vi.waitFor(() => {
      const normalized = container.textContent?.replace(/\u00a0/g, ' ') ?? '';
      expect(normalized).toContain('Báo cáo Xuất – Nhập – Tồn (Mẫu Kế toán)');
      expect(normalized).toContain('Vật tư chính');
      expect(normalized).toContain('60.000.000 VNĐ');
    });

    // Switch to Tab 2: Tổng Xuất – Nhập – Tồn dự án
    const tab2 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Tổng Xuất – Nhập – Tồn dự án'),
    ) as HTMLButtonElement;
    expect(tab2).toBeDefined();
    await act(async () => {
      tab2.click();
    });

    await vi.waitFor(() => {
      expect(mockProjectXntSummary).toHaveBeenCalled();
      expect(container.textContent).toContain('Dự án Cầu Rạch Miễu 2');
      expect(container.textContent).toContain('Xuất thẳng công trình');
    });

    // Verify aligned .erp-filter-row + .erp-filter-field + SegmentedFilter
    const sourceGroup = container.querySelector('[role="radiogroup"].erp-segmented[aria-label="Lọc nguồn vật tư Xuất – Nhập – Tồn"]');
    expect(sourceGroup).not.toBeNull();
    expect(sourceGroup?.closest('.erp-filter-field')?.querySelector('.erp-filter-field__label')?.textContent).toBe('Nguồn vật tư');
    expect(sourceGroup?.closest('.erp-filter-row')).not.toBeNull();

    // Click Source Type segmented pill "Xuất thẳng công trình"
    const directPill = [...container.querySelectorAll('[aria-label="Lọc nguồn vật tư Xuất – Nhập – Tồn"] button')].find(
      btn => btn.textContent?.trim() === 'Xuất thẳng công trình',
    ) as HTMLButtonElement;
    expect(directPill).toBeDefined();
    await act(async () => {
      directPill.click();
    });

    await vi.waitFor(() => {
      expect(mockProjectXntSummary).toHaveBeenLastCalledWith(
        expect.objectContaining({ sourceType: 'direct' }),
      );
    });

    // Switch to Tab 3: Chi tiết Xuất – Nhập – Tồn dự án
    const tab3 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Chi tiết Xuất – Nhập – Tồn dự án'),
    ) as HTMLButtonElement;
    expect(tab3).toBeDefined();
    await act(async () => {
      tab3.click();
    });

    await vi.waitFor(() => {
      const normalized = container.textContent?.replace(/\u00a0/g, ' ') ?? '';
      expect(mockProjectXntDetail).toHaveBeenCalled();
      expect(normalized).toContain('Người lập');
      expect(normalized).toContain('Người duyệt');
      expect(normalized).toContain('NK-2026-010');
      expect(normalized).toContain('Nguyễn Văn Thành');
      expect(normalized).toContain('Trần Minh Quang');
      expect(normalized).toContain('XK-2026-015');
      expect(normalized).toContain('Công ty Thép Hòa Phát');
      expect(normalized).toContain('HD-2026-088');
      expect(normalized).toContain('CHẾ TẠO');
      expect(normalized).toContain('5.000.000 VNĐ');
    });

    // Search filter matches createdBy / approvedBy in Tab 3
    const detailSearchInput = container.querySelector(
      'input[placeholder="Tìm mã VT, công trình, chứng từ, NCC, hóa đơn..."]',
    ) as HTMLInputElement;
    expect(detailSearchInput).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(detailSearchInput, 'Nguyễn Văn Thành');
      detailSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
      detailSearchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain('NK-2026-010');
      expect(container.textContent).not.toContain('XK-2026-015');
    });
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(detailSearchInput, '');
      detailSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
      detailSearchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Switch to Tab 4: Tổng hợp Kho tổng
    const tab4 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Tổng hợp Kho tổng'),
    ) as HTMLButtonElement;
    expect(tab4).toBeDefined();
    await act(async () => {
      tab4.click();
    });

    await vi.waitFor(() => {
      const normalized = container.textContent?.replace(/\u00a0/g, ' ') ?? '';
      expect(mockCompanyTotal).toHaveBeenCalled();
      expect(normalized).toContain('Tổng tồn (Kho tổng)');
      expect(normalized).toContain('122.500.000 VNĐ');
    });

    // Export 4-sheet workbook
    const exportBtn = [...container.querySelectorAll('button')].find(btn =>
      btn.textContent?.includes('Xuất Excel (4 sheet)'),
    ) as HTMLButtonElement;
    expect(exportBtn).toBeDefined();
    await act(async () => {
      exportBtn.click();
    });
    expect(mockDownloadAccountingWorkbook).toHaveBeenCalledTimes(1);
    expect(mockShowToast).toHaveBeenCalledWith('success', 'Đã tải báo cáo Xuất – Nhập – Tồn Kế toán (4 sheet)');
  });

  it('hides Giá trị / Đơn giá / Thành tiền columns in Accounting XNT tables when user lacks price visibility', async () => {
    mockUseCanViewWmsPrices.mockReturnValue(false);
    mockAccountingSummary.mockResolvedValue({
      dateFrom: null,
      dateTo: null,
      rows: [
        {
          warehouseId: 'wh-general',
          warehouseName: 'Kho tồn',
          materialCode: 'VT-THEP-001',
          materialName: 'Thép hình H300',
          unit: 'Cây',
          openingQty: 10,
          openingValue: 50_000_000,
          importQty: 5,
          importValue: 25_000_000,
          exportQty: 3,
          exportValue: 15_000_000,
          closingQty: 12,
          closingValue: 60_000_000,
        },
      ],
    });
    mockCompanyTotal.mockResolvedValue([
      {
        materialCode: 'VT-THEP-001',
        materialName: 'Thép hình H300',
        unit: 'Cây',
        generalQty: 12,
        generalValue: 60_000_000,
        projectQty: 8,
        projectValue: 40_000_000,
        factoryQty: 5,
        factoryValue: 22_500_000,
        totalQty: 25,
        totalValue: 122_500_000,
      },
    ]);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(WarehouseReportsPage)),
        ),
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Kho tồn');
    });

    expect(container.textContent).not.toContain('Giá trị');
    expect(container.textContent).not.toContain('60.000.000 VNĐ');

    const tab4 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Tổng hợp Kho tổng'),
    ) as HTMLButtonElement;
    await act(async () => {
      tab4.click();
    });
    await vi.waitFor(() => {
      expect(mockCompanyTotal).toHaveBeenCalled();
      expect(container.textContent).toContain('Tổng tồn (Kho tổng)');
    });
    expect(container.textContent).not.toContain('Giá trị');
    expect(container.textContent).not.toContain('122.500.000 VNĐ');
  });

  it('renders error alert cleanly without crashing when Accounting XNT APIs reject', async () => {
    mockAccountingSummary.mockRejectedValue(new Error('Network error summary'));
    mockProjectXntSummary.mockRejectedValue(new Error('Network error project summary'));
    mockProjectXntDetail.mockRejectedValue(new Error('Network error project detail'));

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(WarehouseReportsPage)),
        ),
      );
    });

    // Tab 1 error
    await vi.waitFor(() => {
      const alerts = [...container.querySelectorAll('[role="alert"]')];
      expect(alerts.length).toBeGreaterThanOrEqual(1);
    });

    // Tab 2 error
    const tab2 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Tổng Xuất – Nhập – Tồn dự án'),
    ) as HTMLButtonElement;
    await act(async () => {
      tab2.click();
    });
    await vi.waitFor(() => {
      expect(mockProjectXntSummary).toHaveBeenCalled();
      const alerts = [...container.querySelectorAll('[role="alert"]')];
      expect(alerts.length).toBeGreaterThanOrEqual(1);
    });

    // Tab 3 error
    const tab3 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Chi tiết Xuất – Nhập – Tồn dự án'),
    ) as HTMLButtonElement;
    await act(async () => {
      tab3.click();
    });
    await vi.waitFor(() => {
      expect(mockProjectXntDetail).toHaveBeenCalled();
      const alerts = [...container.querySelectorAll('[role="alert"]')];
      expect(alerts.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('shows error toast and re-enables Xuất Excel (4 sheet) button when downloadAccountingWorkbook rejects', async () => {
    mockDownloadAccountingWorkbook.mockRejectedValue(new Error('Export failed'));

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(WarehouseReportsPage)),
        ),
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Xuất Excel (4 sheet)');
    });

    const exportBtn = [...container.querySelectorAll('button')].find(btn =>
      btn.textContent?.includes('Xuất Excel (4 sheet)'),
    ) as HTMLButtonElement;
    expect(exportBtn).toBeDefined();

    await act(async () => {
      exportBtn.click();
    });

    await vi.waitFor(() => {
      expect(mockDownloadAccountingWorkbook).toHaveBeenCalledTimes(1);
      expect(mockShowToast).toHaveBeenCalledWith('error', expect.any(String));
    });

    expect(exportBtn.disabled).toBe(false);
    expect(exportBtn.textContent).toContain('Xuất Excel (4 sheet)');
  });

  it('renders honest empty state messages across all 4 Accounting XNT tabs when APIs return empty data', async () => {
    mockAccountingSummary.mockResolvedValue({ dateFrom: null, dateTo: null, rows: [] });
    mockProjectXntSummary.mockResolvedValue([]);
    mockProjectXntDetail.mockResolvedValue([]);
    mockCompanyTotal.mockResolvedValue([]);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(WarehouseReportsPage)),
        ),
      );
    });

    // Tab 1 empty state
    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        'Không có dữ liệu xuất nhập tồn kho công ty trong kỳ đã chọn.',
      );
    });

    // Tab 2 empty state
    const tab2 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Tổng Xuất – Nhập – Tồn dự án'),
    ) as HTMLButtonElement;
    await act(async () => {
      tab2.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        'Không có dữ liệu tổng hợp Xuất – Nhập – Tồn dự án theo bộ lọc hiện tại.',
      );
    });

    // Tab 3 empty state
    const tab3 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Chi tiết Xuất – Nhập – Tồn dự án'),
    ) as HTMLButtonElement;
    await act(async () => {
      tab3.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        'Không có chứng từ chi tiết Xuất – Nhập – Tồn dự án theo bộ lọc hiện tại.',
      );
    });

    // Tab 4 empty state
    const tab4 = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Tổng hợp Kho tổng'),
    ) as HTMLButtonElement;
    await act(async () => {
      tab4.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain(
        'Không có dữ liệu tổng hợp Kho tổng trong kỳ đã chọn.',
      );
    });
  });

  it('supports search filtering and pagination in Tồn kho theo dự án and Accounting Xuất – Nhập – Tồn tables', async () => {
    const stockData = Array.from({ length: 18 }, (_, i) => ({
      projectCode: i === 0 ? 'DA-ALPHA' : `DA-${String(i + 1).padStart(2, '0')}`,
      projectName: i === 0 ? 'Dự án Alpha' : `Công trình số ${i + 1}`,
      materialCode: i === 0 ? 'VT-SPECIAL' : `VT-${String(i + 1).padStart(3, '0')}`,
      materialName: i === 0 ? 'Tủ điện phân phối MSB' : `Vật tư ${i + 1}`,
      unit: 'Cái',
      qty: i + 10,
    }));
    mockStock.mockResolvedValue(stockData);

    const summaryData = Array.from({ length: 17 }, (_, i) => ({
      warehouseId: 'wh-central',
      warehouseName: 'Kho trung tâm',
      materialCode: i === 0 ? 'VT-ACC-FIRST' : `VT-ACC-${i + 1}`,
      materialName: i === 0 ? 'Máy biến áp 1000kVA' : `Thiết bị ${i + 1}`,
      unit: 'Bộ',
      openingQty: 5,
      openingValue: 1000,
      importQty: 2,
      importValue: 400,
      exportQty: 1,
      exportValue: 200,
      closingQty: 6,
      closingValue: 1200,
    }));
    mockAccountingSummary.mockResolvedValue({
      dateFrom: null,
      dateTo: null,
      rows: summaryData,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(WarehouseReportsPage)),
        ),
      );
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('VT-SPECIAL');
      expect(container.textContent).toContain('VT-ACC-FIRST');
    });

    // Pagination is active (default pageSize = 15): 18 items -> 1–15 / 18
    expect(container.textContent).toContain('1–15 / 18');
    expect(container.textContent).not.toContain('VT-018');

    // Accounting summary pagination: 17 items -> 1–15 / 17
    expect(container.textContent).toContain('1–15 / 17');
    expect(container.textContent).not.toContain('VT-ACC-17');

    // Search in Tồn kho theo dự án
    const stockSearchInput = container.querySelector(
      'input[placeholder="Tìm dự án, mã vật tư, tên vật tư..."]',
    ) as HTMLInputElement;
    expect(stockSearchInput).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(stockSearchInput, 'Alpha');
      stockSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
      stockSearchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('1–1 / 1');
      expect(container.textContent).toContain('VT-SPECIAL');
    });

    // Search in Accounting Xuất – Nhập – Tồn
    const accSearchInput = container.querySelector(
      'input[placeholder="Tìm mã, tên vật tư, công trình, kho..."]',
    ) as HTMLInputElement;
    expect(accSearchInput).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(accSearchInput, 'biến áp');
      accSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
      accSearchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('VT-ACC-FIRST');
      expect(container.textContent).not.toContain('VT-ACC-2');
    });
  });
});
