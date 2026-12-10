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
});
