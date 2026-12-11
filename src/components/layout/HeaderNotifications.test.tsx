import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../lib/apiClient';
import { notificationsService } from '../../services/notificationsService';

const navigateMock = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: {
      name: 'Trần Minh Quân',
      initials: 'TQ',
      roleLabel: 'Giám đốc mua hàng',
      email: 'quan.tm@namviet.vn',
      permissions: ['purchasing.orders.approve_l1', 'purchasing.plans.approve_l1'],
    },
  }),
}));

vi.mock('../../hooks/useActivityRealtime', () => ({
  useActivityRealtime: () => undefined,
}));

vi.mock('../../hooks/useDarkMode', () => ({
  useDarkMode: () => ({ dark: false, toggle: vi.fn() }),
}));

import Header from './Header';

describe('notificationsService.history & Header Notification Bell History Tab', () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    sessionStorage.clear();
    navigateMock.mockReset();

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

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

  it('calls GET /api/warehouse/notifications/history with default and custom limit', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ items: [] });

    await notificationsService.history();
    expect(getSpy).toHaveBeenCalledWith('/api/warehouse/notifications/history', { limit: 30 });

    await notificationsService.history(15);
    expect(getSpy).toHaveBeenCalledWith('/api/warehouse/notifications/history', { limit: 15 });
  });

  it('switches between Chờ xử lý and Lịch sử tabs, renders history items, and navigates on click', async () => {
    const pendingSpy = vi.spyOn(notificationsService, 'pending').mockResolvedValue({
      totalCount: 1,
      importCount: 0,
      exportCount: 0,
      transferCount: 0,
      stocktakeCount: 0,
      estimateCount: 0,
      planCount: 0,
      orderCount: 1,
      paymentCount: 0,
      warrantyExpiringCount: 0,
      arrivalOverdueCount: 0,
      arrivalDueCount: 0,
      items: [
        {
          id: 'order-l1:PO-2026-019',
          kind: 'order',
          voucherCode: 'PO-2026-019',
          title: 'Đơn hàng (PO) chờ duyệt cấp 1',
          message: 'PO-2026-019 - Dự án Nhà máy Bình Dương',
          route: '/purchasing/orders/PO-2026-019',
          timeLabel: '07/12/2026 09:30',
          contextLabel: 'DA-BD01 · Công ty TNHH Thép Hòa Phát',
          createdByName: 'Nguyễn Thị Lan',
        },
      ],
    });

    const historySpy = vi.spyOn(notificationsService, 'history').mockResolvedValue({
      items: [
        {
          id: 'hist:501',
          kind: 'order',
          voucherCode: 'PO-2026-018',
          title: 'Duyệt cấp 1 đơn hàng (PO)',
          message: 'Đã duyệt cấp 1 đơn hàng thép hình I300',
          route: '/purchasing/orders/PO-2026-018',
          timeLabel: '07/12/2026 08:15',
          contextLabel: 'Mua hàng',
          createdByName: 'Trần Minh Quân',
        },
      ],
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(Header, { currentModule: 'purchasing' })),
        ),
      );
      await Promise.resolve();
    });

    expect(pendingSpy).toHaveBeenCalledTimes(1);
    expect(historySpy).not.toHaveBeenCalled();

    const bellBtn = container.querySelector('button[aria-label="Thông báo"]') as HTMLButtonElement;
    expect(bellBtn).not.toBeNull();

    await act(async () => {
      bellBtn.click();
      await Promise.resolve();
    });

    // Pending tab is active by default; history still not fetched
    expect(historySpy).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Chờ xử lý');
    expect(container.textContent).toContain('Lịch sử');
    expect(container.textContent).toContain('Đơn hàng (PO) chờ duyệt cấp 1');
    expect(container.textContent).toContain('Đọc tất cả');

    // Switch to History tab
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const historyTab = tabs.find(tab => tab.textContent?.includes('Lịch sử'));
    expect(historyTab).toBeDefined();

    await act(async () => {
      historyTab!.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(historySpy).toHaveBeenCalledWith(30);
    expect(container.textContent).not.toContain('Đọc tất cả');
    expect(container.textContent).toContain('Duyệt cấp 1 đơn hàng (PO)');
    expect(container.textContent).toContain('PO-2026-018');
    expect(container.textContent).toContain('Đã duyệt cấp 1 đơn hàng thép hình I300');
    expect(container.textContent).toContain('Trần Minh Quân');
    expect(container.textContent).toContain('07/12/2026 08:15');

    // Clicking history item navigates and closes popover
    const historyItemBtn = container.querySelector('.nv-notif-panel__item') as HTMLButtonElement;
    expect(historyItemBtn).not.toBeNull();

    await act(async () => {
      historyItemBtn.click();
    });

    expect(navigateMock).toHaveBeenCalledWith('/purchasing/orders/PO-2026-018');
    expect(container.querySelector('.nv-notif-panel')).toBeNull();
  });

  it('renders empty state on Lịch sử tab when history list is empty', async () => {
    vi.spyOn(notificationsService, 'pending').mockResolvedValue({
      totalCount: 0,
      importCount: 0,
      exportCount: 0,
      transferCount: 0,
      stocktakeCount: 0,
      estimateCount: 0,
      planCount: 0,
      orderCount: 0,
      paymentCount: 0,
      warrantyExpiringCount: 0,
      arrivalOverdueCount: 0,
      arrivalDueCount: 0,
      items: [],
    });
    vi.spyOn(notificationsService, 'history').mockResolvedValue({ items: [] });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(Header, { currentModule: 'warehouse' })),
        ),
      );
      await Promise.resolve();
    });

    const bellBtn = container.querySelector('button[aria-label="Thông báo"]') as HTMLButtonElement;
    await act(async () => {
      bellBtn.click();
    });

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const historyTab = tabs.find(tab => tab.textContent?.includes('Lịch sử'));
    await act(async () => {
      historyTab!.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain('Chưa có lịch sử hoạt động.');
  });

  it('renders arrival_overdue and arrival_due notification types with fallback titles', async () => {
    vi.spyOn(notificationsService, 'pending').mockResolvedValue({
      totalCount: 2,
      importCount: 0,
      exportCount: 0,
      transferCount: 0,
      stocktakeCount: 0,
      estimateCount: 0,
      planCount: 0,
      orderCount: 0,
      paymentCount: 0,
      warrantyExpiringCount: 0,
      arrivalOverdueCount: 0,
      arrivalDueCount: 0,
      items: [
        {
          id: 'arrival-overdue:101',
          kind: 'arrival_overdue',
          voucherCode: 'PO-2026-019',
          title: '',
          message: 'Thép hình I300 quá hạn 5 ngày',
          route: '/warehouse/arrival-plans',
          timeLabel: '10/12/2026',
          contextLabel: 'DA-BD01',
          createdByName: '',
        },
        {
          id: 'arrival-due:102',
          kind: 'arrival_due',
          voucherCode: 'PO-2026-020',
          title: '',
          message: 'Xi măng PCB40 sắp về hôm nay',
          route: '/warehouse/arrival-plans',
          timeLabel: '10/12/2026',
          contextLabel: 'DA-BD01',
          createdByName: '',
        },
      ],
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(Header, { currentModule: 'warehouse' })),
        ),
      );
      await Promise.resolve();
    });

    const bellBtn = container.querySelector('button[aria-label="Thông báo"]') as HTMLButtonElement;
    await act(async () => {
      bellBtn.click();
    });

    expect(container.textContent).toContain('Hàng về trễ hạn');
    expect(container.textContent).toContain('Hàng sắp về / đến hạn');
  });
});
