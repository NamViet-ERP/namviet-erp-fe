import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { arrivalPlansService, type ArrivalPlanListApiDto } from '../../services/arrivalPlansService';
import ArrivalPlansPage from './ArrivalPlansPage';

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
}));

const MOCK_ALL_RESPONSE: ArrivalPlanListApiDto = {
  daysAhead: null,
  overdueLookbackDays: 30,
  asOfDate: '2026-12-10',
  windowFrom: null,
  windowTo: null,
  projects: [
    {
      projectCode: 'DA-BD01',
      projectName: 'Nhà máy Bình Dương',
      hasArrivalInWindow: true,
      earliestExpectedDate: '2026-12-05',
      lineCount: 2,
      totalRemainingQty: 150,
      upcomingCount: 0,
      dueTodayCount: 0,
      overdueCount: 1,
      unscheduledCount: 1,
      lines: [
        {
          lineId: 101,
          planCode: 'KHMH-001',
          materialCode: 'VT-THEP-I300',
          productName: 'Thép hình I300',
          unit: 'kg',
          quantity: 100,
          orderedQty: 100,
          receivedQty: 0,
          remainingQty: 100,
          expectedDeliveryDate: '2026-12-05',
          purchaseSupplierName: 'Thép Hòa Phát',
          unitPrice: 18500,
          lineStatus: 'overdue',
          sourceType: 'plan',
          poCode: 'PO-2026-019',
          pendingReceiptCode: 'NK-0002',
          delayDays: 5,
        },
        {
          lineId: 102,
          planCode: 'KHMH-001',
          materialCode: 'VT-BULONG',
          productName: 'Bu lông M16',
          unit: 'bộ',
          quantity: 50,
          orderedQty: 50,
          receivedQty: 0,
          remainingQty: 50,
          expectedDeliveryDate: null,
          purchaseSupplierName: null,
          unitPrice: null,
          lineStatus: 'unscheduled',
          sourceType: 'plan',
          poCode: null,
          pendingReceiptCode: null,
          delayDays: null,
        },
      ],
    },
  ],
};

