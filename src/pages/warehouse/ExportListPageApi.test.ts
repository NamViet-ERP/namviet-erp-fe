import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Export } from '../../types';
import { exportsService } from '../../services/exportsService';
import { importsService } from '../../services/importsService';
import { materialsService } from '../../services/materialsService';
import { projectsService } from '../../services/projectsService';
import { stocktakesService } from '../../services/stocktakesService';
import { apiClient, saveBlob } from '../../lib/apiClient';
import { showToast } from '../../components/ui/Toast';
import ExportListPageRoute from './ExportListPageApi';
import ExportCreateModal from './export/ExportCreateModal';

vi.mock('../../services/exportsService', () => ({
  exportsService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    submit: vi.fn(),
    downloadExcel: vi.fn(),
  },
}));

vi.mock('../../services/importsService', () => ({
  importsService: {
    list: vi.fn(),
    getById: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    uploadAttachment: vi.fn(),
    deleteAttachment: vi.fn(),
    downloadAttachment: vi.fn(),
    updateEvaluation: vi.fn(),
    updateInvoice: vi.fn(),
  },
}));

vi.mock('../../services/materialsService', () => ({
  materialsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    list: vi.fn(),
    getInventory: vi.fn(),
  },
}));

vi.mock('../../services/stocktakesService', () => ({
  stocktakesService: {
    list: vi.fn(),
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

const { grantedPermissions } = vi.hoisted(() => ({
  grantedPermissions: new Set<string>(),
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'usr-tk', username: 'thukho.minh', role: 'storekeeper' },
    permissions: ['wms.exports.view', 'wms.exports.create', 'wms.exports.approve'],
    refresh: vi.fn(),
  }),
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) => grantedPermissions.size === 0 || grantedPermissions.has(perm),
  }),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleExports: Export[] = [
  {
    id: 'exp-1',
    voucherCode: 'XK-2026-011',
    date: '25/11/2026',
    createdAt: '2026-11-25T08:00:00.000Z',
    soCode: 'PO-2026-041',
    customer: '',
    warehouseId: 'WH-CRM2',
    warehouseName: 'Kho Cầu Rạch Miễu 2',
    project: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    items: [
      { productId: 'VT-THEP-H300', sku: 'VT-THEP-H300', name: 'Thép hình H300', qty: 20, unit: 'Cây' },
    ],
    status: 'draft',
    createdBy: 'Trần Minh Quang',
    note: 'Xuất lắp dầm chủ trụ T5',
    isDirectProcurement: false,
  },
  {
    id: 'exp-2',
    voucherCode: 'XK-2026-012',
    date: '25/11/2026',
    createdAt: '2026-11-25T09:15:00.000Z',
    soCode: 'PO-2026-052',
    customer: '',
    warehouseId: 'WH-VSIP3',
    warehouseName: 'Kho KCN VSIP III',
    project: 'DA-VSIP3',
    projectName: 'Nhà máy Mayzer VSIP III',
    items: [
      { productId: 'VT-ONG-D114', sku: 'VT-ONG-D114', name: 'Ống thép đúc D114', qty: 50, unit: 'Mét' },
    ],
    status: 'pending',
    createdBy: 'Lê Thị Thu Hà',
    note: 'Xuất thẳng từ NCC ra công trường',
    isDirectProcurement: true,
    linkedTicketCode: 'NK-2026-052',
  },
  {
    id: 'exp-3',
    voucherCode: 'XK-2026-013',
    date: '24/11/2026',
    createdAt: '2026-11-24T10:30:00.000Z',
    soCode: 'PO-2026-030',
    customer: '',
    warehouseId: 'WH-CRM2',
    warehouseName: 'Kho Cầu Rạch Miễu 2',
    project: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    items: [
      { productId: 'VT-BULONG-M20', sku: 'VT-BULONG-M20', name: 'Bu lông cường độ cao M20', qty: 200, unit: 'Bộ' },
    ],
    status: 'approved',
    createdBy: 'Nguyễn Văn Thành',
    approvedBy: 'Trần Thủ Kho',
    approvedAt: '2026-11-24T14:00:00.000Z',
    note: 'Đã duyệt xuất kho',
    isDirectProcurement: false,
  },
];

function setSearchInput(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('ExportListPageApi characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    grantedPermissions.clear();

    vi.mocked(exportsService.list).mockResolvedValue(sampleExports);
    vi.mocked(exportsService.downloadExcel).mockResolvedValue(true);
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(projectsService.list).mockResolvedValue({
      items: [
        {
          projectCode: 'DA-CRM2',
          projectName: 'Cầu Rạch Miễu 2',
          projectType: 'EPC',
          pmId: 'pm-1',
          pmName: 'Nguyễn Hữu Phước',
          startDate: '2026-01-10T00:00:00Z',
          endDate: null,
          materialBudget: 1_000_000_000,
          status: 'Active',
          clientName: null,
          scMembers: null,
          stockActualQty: 100,
          stockPlannedQty: 0,
          stockReservedQty: 0,
          stockMaterialCount: 1,
          approvedImportValue: 0,
          materialBudgetRemaining: 1_000_000_000,
          warehouseKeepers: [],
          stage: null,
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    });
    vi.mocked(projectsService.getInventory).mockResolvedValue([]);
    vi.mocked(stocktakesService.list).mockResolvedValue([]);
    vi.mocked(apiClient.getBlob).mockResolvedValue(new Blob(['xlsx'], { type: 'application/octet-stream' }));
    vi.mocked(saveBlob).mockResolvedValue(true);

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

  async function renderPage() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(ExportListPageRoute)),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  function clickTab(labelPrefix: string) {
    const btn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.replace(/\s+/g, ' ').trim().startsWith(labelPrefix),
    );
    expect(btn, `Expected tab starting with "${labelPrefix}"`).toBeDefined();
    btn!.click();
  }

  it('filters rows by kindTabs (stock/direct), status tabs, and search query', async () => {
    await renderPage();

    expect(container.querySelectorAll('tbody tr').length).toBe(3);
    expect(container.querySelector('tbody tr .nv-code-cell .nv-code-cell__creator')?.textContent).toBe('Trần Minh Quang');
    expect(container.querySelector('tbody tr:nth-child(3) .nv-approval-actor__avatar')?.textContent).toBe('TK');
    expect(container.textContent).toContain('Trần Minh Quang');
    expect(container.textContent).toContain('Lê Thị Thu Hà');
    expect(container.textContent).toContain('Nguyễn Văn Thành');

    await act(async () => {
      clickTab('Xuất thẳng');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('XK-2026-012');

    await act(async () => {
      clickTab('Xuất từ kho');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(2);
    expect(container.textContent).toContain('XK-2026-011');
    expect(container.textContent).toContain('XK-2026-013');

    await act(async () => {
      clickTab('Nháp');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('XK-2026-011');

    // Reset tabs to all and filter by search
    await act(async () => {
      const allTabs = [...container.querySelectorAll('button')].filter(b =>
        b.textContent?.replace(/\s+/g, ' ').trim().startsWith('Tất cả'),
      );
      allTabs[0]?.click();
      allTabs[1]?.click();
    });

    const searchEl = container.querySelector('input[placeholder*="Tìm mã chứng từ"]') as HTMLInputElement;
    expect(searchEl).not.toBeNull();
    await act(async () => {
      setSearchInput(searchEl, 'VSIP III');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('XK-2026-012');
  });

  it('opens create modal and triggers Excel export via downloadVoucherExport', async () => {
    await renderPage();

    const createBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Tạo phiếu xuất'),
    ) as HTMLButtonElement;
    await act(async () => {
      createBtn.click();
    });
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Tạo phiếu xuất kho dự án');

    const cancelBtn = [...dialog.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Hủy')!;
    await act(async () => {
      cancelBtn.click();
    });

    const exportBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xuất Excel'),
    ) as HTMLButtonElement;
    await act(async () => {
      exportBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    expect(apiClient.getBlob).toHaveBeenCalledWith(
      '/api/exports/export',
      expect.objectContaining({ status: undefined, search: undefined }),
    );
    expect(saveBlob).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith('success', 'Đã xuất danh sách phiếu xuất');

    vi.mocked(showToast).mockClear();
    vi.mocked(saveBlob).mockResolvedValueOnce(false);
    await act(async () => {
      exportBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });
    expect(showToast).not.toHaveBeenCalledWith('success', expect.anything());
  });

  it('opens detail modal automatically from location.state.openVoucherCode and stays closed after closing', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [{ pathname: '/warehouse/export', state: { openVoucherCode: 'XK-2026-011' } }] },
            createElement(ExportListPageRoute),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('XK-2026-011');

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

  it('downloads per-voucher Excel from ExportDetailModal and guards success toast on download return value', async () => {
    await renderPage();

    const approvedRow = [...container.querySelectorAll('tbody tr')].find(tr =>
      tr.textContent?.includes('XK-2026-013'),
    ) as HTMLTableRowElement;
    expect(approvedRow).toBeDefined();
    await act(async () => {
      approvedRow.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('XK-2026-013');

    const excelBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.includes('Xuất Excel'),
    ) as HTMLButtonElement;
    expect(excelBtn).toBeDefined();

    await act(async () => {
      excelBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });
    expect(exportsService.downloadExcel).toHaveBeenCalledWith('exp-3', 'XK-2026-013');
    expect(showToast).toHaveBeenCalledWith('success', 'Đã xuất Excel XK-2026-013.');

    vi.mocked(showToast).mockClear();
    vi.mocked(exportsService.downloadExcel).mockResolvedValueOnce(false);
    await act(async () => {
      excelBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });
    expect(showToast).not.toHaveBeenCalledWith('success', expect.anything());
  });

  it('allows export updater/approver without wms.imports.* to open directImport, update evidence, and keeps GTGT invoice hidden without wms.imports.invoice', async () => {
    grantedPermissions.add('wms.exports.view');
    grantedPermissions.add('wms.exports.update');
    grantedPermissions.add('wms.exports.approve');

    vi.mocked(importsService.getById).mockResolvedValue({
      id: 'imp-direct-52',
      voucherCode: 'NK-2026-052',
      date: '25/11/2026',
      createdAt: '2026-11-25T09:15:00.000Z',
      supplier: 'Công ty Thép Hòa Phát',
      referenceCode: 'PO-2026-052',
      totalValue: 25_000_000,
      status: 'pending',
      warehouseApproval: 'pending',
      approvedBy: '',
      warehouseKeeper: 'Lê Thị Thu Hà',
      createdBy: 'Lê Thị Thu Hà',
      note: 'Xuất thẳng từ NCC ra công trường',
      warehouseId: 'WH-VSIP3',
      project: 'DA-VSIP3',
      isDirectProcurement: true,
      items: [
        { lineId: 501, productId: 'VT-ONG-D114', sku: 'VT-ONG-D114', name: 'Ống thép đúc D114', qty: 50, plannedQty: 50, unit: 'Mét', unitPrice: 500_000 },
      ],
      attachments: [],
    });

    await renderPage();

    const directRow = [...container.querySelectorAll('tbody tr')].find(tr =>
      tr.textContent?.includes('XK-2026-012'),
    ) as HTMLTableRowElement;
    expect(directRow).toBeDefined();
    await act(async () => {
      directRow.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('NK-2026-052');
    expect(dialog.textContent).toContain('Duyệt thực tế');
    expect(dialog.querySelector('textarea')).not.toBeNull();
    expect(dialog.textContent).not.toContain('Thông tin hóa đơn GTGT');
  });

  it('Wave 2 A.2: renders Ghi chú input in ExportCreateModal and Ghi chú column after SL in ExportDetailModal', async () => {
    vi.mocked(exportsService.list).mockResolvedValue([
      {
        ...sampleExports[0],
        id: 'exp-note-1',
        voucherCode: 'XK-2026-091',
        items: [
          {
            productId: 'VT-THP-01',
            sku: 'VT-THP-01',
            name: 'Thép hình H300',
            qty: 12,
            unit: 'Cây',
            notes: 'Cắt theo bản vẽ trục A2',
          },
        ],
      },
    ]);

    await renderPage();

    const row = container.querySelector('tbody tr') as HTMLTableRowElement;
    expect(row).not.toBeNull();
    await act(async () => {
      row.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const detailHeaders = [...dialog.querySelectorAll('table.wms-voucher-detail-table thead th')].map(
      th => th.textContent?.trim(),
    );
    expect(detailHeaders).toEqual(['Vật tư', 'ĐVT', 'SL', 'Ghi chú']);
    expect(dialog.textContent).toContain('Cắt theo bản vẽ trục A2');

    // Verify ExportCreateModal line notes field updates items state cleanly
    const onItemsChange = vi.fn();
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(ExportCreateModal, {
            isOpen: true,
            onClose: vi.fn(),
            projectCode: 'DA-CRM2',
            onProjectCodeChange: vi.fn(),
            note: '',
            onNoteChange: vi.fn(),
            items: [{ materialCode: 'VT-THP-01', qty: '5', notes: '' }],
            onItemsChange,
            stockMaterials: [],
            projectInventory: [],
            projects: [],
            materialUnit: () => 'Cây',
            frozenByProjectCode: new Map(),
            errors: {},
            isPending: false,
            onCreate: vi.fn(),
          }),
        ),
      );
    });

    const noteInputs = document.body.querySelectorAll('input[placeholder="Ghi chú dòng (tùy chọn)..."]');
    const noteInput = noteInputs[noteInputs.length - 1] as HTMLInputElement;
    expect(noteInput).not.toBeNull();
    await act(async () => {
      setSearchInput(noteInput, 'Giao cổng số 3');
    });
    expect(onItemsChange).toHaveBeenCalledWith([
      { materialCode: 'VT-THP-01', qty: '5', notes: 'Giao cổng số 3' },
    ]);
  });
});
