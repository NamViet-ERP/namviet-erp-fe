import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../../components/ui/Toast';
import { cskhService } from '../../services/cskhService';
import { projectsService } from '../../services/projectsService';
import type { SystemUser } from '../../types/systemUser';
import type {
  ProjectPurchasingProgressApiDto,
  WarehouseProjectApiDto,
  WarehouseProjectInventoryApiDto,
  WarehouseProjectLedgerEntryApiDto,
} from '../../types/wms';
import OperationsProjectDetailPage from './OperationsProjectDetailPage';

const adminSessionUser: SystemUser = {
  id: 'usr-admin',
  username: 'admin',
  role: 'admin',
  name: 'Quản trị hệ thống',
  initials: 'QT',
  roleLabel: 'Admin',
  email: 'admin@namviet.vn',
  createdAt: '2026-01-01T00:00:00Z',
};

const pmSessionUser: SystemUser = {
  id: 'usr-pm',
  username: 'hung.nv',
  role: 'pm',
  name: 'Nguyễn Văn Hùng',
  initials: 'NH',
  roleLabel: 'Chỉ huy trưởng',
  email: 'hung.nv@namviet.vn',
  createdAt: '2026-01-01T00:00:00Z',
};

const mockSession: {
  user: SystemUser | undefined;
  permissions: string[];
  refresh: () => void;
} = {
  user: adminSessionUser,
  permissions: ['*'],
  refresh: vi.fn(),
};

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => mockSession,
}));

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    getByCode: vi.fn(),
    getInventory: vi.fn(),
    getLedger: vi.fn(),
    listPurchasingProgress: vi.fn(),
    listConstructionTasks: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
    getNextCode: vi.fn(),
    deleteProject: vi.fn(),
  },
}));

