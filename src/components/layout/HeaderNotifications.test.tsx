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

  it('renders data-notif-type and category badge labels for both pending and history items', async () => {
    const pendingCases = [
      { kind: 'import', label: 'Nhập kho', voucherCode: 'NK-0043' },
      { kind: 'export', label: 'Xuất kho', voucherCode: 'XK-0012' },
      { kind: 'transfer', label: 'Chuyển kho', voucherCode: 'DC-0005' },
      { kind: 'stocktake', label: 'Kiểm kê kho', voucherCode: 'KK-0002' },
      { kind: 'estimate', label: 'Dự toán', voucherCode: 'DT-0009' },
      { kind: 'plan', label: 'Kế hoạch mua', voucherCode: 'KH-0011' },
      { kind: 'order', label: 'Đơn hàng', voucherCode: 'PO-0019' },
      { kind: 'payment', label: 'Thanh toán', voucherCode: 'TT-0007' },
      { kind: 'warranty_expiring', label: 'Bảo hành', voucherCode: 'BH-0003' },
      { kind: 'arrival_overdue', label: 'Trễ hạn', voucherCode: 'PO-0021' },
      { kind: 'arrival_due', label: 'Sắp về', voucherCode: 'PO-0022' },
      { kind: 'po_shortage', label: 'Giao thiếu', voucherCode: 'NK-0044' },
      { kind: 'po_defect', label: 'Hàng lỗi', voucherCode: 'PL-0008' },
      { kind: 'po_comment', label: 'Bình luận PO', voucherCode: 'PO-0025' },
      { kind: 'unknown_kind', label: 'Thông báo', voucherCode: 'TB-0001' },
    ];

    vi.spyOn(notificationsService, 'pending').mockResolvedValue({
      totalCount: pendingCases.length,
      importCount: 1,
      exportCount: 1,
      transferCount: 1,
      stocktakeCount: 1,
      estimateCount: 1,
      planCount: 1,
      orderCount: 1,
      paymentCount: 1,
      warrantyExpiringCount: 1,
      arrivalOverdueCount: 1,
      arrivalDueCount: 1,
      poShortageCount: 1,
      poDefectCount: 1,
      poCommentCount: 1,
      items: pendingCases.map((c, idx) => ({
        id: `pending:${idx}`,
        kind: c.kind,
        voucherCode: c.voucherCode,
        title: `Tiêu đề ${c.label}`,
        message: '',
        route: `/test/${idx}`,
        timeLabel: '10/12/2026',
        contextLabel: 'Kho tổng',
        createdByName: 'Nguyễn Văn A',
      })),
    });

    vi.spyOn(notificationsService, 'history').mockResolvedValue({
      items: [
        {
          id: 'hist:import',
          kind: 'import',
          voucherCode: 'NK-0040',
          title: 'Đã duyệt phiếu nhập kho',
          message: 'Đã nhập đủ số lượng',
          route: '/warehouse/imports/NK-0040',
          timeLabel: '09/12/2026 14:20',
          contextLabel: 'Kho tổng',
          createdByName: 'Trần Minh Quân',
        },
        {
          id: 'hist:export',
          kind: 'export',
          voucherCode: 'XK-0010',
          title: 'Đã xuất kho công trình',
          message: 'Xuất vật tư cho DA-BD01',
          route: '/warehouse/exports/XK-0010',
          timeLabel: '09/12/2026 11:00',
          contextLabel: 'DA-BD01',
          createdByName: 'Lê Hoàng Nam',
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
      await Promise.resolve();
    });

    const pendingItems = Array.from(container.querySelectorAll<HTMLButtonElement>('.nv-notif-panel__item'));
    expect(pendingItems).toHaveLength(pendingCases.length);

    pendingCases.forEach((c, idx) => {
      const itemEl = pendingItems[idx];
      const expectedType = c.kind === 'unknown_kind' ? 'info' : c.kind;
      expect(itemEl.getAttribute('data-notif-type')).toBe(expectedType);
      const tagEl = itemEl.querySelector('.nv-notif-panel__type-tag');
      expect(tagEl?.textContent).toBe(c.label);
    });

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const historyTab = tabs.find(tab => tab.textContent?.includes('Lịch sử'));
    await act(async () => {
      historyTab!.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    const historyItems = Array.from(container.querySelectorAll<HTMLButtonElement>('.nv-notif-panel__item'));
    expect(historyItems).toHaveLength(2);
    expect(historyItems[0].getAttribute('data-notif-type')).toBe('import');
    expect(historyItems[0].querySelector('.nv-notif-panel__type-tag')?.textContent).toBe('Nhập kho');
    expect(historyItems[1].getAttribute('data-notif-type')).toBe('export');
    expect(historyItems[1].querySelector('.nv-notif-panel__type-tag')?.textContent).toBe('Xuất kho');
  });
});
