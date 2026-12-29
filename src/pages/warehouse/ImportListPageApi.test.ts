import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Import } from '../../types';
import { queryKeys } from '../../services/queryKeys';
import { apiClient, saveBlob } from '../../lib/apiClient';
import { importsService } from '../../services/importsService';
import { projectsService } from '../../services/projectsService';
import ImportListPageRoute from './ImportListPageApi';

const { showToastMock } = vi.hoisted(() => ({
  showToastMock: vi.fn(),
}));

vi.mock('../../components/ui/Toast', async importOriginal => {
  const actual = await importOriginal<typeof import('../../components/ui/Toast')>();
  return {
    ...actual,
    showToast: showToastMock,
  };
});

vi.mock('../../services/importsService', () => ({
  importsService: {
    list: vi.fn(),
    getById: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    remove: vi.fn(),
    clearAll: vi.fn(),
    updateInvoice: vi.fn(),
  },
}));

vi.mock('../../lib/apiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('../../lib/apiClient')>();
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      getBlob: vi.fn(),
    },
    saveBlob: vi.fn(),
  };
});

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'usr-tk', username: 'thukho.minh', role: 'storekeeper' },
    permissions: ['wms.imports.view', 'wms.imports.approve'],
    refresh: vi.fn(),
  }),
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
  }),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
}));

const sampleImports: Import[] = [
  {
    id: 'imp-39',
    voucherCode: 'NK-0039',
    date: '12/12/2026',
    createdAt: '2026-12-12T08:00:00.000Z',
    referenceCode: 'PO-2026-039',
    supplier: 'Thép Hòa Phát',
    warehouseId: 'WH-CRM2',
    project: 'DA-CRM2',
    items: [
      { productId: 'VT-THEP-H300', sku: 'VT-THEP-H300', name: 'Thép hình H300', qty: 10, unit: 'Cây', unitPrice: 1_500_000 },
    ],
    status: 'pending',
    totalValue: 15_000_000,
    warehouseApproval: 'pending',
    approvedBy: '',
    warehouseKeeper: 'Trần Thủ Kho',
    createdBy: 'Nguyễn Văn Hùng',
    note: 'Nhập chờ duyệt',
    isDirectProcurement: false,
  },
];