vi.mock('../../services/cskhService', () => ({
  cskhService: {
    listBottlenecks: vi.fn(),
    listRequests: vi.fn(),
    listMeetings: vi.fn(),
    getGanttSnapshots: vi.fn(),
  },
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    permissions: ['wms.projects.view:all', 'wms.projects.update', 'wms.prices.view'],
    has: () => true,
    hasAny: () => true,
    hasAll: () => true,
  }),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock('../../hooks/useProjectPersonnel', () => ({
  useProjectPersonnel: () => ({
    data: [
      { id: 'nv-1', name: 'Nguyễn Văn Hùng', code: 'NV001', email: 'hung.nv@namviet.vn' },
      { id: 'nv-2', name: 'Trần Minh Tuấn', code: 'NV002', email: 'tuan.tm@namviet.vn' },
    ],
  }),
}));

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleProject: WarehouseProjectApiDto = {
  projectCode: 'DA-RM2-01',
  projectName: 'Trạm trộn bê tông Cầu Rạch Miễu 2',
  projectType: 'Project',
  pmId: '8a1f2c10-1000-4000-8000-000000000001',
  pmName: 'Nguyễn Văn Hùng',
  startDate: '2026-03-01',
  endDate: '2026-12-30',
  materialBudget: 1_800_000_000,
  status: 'Active',
  clientName: 'Ban QLDA Mỹ Thuận',
  scMembers: 'Trần Minh Tuấn',
  stockActualQty: 180,
  stockPlannedQty: 300,
  stockReservedQty: 20,
  stockMaterialCount: 14,
  approvedImportValue: 620_000_000,
  materialBudgetRemaining: 1_180_000_000,
  warehouseKeepers: [{ userId: 'u-tk-1', displayName: 'Phạm Thị Lan' }],
};

const sampleInventory: WarehouseProjectInventoryApiDto[] = [
  {
    projectCode: 'DA-RM2-01',
    materialCode: 'VT-THEP-D16',
    materialName: 'Thép thanh vằn D16 CB400-V',
    unit: 'Cây',
    actualImportQty: 250,
    actualExportQty: 70,
    actualInventoryQty: 180,
    plannedInventoryQty: 230,
    reservedQty: 0,
    minStockQty: 50,
    plannedImportQty: 50,
    plannedExportQty: 0,
    pendingDefectQty: 0,
    issuedFromPoQty: 120,
    issuedFromGeneralQty: 60,
    estimatedQty: 300,
    plannedPurchaseQty: 280,
    remainingToImportQty: 50,
  },
];

const sampleLedger: WarehouseProjectLedgerEntryApiDto[] = [
  {
    id: 'leg-1',
    voucherCode: 'NK-2026-011',
    kind: 'import',
    status: 'approved',
    date: '2026-04-05',
    itemQty: 250,
    totalValue: 620_000_000,
  },
];

const sampleProgress: ProjectPurchasingProgressApiDto[] = [
  {
    projectCode: 'DA-RM2-01',
    projectName: 'Trạm trộn bê tông Cầu Rạch Miễu 2',
    plannedStart: '2026-10-01',
    plannedEnd: '2026-12-30',
    actualEnd: null,
    status: 'in_progress',
    percentComplete: 65,
    plans: [
      {
        planCode: 'KHMH-2026-001',
        kind: 'plan',
        planStatus: 'approved',
        plannedStart: '2026-10-02',
        plannedEnd: '2099-12-25',
        actualEnd: null,
        status: 'in_progress',
        percentComplete: 65,
        ordered: 100,
        received: 65,
        orders: [],
      },
    ],
    orders: [
      {
        poCode: 'PO-2026-015',
        planCode: 'KHMH-2026-001',
        supplierName: 'Công ty CP Thép Hòa Phát Dung Quất',
        plannedStart: '2026-10-05',
        plannedEnd: '2099-12-30',
        actualEnd: null,
        deliveryStatus: 'partial',
        status: 'in_progress',
        percentComplete: 65,
        ordered: 100,
        received: 65,
        lines: [],
        receipts: [],
      },
    ],
  },
];

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('OperationsProjectDetailPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  async function flush(ms = 25) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
  }

  async function waitFor(predicate: () => boolean, timeoutMs = 2500) {
    const start = Date.now();
    while (!predicate()) {
      if (Date.now() - start >= timeoutMs) {
        throw new Error('Timed out waiting for OperationsProjectDetailPage state');
      }
      await flush(15);
    }
  }

  async function renderPage(initialEntry = '/operations/project-list/DA-RM2-01') {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [initialEntry] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/operations/project-list/:code',
                element: createElement(OperationsProjectDetailPage),
              }),
              createElement(Route, {
                path: '/operations/project-list',
                element: createElement('div', null, 'Operations Project List'),
              }),
            ),
          ),
        ),
      );
    });
    await waitFor(() => Boolean(container.textContent?.includes('Trạm trộn bê tông Cầu Rạch Miễu 2')));
  }

  function clickTab(label: string) {
    const btn = [...container.querySelectorAll('.tab-filter__tab')].find(
      b => b.textContent?.trim() === label,
    ) as HTMLButtonElement | undefined;
    expect(btn).toBeDefined();
    btn!.click();
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    mockSession.user = adminSessionUser;
    mockSession.permissions = ['*'];

    vi.mocked(projectsService.getByCode).mockResolvedValue(sampleProject);
    vi.mocked(projectsService.getInventory).mockResolvedValue(sampleInventory);
    vi.mocked(projectsService.getLedger).mockResolvedValue(sampleLedger);
    vi.mocked(projectsService.listPurchasingProgress).mockResolvedValue(sampleProgress);
    vi.mocked(projectsService.listConstructionTasks).mockResolvedValue([]);
    vi.mocked(projectsService.update).mockResolvedValue(undefined);
    vi.mocked(projectsService.deleteProject).mockResolvedValue(undefined);

    vi.mocked(cskhService.listBottlenecks).mockResolvedValue([
      {
        id: 'bn-1',
        code: 'DN-01',
        projectCode: 'DA-RM2-01',
        name: 'Chậm bàn giao mặt bằng trụ T4',
        severity: 'urgent',
        status: 'open',
        startedAt: '2026-11-10',
        expectedAt: '2026-11-28',
        reason: 'Chờ ban bồi thường hoàn tất ranh mốc',
        pic: 'Nguyễn Văn Hùng',
        source: 'manual',
        history: [],
      },
    ]);
    vi.mocked(cskhService.listRequests).mockResolvedValue([]);
    vi.mocked(cskhService.listMeetings).mockResolvedValue([]);
    vi.mocked(cskhService.getGanttSnapshots).mockResolvedValue([]);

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
    vi.unstubAllGlobals();
  });

  it('renders detail header links, contract overview, bottlenecks, and switches cleanly across all 4 tabs', async () => {
    await renderPage();

    expect(container.querySelector('.erp-page-shell--detail.operations-dashboard.ops-projects')).not.toBeNull();
    expect(container.querySelector('.project-detail-stat-grid')?.className).toContain('erp-metrics-strip--mobile-1');
    expect(container.textContent).toContain('Dự án EPC');
    expect(container.textContent).toContain('Danh sách dự án');
    expect(container.textContent).toContain('Mã dự án: DA-RM2-01');

    // Header navigation links
    expect(container.querySelector('a[href="/operations/executive-360?project=DA-RM2-01"]')?.textContent).toContain('Điều hành 360°');
    expect(container.querySelector('a[href="/operations/projects?project=DA-RM2-01"]')?.textContent).toContain('Tiến độ cung ứng');
    expect(container.querySelector('a[href="/warehouse/projects/DA-RM2-01"]')?.textContent).toContain('Mở Kho dự án');

    // Overview tab (default)
    expect(container.textContent).toContain('Ban QLDA Mỹ Thuận');
    expect(container.textContent).toContain('Nguyễn Văn Hùng');
    expect(container.textContent).toContain('Trần Minh Tuấn');
    expect(container.textContent).toContain('Phạm Thị Lan');
    await waitFor(() => Boolean(container.textContent?.includes('Chậm bàn giao mặt bằng trụ T4')));
    expect(container.textContent).toContain('Chậm bàn giao mặt bằng trụ T4');

    // Budget tab
    await act(async () => {
      clickTab('Dự toán WBS');
    });
    expect(container.textContent).toContain('Bảng phân bổ chi phí 3 trụ cột (WBS Breakdown)');
    expect(container.textContent).toContain('Cập nhật dự toán');

    // Procurement tab
    await act(async () => {
      clickTab('Mua sắm & PO');
    });
    await waitFor(() => Boolean(container.textContent?.includes('KHMH-2026-001')));
    expect(container.querySelector('a.entity-code-link[href="/purchasing/plans/KHMH-2026-001"]')).not.toBeNull();
    expect(container.querySelector('a.entity-code-link[href="/purchasing/orders/PO-2026-015"]')).not.toBeNull();
    expect(container.textContent).toContain('Đang giao');

    // Stock summary tab (read-only + CTA to warehouse project)
    await act(async () => {
      clickTab('Tồn kho công trình');
    });
    await waitFor(() => Boolean(container.textContent?.includes('VT-THEP-D16')));
    expect(container.textContent).toContain('Thép thanh vằn D16 CB400-V');
    expect(container.textContent).not.toContain('Tồn tối thiểu');
    expect(container.textContent).not.toContain('cập nhật tồn tối thiểu');
    const stockHeaders = [...container.querySelectorAll('.erp-table-shell thead th')].map(
      th => th.textContent?.trim(),
    );
    expect(stockHeaders).toEqual([
      'Mã vật tư',
      'Tên vật tư',
      'Đơn vị tính',
      'SL dự toán',
      'SL KHMH',
      'Nhập thực tế',
      'SL chưa nhập',
      'Xuất thực tế',
      'Tồn thực tế',
      'Nhập dự kiến',
      'Xuất dự kiến',
      'Tồn dự kiến',
      'Từ PO / Kho TT',
    ]);
    expect(container.querySelector('.erp-table-shell input')).toBeNull();
    const openWarehouseCtas = container.querySelectorAll('a[href="/warehouse/projects/DA-RM2-01"]');
    expect(openWarehouseCtas.length).toBeGreaterThanOrEqual(2);
  });

  it('shows unimported estimated/planned items and SL chưa nhập / vượt DT hints in Tồn kho công trình tab', async () => {
    vi.mocked(projectsService.getInventory).mockResolvedValue([
      ...sampleInventory,
      {
        projectCode: 'DA-RM2-01',
        materialCode: 'VT-PLAN-002',
        materialName: 'Bu lông neo M24',
        unit: 'Bộ',
        actualImportQty: 0,
        actualExportQty: 0,
        actualInventoryQty: 0,
        plannedInventoryQty: 0,
        reservedQty: 0,
        minStockQty: 0,
        plannedImportQty: 0,
        plannedExportQty: 0,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
        estimatedQty: 40,
        plannedPurchaseQty: 35,
        remainingToImportQty: 40,
      },
      {
        projectCode: 'DA-RM2-01',
        materialCode: 'VT-OVER-003',
        materialName: 'Que hàn E7018',
        unit: 'Kg',
        actualImportQty: 18,
        actualExportQty: 4,
        actualInventoryQty: 14,
        plannedInventoryQty: 14,
        reservedQty: 0,
        minStockQty: 0,
        plannedImportQty: 0,
        plannedExportQty: 0,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
        estimatedQty: 12,
        plannedPurchaseQty: 12,
        remainingToImportQty: 0,
      },
    ]);

    await renderPage('/operations/project-list/DA-RM2-01?tab=stock');
    await waitFor(() => Boolean(container.textContent?.includes('VT-PLAN-002')));

    const rows = [...container.querySelectorAll('.erp-table-shell tbody tr')];
    expect(rows).toHaveLength(3);
    const unimportedCells = [...rows[1].querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(unimportedCells.slice(0, 9)).toEqual(['VT-PLAN-002', 'Bu lông neo M24', 'Bộ', '40', '35', '—', '40', '—', '0']);
    const overCells = [...rows[2].querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(overCells[6]).toContain('0');
    expect(overCells[6]).toContain('+6 vượt DT');
  });

  it('opens directly on ?tab=budget and submits Sửa dự án modal via OperationsProjectFormModal', async () => {
    await renderPage('/operations/project-list/DA-RM2-01?tab=budget');

    expect(container.textContent).toContain('Bảng phân bổ chi phí 3 trụ cột (WBS Breakdown)');

    // Open Edit modal via header "Sửa dự án" button
    const editBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Sửa dự án',
    ) as HTMLButtonElement;
    expect(editBtn).toBeDefined();
    await act(async () => {
      editBtn.click();
    });
    await flush();

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Sửa dự án');

    const nameInput = document.getElementById('modal-project-name') as HTMLInputElement;
    const clientInput = document.getElementById('modal-client-name') as HTMLInputElement;
    await act(async () => {
      setInputValue(nameInput, 'Trạm trộn bê tông Cầu Rạch Miễu 2 - GĐ2');
      setInputValue(clientInput, 'Ban QLDA Mỹ Thuận (Updated)');
    });

    const saveBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Lưu',
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });
    await flush();

    expect(projectsService.update).toHaveBeenCalledWith(
      'DA-RM2-01',
      expect.objectContaining({
        projectName: 'Trạm trộn bê tông Cầu Rạch Miễu 2 - GĐ2',
        clientName: 'Ban QLDA Mỹ Thuận (Updated)',
        pmName: 'Nguyễn Văn Hùng',
        warehouseKeepers: [{ userId: 'u-tk-1', displayName: 'Phạm Thị Lan' }],
      }),
    );
  });

  it('handles system role PM fallback and graceful bottlenecks error state', async () => {
    vi.mocked(projectsService.getByCode).mockResolvedValue({
      ...sampleProject,
      pmId: '00000000-0000-0000-0000-000000000000',
      pmName: 'Kho hàng',
    });
    vi.mocked(cskhService.listBottlenecks).mockRejectedValue(new Error('CSKH offline'));

    await renderPage();
    await waitFor(() => Boolean(container.textContent?.includes('Không thể tải danh sách điểm nghẽn mở')));

    expect(container.textContent).toContain('Chưa phân công PM');
    expect(container.textContent).toContain('Trạm trộn bê tông Cầu Rạch Miễu 2');
    expect(container.textContent).toContain('Không thể tải danh sách điểm nghẽn mở cho dự án này.');
  });

  it('renders "Xóa dự án" for admin when project has 0 stock, confirms deletion, shows toast, and navigates back', async () => {
    vi.mocked(projectsService.getByCode).mockResolvedValue({
      ...sampleProject,
      stockMaterialCount: 0,
      stockActualQty: 0,
    });

    await renderPage();

    const deleteBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Xóa dự án',
    ) as HTMLButtonElement | undefined;
    expect(deleteBtn).toBeDefined();

    await act(async () => {
      deleteBtn?.click();
    });
    await flush();

    const alertDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement | null;
    expect(alertDialog).not.toBeNull();
    expect(alertDialog?.textContent).toContain('Xóa dự án');
    expect(alertDialog?.textContent).toContain('DA-RM2-01');

    const confirmBtn = [...(alertDialog?.querySelectorAll('button') ?? [])].find(
      b => b.textContent?.trim() === 'Xóa dự án',
    ) as HTMLButtonElement | undefined;
    expect(confirmBtn).toBeDefined();

    expect(projectsService.getByCode).toHaveBeenCalledTimes(1);
    expect(projectsService.getLedger).toHaveBeenCalledTimes(1);
    expect(projectsService.listConstructionTasks).toHaveBeenCalledTimes(1);

    await act(async () => {
      confirmBtn?.click();
    });
    await flush();

    expect(projectsService.deleteProject).toHaveBeenCalledWith('DA-RM2-01');
    expect(showToast).toHaveBeenCalledWith('success', 'Đã xóa dự án DA-RM2-01.');
    await waitFor(() => Boolean(container.textContent?.includes('Operations Project List')));
    expect(projectsService.getByCode).toHaveBeenCalledTimes(1);
    expect(projectsService.getLedger).toHaveBeenCalledTimes(1);
    expect(projectsService.listConstructionTasks).toHaveBeenCalledTimes(1);
  });

  it('does not render "Xóa dự án" button for admin when project has stock', async () => {
    await renderPage();

    const deleteBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Xóa dự án',
    );
    expect(deleteBtn).toBeUndefined();
  });

  it('does not render "Xóa dự án" button for non-admin even when project has 0 stock', async () => {
    mockSession.user = pmSessionUser;
    mockSession.permissions = ['wms.projects.view:all'];
    vi.mocked(projectsService.getByCode).mockResolvedValue({
      ...sampleProject,
      stockMaterialCount: 0,
      stockActualQty: 0,
    });

    await renderPage();

    const deleteBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Xóa dự án',
    );
    expect(deleteBtn).toBeUndefined();
  });
});