describe('ArrivalPlansPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    queryClient.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function renderPage() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(ArrivalPlansPage),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
  }

  it('defaults daysAhead to null (no day chip selected) and shows all-plans banner', async () => {
    const listSpy = vi.spyOn(arrivalPlansService, 'list').mockResolvedValue(MOCK_ALL_RESPONSE);

    await renderPage();

    expect(listSpy).toHaveBeenCalledWith(null, { lineStatus: undefined });
    expect(container.textContent).toContain(
      'Đang hiển thị toàn bộ kế hoạch hàng về (bao gồm quá hạn và chưa có ngày dự kiến)',
    );

    const dayGroup = container.querySelector('[aria-label="Lọc thời gian"]')!;
    const dayButtons = Array.from(dayGroup.querySelectorAll('button'));
    expect(dayButtons).toHaveLength(4);
    for (const btn of dayButtons) {
      expect(btn.getAttribute('aria-pressed')).toBe('false');
    }

    expect(container.querySelector('.hrm-filter-reset')).toBeNull();
  });

  it('toggles 3 ngày tới on and off, and resets all filters via Xóa lọc', async () => {
    const listSpy = vi.spyOn(arrivalPlansService, 'list').mockResolvedValue(MOCK_ALL_RESPONSE);

    await renderPage();

    const dayGroup = container.querySelector('[aria-label="Lọc thời gian"]')!;
    const threeDaysBtn = Array.from(dayGroup.querySelectorAll('button')).find(b =>
      b.textContent?.includes('3 ngày tới'),
    )!;

    // Tick 3 ngày tới
    await act(async () => {
      threeDaysBtn.click();
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(threeDaysBtn.getAttribute('aria-pressed')).toBe('true');
    expect(listSpy).toHaveBeenLastCalledWith(3, { lineStatus: undefined });
    expect(container.querySelector('.hrm-filter-reset')).not.toBeNull();

    // Click 3 ngày tới again to uncheck back to null
    await act(async () => {
      threeDaysBtn.click();
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(threeDaysBtn.getAttribute('aria-pressed')).toBe('false');
    expect(listSpy).toHaveBeenLastCalledWith(null, { lineStatus: undefined });
    expect(container.querySelector('.hrm-filter-reset')).toBeNull();

    // Activate both day filter and status filter, then click Xóa lọc
    const statusGroup = container.querySelector('[aria-label="Lọc trạng thái"]')!;
    const unscheduledBtn = Array.from(statusGroup.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Chưa có ngày DK'),
    )!;

    await act(async () => {
      threeDaysBtn.click();
      unscheduledBtn.click();
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(threeDaysBtn.getAttribute('aria-pressed')).toBe('true');
    expect(unscheduledBtn.getAttribute('aria-pressed')).toBe('true');
    expect(listSpy).toHaveBeenLastCalledWith(3, { lineStatus: 'unscheduled' });

    const resetBtn = container.querySelector('.hrm-filter-reset') as HTMLButtonElement;
    expect(resetBtn).not.toBeNull();
    expect(resetBtn.textContent).toContain('Xóa lọc');

    await act(async () => {
      resetBtn.click();
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(threeDaysBtn.getAttribute('aria-pressed')).toBe('false');
    const allStatusBtn = Array.from(statusGroup.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Tất cả'),
    )!;
    expect(allStatusBtn.getAttribute('aria-pressed')).toBe('true');
    expect(listSpy).toHaveBeenLastCalledWith(null, { lineStatus: undefined });
    expect(container.querySelector('.hrm-filter-reset')).toBeNull();
  });

  it('renders unscheduled date, PO/NK badges, and overdue delayDays inside expanded project card', async () => {
    vi.spyOn(arrivalPlansService, 'list').mockResolvedValue(MOCK_ALL_RESPONSE);

    await renderPage();

    const projectHead = container.querySelector('.arrival-plans-project__head') as HTMLButtonElement;
    expect(projectHead).not.toBeNull();

    await act(async () => {
      projectHead.click();
    });

    expect(container.textContent).toContain('PO: PO-2026-019');
    expect(container.textContent).toContain('NK: NK-0002');
    expect(container.textContent).toContain('Quá hạn (5 ngày)');
    expect(container.textContent).toContain('Chưa có ngày DK');
  });

  it('paginates lines inside expanded ArrivalProjectCard when lines exceed pageSize', async () => {
    const manyLines = Array.from({ length: 18 }, (_, i) => ({
      lineId: 1000 + i,
      planCode: 'KHMH-099',
      materialCode: `VT-${String(i + 1).padStart(3, '0')}`,
      productName: `Vật tư kiểm thử số ${i + 1}`,
      unit: 'cái',
      quantity: 10,
      orderedQty: 10,
      receivedQty: 0,
      remainingQty: 10,
      expectedDeliveryDate: '2026-12-15',
      purchaseSupplierName: 'Nhà cung cấp Hòa Bình',
      unitPrice: 12000,
      lineStatus: 'upcoming' as const,
      sourceType: 'plan',
      poCode: null,
      pendingReceiptCode: null,
      delayDays: null,
    }));

    vi.spyOn(arrivalPlansService, 'list').mockResolvedValue({
      ...MOCK_ALL_RESPONSE,
      projects: [
        {
          ...MOCK_ALL_RESPONSE.projects[0],
          lineCount: manyLines.length,
          totalRemainingQty: 180,
          lines: manyLines,
        },
      ],
    });

    await renderPage();

    const projectHead = container.querySelector('.arrival-plans-project__head') as HTMLButtonElement;
    await act(async () => {
      projectHead.click();
    });

    const tableBody = container.querySelector('.arrival-plans-project__body tbody')!;
    expect(tableBody.querySelectorAll('tr')).toHaveLength(15);
    expect(tableBody.textContent).toContain('Vật tư kiểm thử số 1');
    expect(tableBody.textContent).toContain('Vật tư kiểm thử số 15');
    expect(tableBody.textContent).not.toContain('Vật tư kiểm thử số 16');
    expect(container.textContent).toContain('1–15 / 18 dòng');

    const cardPagination = container.querySelector('.arrival-plans-project__body .pagination-bar')!;
    const page2Btn = cardPagination.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;
    expect(page2Btn).not.toBeNull();

    await act(async () => {
      page2Btn.click();
    });

    expect(tableBody.querySelectorAll('tr')).toHaveLength(3);
    expect(tableBody.textContent).toContain('Vật tư kiểm thử số 16');
    expect(tableBody.textContent).toContain('Vật tư kiểm thử số 18');
    expect(tableBody.textContent).not.toContain('Vật tư kiểm thử số 15');
    expect(container.textContent).toContain('16–18 / 18 dòng');
  });

  it('paginates projects in ArrivalPlansPage and resets to page 1 on filter change', async () => {
    const manyProjects = Array.from({ length: 17 }, (_, i) => ({
      ...MOCK_ALL_RESPONSE.projects[0],
      projectCode: `DA-${String(i + 1).padStart(3, '0')}`,
      projectName: `Dự án kho vận ${i + 1}`,
      lines: [
        {
          ...MOCK_ALL_RESPONSE.projects[0].lines[0],
          lineId: 2000 + i,
          productName: `Thép hình dự án ${i + 1}`,
        },
      ],
    }));

    vi.spyOn(arrivalPlansService, 'list').mockResolvedValue({
      ...MOCK_ALL_RESPONSE,
      projects: manyProjects,
    });

    await renderPage();

    const projectItems = container.querySelectorAll('.arrival-plans-project-list > li');
    expect(projectItems).toHaveLength(15);
    expect(container.textContent).toContain('DA-001');
    expect(container.textContent).toContain('DA-015');
    expect(container.textContent).not.toContain('DA-016');
    expect(container.textContent).toContain('1–15 / 17 dự án');

    const pagePagination = container.querySelector('.arrival-plans-project-list + .pagination-bar')!;
    const page2Btn = pagePagination.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;

    await act(async () => {
      page2Btn.click();
    });

    expect(container.querySelectorAll('.arrival-plans-project-list > li')).toHaveLength(2);
    expect(container.textContent).toContain('DA-016');
    expect(container.textContent).toContain('DA-017');
    expect(container.textContent).toContain('16–17 / 17 dự án');

    const statusGroup = container.querySelector('[aria-label="Lọc trạng thái"]')!;
    const overdueBtn = Array.from(statusGroup.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Quá hạn'),
    )!;

    await act(async () => {
      overdueBtn.click();
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain('1–15 / 17 dự án');
    expect(container.textContent).toContain('DA-001');
  });
});
