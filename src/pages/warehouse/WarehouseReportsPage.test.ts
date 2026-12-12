import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WarehouseReportsPage from './WarehouseReportsPage';

const mockMovementSummary = vi.fn();
const mockStock = vi.fn();
const mockPending = vi.fn();
const mockUseCanViewWmsPrices = vi.fn();

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => mockUseCanViewWmsPrices(),
}));

vi.mock('../../services/reportsService', () => ({
  reportsService: {
    movementSummary: (...args: unknown[]) => mockMovementSummary(...args),
    stock: (...args: unknown[]) => mockStock(...args),
    pending: (...args: unknown[]) => mockPending(...args),
    downloadMovementSummary: vi.fn(),
    downloadStock: vi.fn(),
    downloadPending: vi.fn(),
  },
}));

vi.mock('../../hooks/useProjects', () => ({
  useProjects: () => ({
    data: { items: [], total: 0, page: 1, pageSize: 100 },
    isLoading: false,
  }),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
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
    expect(dashboardChartsCss).toContain('height: 100%;');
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
});
