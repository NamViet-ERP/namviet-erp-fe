import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { suppliersMenu } from '../../constants/sidebarMenus';
import { getRequiredPermissionsForPath } from '../../lib/routePermissions';
import { supplierPriceBookService } from '../../services/supplierPriceBookService';
import SupplierSettingsPage from './SupplierSettingsPage';

const mockPermissions = new Set<string>([
  'purchasing.supplier_price_book.view',
  'purchasing.supplier_price_book.approve',
]);

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    permissions: [...mockPermissions],
    has: (perm: string) => mockPermissions.has(perm),
    hasAny: (reqs: string | string[]) => (Array.isArray(reqs) ? reqs : [reqs]).some(r => mockPermissions.has(r)),
    hasAll: (reqs: string | string[]) => (Array.isArray(reqs) ? reqs : [reqs]).every(r => mockPermissions.has(r)),
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

vi.mock('../../services/supplierPriceBookService', async () => {
  const actual = await vi.importActual<typeof import('../../services/supplierPriceBookService')>(
    '../../services/supplierPriceBookService',
  );
  return {
    ...actual,
    supplierPriceBookService: {
      ...actual.supplierPriceBookService,
      getSettings: vi.fn(),
      updateSettings: vi.fn(),
    },
  };
});

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
    await Promise.resolve();
  });
}

describe('SupplierSettingsPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    mockPermissions.clear();
    mockPermissions.add('purchasing.supplier_price_book.view');
    mockPermissions.add('purchasing.supplier_price_book.approve');

    vi.mocked(supplierPriceBookService.getSettings).mockResolvedValue({
      deviationThresholdPercent: 30,
      expiringSoonDays: 15,
      requireDeviationReason: true,
      blockExpiredOnPo: false,
    });
    vi.mocked(supplierPriceBookService.updateSettings).mockResolvedValue({
      deviationThresholdPercent: 25,
      expiringSoonDays: 15,
      requireDeviationReason: true,
      blockExpiredOnPo: true,
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  function renderPage() {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            { initialEntries: ['/suppliers/settings'] },
            createElement(SupplierSettingsPage),
          ),
        ),
      );
    });
  }

  it('loads settings and saves updated policy when user has approve permission', async () => {
    await renderPage();
    await flush();

    expect(container.textContent).toContain('Thiết lập Sổ giá Nhà cung cấp');
    expect(container.textContent).toContain('Ngưỡng cảnh báo lệch giá (%)');
    expect(container.textContent).toContain('Số ngày cảnh báo sắp hết hạn');
    expect(container.textContent).toContain('Bắt buộc nhập lý do khi lệch giá');
    expect(container.textContent).toContain('Chính sách khi giá hết hạn trên PO');

    const blockBtn = [...container.querySelectorAll('button[role="radio"]')].find(
      b => b.textContent?.includes('Chặn'),
    ) as HTMLButtonElement | undefined;
    expect(blockBtn).toBeDefined();

    await act(async () => {
      blockBtn!.click();
    });

    const saveBtn = [...container.querySelectorAll('button[type="submit"]')].find(
      b => b.textContent?.includes('Lưu thiết lập'),
    ) as HTMLButtonElement | undefined;
    expect(saveBtn).toBeDefined();

    await act(async () => {
      saveBtn!.click();
    });
    await flush();

    expect(supplierPriceBookService.updateSettings).toHaveBeenCalledWith({
      deviationThresholdPercent: 30,
      expiringSoonDays: 15,
      requireDeviationReason: true,
      blockExpiredOnPo: true,
    });
  });

  it('renders read-only mode when user only has view permission', async () => {
    mockPermissions.delete('purchasing.supplier_price_book.approve');

    await renderPage();
    await flush();

    expect(container.textContent).toContain('Bạn đang ở chế độ chỉ xem');
    const saveBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Lưu thiết lập'),
    );
    expect(saveBtn).toBeUndefined();

    const thresholdInput = container.querySelector('#sup-setting-threshold') as HTMLInputElement | null;
    expect(thresholdInput?.disabled).toBe(true);
  });

  it('shows API error message in EmptyState when getSettings fails and allows retry', async () => {
    vi.mocked(supplierPriceBookService.getSettings).mockRejectedValueOnce(
      new Error('Không có quyền truy cập thiết lập Sổ giá.'),
    );

    await renderPage();
    await flush();

    expect(container.textContent).toContain('Không có quyền truy cập thiết lập Sổ giá.');
    const retryBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Thử lại'),
    );
    expect(retryBtn).toBeDefined();
  });

  it('registers /suppliers/settings in routePermissions and sidebarMenus', () => {
    expect(getRequiredPermissionsForPath('/suppliers/settings')).toEqual([
      'purchasing.supplier_price_book.view',
    ]);
    const item = suppliersMenu.find(m => m.id === 'sup-settings');
    expect(item).toBeDefined();
    expect(item?.path).toBe('/suppliers/settings');
    expect(item?.permission).toBe('purchasing.supplier_price_book.view');
  });
});
