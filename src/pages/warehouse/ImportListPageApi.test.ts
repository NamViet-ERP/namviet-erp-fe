import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Import } from '../../types';
import { queryKeys } from '../../services/queryKeys';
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
  },
}));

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
});
