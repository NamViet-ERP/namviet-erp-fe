import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminErrorLogsService,
  type AdminErrorLogItem,
} from '../../services/adminErrorLogsService';
import AdminErrorLogsPage from './AdminErrorLogsPage';

vi.mock('../../services/adminErrorLogsService', () => ({
  adminErrorLogsService: {
    list: vi.fn(),
    getById: vi.fn(),
    resolve: vi.fn(),
  },
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleLogs: AdminErrorLogItem[] = [
  {
    id: 101,
    traceId: 'ERR-2026-0101',
    errorCode: 'WMS_STOCK_CONFLICT',
    httpStatus: 409,
    httpMethod: 'POST',
    path: '/api/exports/44/approve',
    userName: 'Nguyễn Văn An',
    userEmail: 'an.nv@mayzer.vn',
    userMessage: 'Số lượng tồn kho dự án không đủ để xuất.',
    technicalDetail: 'AvailableQty (2) < RequestedQty (5) for material VT-001.',
    constraintName: 'CK_ProjectStock_NonNegative',
    stackTrace: 'at NamViet.ERP.Wms.ExportsService.ApproveAsync() in ExportsService.cs:line 142',
    isResolved: false,
    createdAt: '2026-12-03T09:15:00Z',
  },
  {
    id: 100,
    traceId: 'ERR-2026-0100',
    errorCode: 'PO_DUPLICATE_CODE',
    httpStatus: 400,
    httpMethod: 'POST',
    path: '/api/purchasing/orders',
    userName: 'Trần Minh Tâm',
    userEmail: 'tam.tm@mayzer.vn',
    userMessage: 'Mã đơn hàng đã tồn tại trên hệ thống.',
    technicalDetail: '23505: duplicate key value violates unique constraint "IX_PurchaseOrders_Code"',
    constraintName: 'IX_PurchaseOrders_Code',
    stackTrace: null,
    isResolved: true,
    resolvedAt: '2026-12-03T08:40:00Z',
    resolvedByName: 'Quản trị hệ thống',
    resolutionNote: 'Người dùng bấm đúp nút lưu; đã thêm chống double-submit.',
    createdAt: '2026-12-03T08:30:00Z',
  },
];

describe('AdminErrorLogsPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();

    vi.mocked(adminErrorLogsService.list).mockResolvedValue({
      items: sampleLogs,
      totalCount: sampleLogs.length,
      page: 1,
      pageSize: 15,
      totalPages: 1,
      summary: { total: 2, unresolved: 1, resolved: 1 },
    });
    vi.mocked(adminErrorLogsService.getById).mockResolvedValue(sampleLogs[0]);
    vi.mocked(adminErrorLogsService.resolve).mockResolvedValue({
      ...sampleLogs[0],
      isResolved: true,
      resolvedByName: 'Admin',
      resolvedAt: '2026-12-03T10:00:00Z',
      resolutionNote: 'Đã điều chỉnh tồn kho và hướng dẫn thủ kho.',
    });

    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  async function renderPage() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(AdminErrorLogsPage)),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('renders error logs table, filters by status tab and search, opens detail modal, and resolves error log', async () => {
    await renderPage();

    expect(container.querySelector('.erp-page-shell.admin-error-logs-page')).not.toBeNull();
    expect(container.textContent).toContain('Nhật ký lỗi hệ thống');
    expect(container.textContent).toContain('ERR-2026-0101');
    expect(container.textContent).toContain('WMS_STOCK_CONFLICT');
    expect(container.textContent).toContain('[409] POST /api/exports/44/approve');
    expect(container.textContent).toContain('Chưa xử lý');
    expect(container.textContent).toContain('Đã xử lý');

    // Verify tab summary counts rendered from summary object
    const tabTexts = [...container.querySelectorAll('.tab-filter__tab')].map(el =>
      el.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(tabTexts.some(t => t?.includes('Tất cả') && t.includes('2'))).toBe(true);
    expect(tabTexts.some(t => t?.includes('Chưa xử lý') && t.includes('1'))).toBe(true);
    expect(tabTexts.some(t => t?.includes('Đã xử lý') && t.includes('1'))).toBe(true);

    // Switch tab to "Chưa xử lý"
    const unresolvedTab = [...container.querySelectorAll('.tab-filter__tab')].find(btn =>
      btn.textContent?.includes('Chưa xử lý'),
    ) as HTMLButtonElement;
    expect(unresolvedTab).not.toBeNull();
    await act(async () => {
      unresolvedTab.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 30));
    });
    expect(adminErrorLogsService.list).toHaveBeenCalledWith(
      expect.objectContaining({ isResolved: false, page: 1 }),
    );

    // Search input (debounced 350ms)
    const searchInput = container.querySelector('input[type="search"]') as HTMLInputElement;
    expect(searchInput.placeholder).toBe('Tìm mã tra cứu ERR-..., mã lỗi, đường dẫn, người dùng...');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'ERR-2026-0101');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    expect(adminErrorLogsService.list).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'ERR-2026-0101', page: 1 }),
    );

    // Click first row to open detail modal
    const firstRow = container.querySelector('tbody tr') as HTMLTableRowElement;
    expect(firstRow).not.toBeNull();
    await act(async () => {
      firstRow.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(adminErrorLogsService.getById).toHaveBeenCalledWith(101);
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Chi tiết nhật ký lỗi');
    expect(dialog.textContent).toContain('AvailableQty (2) < RequestedQty (5)');
    expect(dialog.textContent).toContain('CK_ProjectStock_NonNegative');
    expect(dialog.textContent).toContain('ExportsService.cs:line 142');

    // Fill resolution note and submit
    const noteArea = dialog.querySelector('#error-log-resolution-note') as HTMLTextAreaElement;
    expect(noteArea).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      setter?.call(noteArea, 'Đã điều chỉnh tồn kho và hướng dẫn thủ kho.');
      noteArea.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const resolveBtn = [...dialog.querySelectorAll('button')].find(btn =>
      btn.textContent?.includes('Đánh dấu đã xử lý'),
    ) as HTMLButtonElement;
    expect(resolveBtn).not.toBeNull();
    await act(async () => {
      resolveBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(adminErrorLogsService.resolve).toHaveBeenCalledWith(101, {
      resolutionNote: 'Đã điều chỉnh tồn kho và hướng dẫn thủ kho.',
    });
    expect(dialog.textContent).toContain('Đã điều chỉnh tồn kho và hướng dẫn thủ kho.');
  });
});