describe('ImportListPageApi deep-link', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    showToastMock.mockReset();
    vi.mocked(apiClient.getBlob).mockResolvedValue(new Blob(['xlsx'], { type: 'application/octet-stream' }));
    vi.mocked(saveBlob).mockResolvedValue(true);
    vi.mocked(importsService.list).mockResolvedValue(sampleImports);
    vi.mocked(projectsService.list).mockResolvedValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 100,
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens detail modal automatically from location.state.openVoucherCode and stays closed after closing', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [{ pathname: '/warehouse/import', state: { openVoucherCode: 'NK-0039' } }] },
            createElement(ImportListPageRoute),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('NK-0039');

    const closeBtn = (
      [...dialog.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Đóng')
      ?? dialog.querySelector('button[aria-label="Đóng"]')
    ) as HTMLButtonElement;
    expect(closeBtn).toBeDefined();
    await act(async () => {
      closeBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20));
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('closes open detail modal for NK-0039 and shows warning toast when a refetch returns empty list', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [{ pathname: '/warehouse/import', state: { openVoucherCode: 'NK-0039' } }] },
            createElement(ImportListPageRoute),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('NK-0039');

    vi.mocked(importsService.list).mockResolvedValue([]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.imports.all });
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(showToastMock).toHaveBeenCalledWith(
      'warning',
      'Phiếu nhập kho NK-0039 đã bị hủy.',
    );
    const warningCall = showToastMock.mock.calls.find(([type]) => type === 'warning');
    const toastMessage = String(warningCall?.[1] ?? '');
    expect(toastMessage).not.toContain('Nguyễn Văn Hùng');
    expect(toastMessage).not.toContain('Trần Thủ Kho');
    expect(toastMessage).not.toContain('bởi người khác');
  });

  it('displays Số hóa đơn and invoice badges, filters by Lọc trạng thái hóa đơn, and passes status/search/isInvoiced to Excel export', async () => {
    vi.mocked(importsService.list).mockResolvedValue([
      ...sampleImports,
      {
        ...sampleImports[0],
        id: 'imp-40',
        voucherCode: 'NK-0040',
        status: 'approved',
        warehouseApproval: 'approved',
        approvedBy: 'Trần Thủ Kho',
        invoiceNumber: 'HD-2026-040',
        isInvoiced: true,
      },
      {
        ...sampleImports[0],
        id: 'imp-41',
        voucherCode: 'NK-0041',
        status: 'approved',
        warehouseApproval: 'approved',
        approvedBy: 'Trần Thủ Kho',
        invoiceNumber: '',
        isInvoiced: false,
      },
    ]);

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(ImportListPageRoute)),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(container.textContent).toContain('Số hóa đơn');
    expect(container.textContent).toContain('Nguyễn Văn Hùng');
    expect(container.querySelector('tbody tr .nv-code-cell.nv-code-cell--center .nv-code-cell__creator')?.textContent).toBe('Nguyễn Văn Hùng');
    expect(container.querySelector('tbody tr:nth-child(2) .nv-approval-actor__avatar')?.textContent).toBe('TK');
    expect(container.textContent).toContain('HD-2026-040');
    expect(container.textContent).toContain('Đã xuất hóa đơn');
    expect(container.textContent).toContain('Chưa xuất HĐ');

    // Verify canonical SegmentedFilter + bottom-aligned toolbar wrapper alongside VoucherDateFilter
    const invoiceGroup = container.querySelector('[role="radiogroup"].erp-segmented[aria-label="Lọc trạng thái hóa đơn"]');
    expect(invoiceGroup).not.toBeNull();
    const invoiceField = invoiceGroup!.closest('.erp-filter-field');
    expect(invoiceField).not.toBeNull();
    expect(invoiceField?.querySelector('.erp-filter-field__label')?.textContent).toBe('Trạng thái hóa đơn');
    expect(invoiceField?.parentElement?.className).toContain('items-end');
    expect(invoiceField?.parentElement?.querySelector('.voucher-date-filter')).not.toBeNull();

    // Filter to invoiced only
    const invoicedPill = [...container.querySelectorAll('[aria-label="Lọc trạng thái hóa đơn"] button')].find(
      b => b.textContent?.trim() === 'Đã xuất hóa đơn',
    ) as HTMLButtonElement;
    expect(invoicedPill).toBeDefined();
    expect(invoicedPill.getAttribute('role')).toBe('radio');
    expect(invoicedPill.getAttribute('aria-checked')).toBe('false');
    await act(async () => {
      invoicedPill.click();
    });
    expect(invoicedPill.getAttribute('aria-checked')).toBe('true');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(container.textContent).toContain('NK-0040');

    // Export Excel carries status, search, and isInvoiced params
    const approvedTab = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.replace(/\s+/g, ' ').trim().startsWith('Nhập thực tế'),
    ) as HTMLButtonElement;
    expect(approvedTab).toBeDefined();
    await act(async () => {
      approvedTab.click();
    });

    const searchInput = container.querySelector('input[placeholder*="số hóa đơn"]') as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'HD-2026-040');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const exportBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xuất Excel MISA'),
    ) as HTMLButtonElement;
    expect(exportBtn).toBeDefined();
    expect(exportBtn.getAttribute('title')?.toLowerCase()).toContain('misa');
    await act(async () => {
      exportBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    expect(apiClient.getBlob).toHaveBeenCalledWith(
      '/api/imports/export',
      expect.objectContaining({
        status: 'approved',
        search: 'HD-2026-040',
        isInvoiced: 'true',
      }),
    );
    expect(saveBlob).toHaveBeenCalledTimes(1);
    expect(showToastMock).toHaveBeenCalledWith('success', 'Đã xuất file Excel MISA.');
  });
});
