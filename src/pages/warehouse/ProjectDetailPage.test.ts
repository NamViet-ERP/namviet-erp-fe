import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { projectsService } from '../../services/projectsService';
import type {
  WarehouseProjectApiDto,
  WarehouseProjectInventoryApiDto,
  WarehouseProjectLedgerEntryApiDto,
} from '../../types/wms';
import ProjectDetailPage from './ProjectDetailPage';

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    getByCode: vi.fn(),
    getInventory: vi.fn(),
    getLedger: vi.fn(),
    getCostBreakdown: vi.fn(),
    closeProject: vi.fn(),
    update: vi.fn(),
    updateWarehouseConfig: vi.fn(),
    updateInventoryMinStock: vi.fn(),
    deleteProject: vi.fn(),
  },
}));

const mockUseSession = vi.fn(() => ({
  user: { id: 'usr-admin', username: 'admin', role: 'admin' } as {
    id: string;
    username: string;
    role: string;
    permissions?: string[];
  },
  permissions: ['*'] as string[],
  refresh: vi.fn(),
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => mockUseSession(),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

const mockUseCanViewWmsPrices = vi.fn(() => true);
vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => mockUseCanViewWmsPrices(),
}));

vi.mock('../../components/warehouse/WarehouseKeeperMultiSelect', () => ({
  default: ({ value }: { value: Array<{ userId: string; displayName: string }> }) =>
    createElement('div', { 'data-testid': 'keeper-select' }, value.map(k => k.displayName).join(', ')),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const mockProject: WarehouseProjectApiDto = {
  projectCode: 'DA-2026-001',
  projectName: 'Nhà máy Nhiệt điện Sông Hậu',
  projectType: 'EPC',
  pmId: '00000000-0000-0000-0000-000000000001',
  pmName: 'Nguyễn Văn Minh',
  startDate: '2026-01-15T00:00:00Z',
  endDate: '2026-12-31T00:00:00Z',
  materialBudget: 500_000_000,
  status: 'Active',
  clientName: 'EVN',
  scMembers: null,
  stockActualQty: 10,
  stockPlannedQty: 5,
  stockReservedQty: 0,
  stockMaterialCount: 1,
  approvedImportValue: 150_000_000,
  materialBudgetRemaining: 350_000_000,
  warehouseKeepers: [{ userId: 'k1', displayName: 'Trần Thủ Kho' }],
  stage: null,
};

const mockInventory: WarehouseProjectInventoryApiDto[] = [
  {
    projectCode: 'DA-2026-001',
    materialCode: 'VT-001',
    materialName: 'Van bi inox DN50',
    unit: 'Cái',
    actualImportQty: 10,
    actualExportQty: 6,
    actualInventoryQty: 4,
    plannedInventoryQty: 9,
    reservedQty: 0,
    minStockQty: 10,
    plannedImportQty: 5,
    plannedExportQty: 0,
    pendingDefectQty: 0,
    issuedFromPoQty: 6,
    issuedFromGeneralQty: 2,
    estimatedQty: 25,
    plannedPurchaseQty: 20,
    remainingToImportQty: 15,
  },
];

const mockLedger: WarehouseProjectLedgerEntryApiDto[] = [
  {
    id: '101',
    voucherCode: 'NK-2026-001',
    kind: 'import',
    status: 'approved',
    date: '2026-02-01',
    itemQty: 10,
    totalValue: 150_000_000,
  },
];

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('ProjectDetailPage characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    mockUseSession.mockReturnValue({
      user: { id: 'usr-admin', username: 'admin', role: 'admin' },
      permissions: ['*'],
      refresh: vi.fn(),
    });
    mockUseCanViewWmsPrices.mockReturnValue(true);

    vi.mocked(projectsService.getByCode).mockResolvedValue(mockProject);
    vi.mocked(projectsService.getInventory).mockResolvedValue(mockInventory);
    vi.mocked(projectsService.getLedger).mockResolvedValue(mockLedger);
    vi.mocked(projectsService.getCostBreakdown).mockResolvedValue({
      projectCode: 'DA-2026-001',
      directMaterialImportValue: 150_000_000,
      factoryIssuedValue: 25_000_000,
      factoryReturnedValue: 5_000_000,
      serviceExpenseValue: 30_000_000,
      totalActualCost: 200_000_000,
      materialBudget: 500_000_000,
      remainingBudget: 300_000_000,
    });
    vi.mocked(projectsService.update).mockResolvedValue(undefined);
    vi.mocked(projectsService.updateWarehouseConfig).mockResolvedValue({
      ...mockProject,
      materialBudget: 750_000_000,
    });
    vi.mocked(projectsService.closeProject).mockResolvedValue({
      projectCode: 'DA-2026-001',
      status: 'Closed',
    });
    vi.mocked(projectsService.deleteProject).mockResolvedValue(undefined);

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

  async function renderPage(initialEntry = '/warehouse/projects/DA-2026-001') {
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
                path: '/warehouse/projects/:code',
                element: createElement(ProjectDetailPage),
              }),
              createElement(Route, {
                path: '/warehouse/projects',
                element: createElement('div', null, 'Projects List'),
              }),
            ),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  function clickTab(label: string) {
    const btn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === label,
    );
    expect(btn).toBeDefined();
    btn!.click();
  }

  it('renders detail header, stat cards, and switches cleanly across stock, budget, history, and info tabs', async () => {
    await renderPage();

    // Detail header & stats
    expect(container.textContent).toContain('Nhà máy Nhiệt điện Sông Hậu');
    expect(container.textContent).toContain('Kho công trình · Mã kho: DA-2026-001');
    expect(container.textContent).toContain('Trần Thủ Kho');
    const epcLink = container.querySelector('a[href="/operations/project-list/DA-2026-001"]');
    expect(epcLink).not.toBeNull();
    expect(epcLink?.textContent).toContain('Hồ sơ Dự án EPC');

    // Default tab: stock
    expect(container.textContent).toContain('VT-001');
    expect(container.textContent).toContain('Van bi inox DN50');
    expect(container.textContent).not.toContain('Tồn tối thiểu');
    expect(container.textContent).not.toContain('mặt hàng đang dưới tồn tối thiểu');

    // Switch to budget tab
    await act(async () => {
      clickTab('Dự toán');
    });
    expect(container.textContent).toContain('Ngân sách');

    // Switch to history tab
    await act(async () => {
      clickTab('Lịch sử phiếu');
    });
    expect(container.textContent).toContain('NK-2026-001');

    // Switch to info tab
    await act(async () => {
      clickTab('Thông tin');
    });
    expect(container.textContent).toContain('Loại dự án');
    expect(container.textContent).toContain('EPC');
    expect(container.textContent).toContain('Cấu phần chi phí thực tế dự án');
    expect(container.textContent).toContain('1. Nhập / Xuất thẳng từ NCC');
    expect(container.textContent).toContain('2. Cấp từ Kho vật tư phụ');
    expect(container.textContent).toContain('3. Hoàn trả về Kho vật tư phụ');
    expect(container.textContent).toContain('-5.000.000');
    expect(container.textContent).toContain('4. Dịch vụ & Chi phí nghiệm thu');
    expect(container.textContent).toContain('Ngân sách còn lại');
  });

  it('renders 0 VNĐ without negative sign when factoryReturnedValue is zero', async () => {
    vi.mocked(projectsService.getCostBreakdown).mockResolvedValue({
      projectCode: 'DA-2026-001',
      directMaterialImportValue: 150_000_000,
      factoryIssuedValue: 25_000_000,
      factoryReturnedValue: 0,
      serviceExpenseValue: 30_000_000,
      totalActualCost: 205_000_000,
      materialBudget: 500_000_000,
      remainingBudget: 295_000_000,
    });

    await renderPage('/warehouse/projects/DA-2026-001?tab=info');

    expect(container.textContent).toContain('3. Hoàn trả về Kho vật tư phụ');
    expect(container.textContent).not.toMatch(/-0\s*VNĐ/);
    expect(container.textContent).not.toMatch(/-0\s*₫/);
    expect(container.textContent).toMatch(/3\. Hoàn trả về Kho vật tư phụ\s*0\s*VNĐ/);
  });

  it('opens edit modal, submits updates, and supports close project confirm dialog', async () => {
    await renderPage();

    // Open edit modal
    const editBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Chỉnh sửa'),
    );
    expect(editBtn).toBeDefined();
    await act(async () => {
      editBtn!.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Chỉnh sửa kho dự án');
    expect(dialog.textContent).toContain('Hồ sơ Dự án EPC');

    const codeInput = dialog.querySelector('input[value="DA-2026-001"]') as HTMLInputElement;
    const nameInput = dialog.querySelector('input[value="Nhà máy Nhiệt điện Sông Hậu"]') as HTMLInputElement;
    expect(codeInput.disabled).toBe(true);
    expect(codeInput.readOnly).toBe(true);
    expect(nameInput.disabled).toBe(true);
    expect(nameInput.readOnly).toBe(true);

    const budgetInput = dialog.querySelector('input.currency-input-group__input') as HTMLInputElement;
    await act(async () => {
      budgetInput.focus();
    });
    await act(async () => {
      setInputValue(budgetInput, '750000000');
    });
    await act(async () => {
      budgetInput.blur();
    });
    await act(async () => {
      const saveBtn = [...dialog.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Lưu thay đổi');
      saveBtn!.click();
    });

    expect(projectsService.updateWarehouseConfig).toHaveBeenCalledWith(
      'DA-2026-001',
      {
        warehouseKeepers: [{ userId: 'k1', displayName: 'Trần Thủ Kho' }],
        materialBudget: 750_000_000,
      },
    );
    expect(projectsService.update).not.toHaveBeenCalled();

    // Open close project confirm dialog
    const closeBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Đóng kho'),
    );
    expect(closeBtn).toBeDefined();
    await act(async () => {
      closeBtn!.click();
    });

    const alertDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(alertDialog).not.toBeNull();
    expect(alertDialog.textContent).toContain('Đóng kho dự án?');
    await act(async () => {
      const confirmCloseBtn = [...alertDialog.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Đóng kho');
      confirmCloseBtn!.click();
    });

    expect(projectsService.closeProject).toHaveBeenCalledWith('DA-2026-001');
  });

  it('renders delete button and confirms deletion when project has zero stock', async () => {
    vi.mocked(projectsService.getByCode).mockResolvedValue({
      ...mockProject,
      stockMaterialCount: 0,
      stockActualQty: 0,
    });
    vi.mocked(projectsService.getInventory).mockResolvedValue([]);

    await renderPage();

    const deleteBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Xóa kho'),
    );
    expect(deleteBtn).toBeDefined();
    await act(async () => {
      deleteBtn!.click();
    });

    const alertDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(alertDialog).not.toBeNull();
    expect(alertDialog.textContent).toContain('Xóa kho dự án');
    expect(alertDialog.textContent).toContain('hồ sơ dự án trống');

    expect(projectsService.getByCode).toHaveBeenCalledTimes(1);
    expect(projectsService.getInventory).toHaveBeenCalledTimes(1);
    expect(projectsService.getLedger).toHaveBeenCalledTimes(1);

    await act(async () => {
      const confirmDeleteBtn = [...alertDialog.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Xóa kho');
      confirmDeleteBtn!.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(projectsService.deleteProject).toHaveBeenCalledWith('DA-2026-001');
    expect(projectsService.getByCode).toHaveBeenCalledTimes(1);
    expect(projectsService.getInventory).toHaveBeenCalledTimes(1);
    expect(projectsService.getLedger).toHaveBeenCalledTimes(1);
  });

  it('opens directly on ?tab=budget', async () => {
    await renderPage('/warehouse/projects/DA-2026-001?tab=budget');
    expect(container.textContent).toContain('Ngân sách');
  });

  it('opens directly on ?tab=history', async () => {
    await renderPage('/warehouse/projects/DA-2026-001?tab=history');
    expect(container.textContent).toContain('NK-2026-001');
  });

  it('falls back to stock tab for invalid ?tab param', async () => {
    await renderPage('/warehouse/projects/DA-2026-001?tab=invalid');
    expect(container.textContent).toContain('VT-001');
  });

  it('hides Dự toán tab and does not render ProjectBudgetTab even with ?tab=budget when !canViewPrices', async () => {
    mockUseCanViewWmsPrices.mockReturnValue(false);
    await renderPage('/warehouse/projects/DA-2026-001?tab=budget');

    const tabLabels = [...container.querySelectorAll('.erp-filter-toolbar__tabs button')].map(
      b => b.textContent?.trim(),
    );
    expect(tabLabels).not.toContain('Dự toán');
    expect(container.textContent).toContain('VT-001');
    expect(container.textContent).not.toContain('Dự toán vật tư');
  });

  it('renders itemQty vật tư instead of VNĐ in ProjectWarehouseHistoryTab when !canViewPrices', async () => {
    mockUseCanViewWmsPrices.mockReturnValue(false);
    vi.mocked(projectsService.getLedger).mockResolvedValue([
      ...mockLedger,
      {
        id: '102',
        voucherCode: 'NK-2026-002',
        kind: 'import',
        status: 'pending',
        date: '2026-02-02',
        itemQty: 5,
        totalValue: 50_000_000,
      },
    ]);
    await renderPage('/warehouse/projects/DA-2026-001?tab=history');

    expect(container.textContent).toContain('Ngày tạo');
    expect(container.textContent).toContain('Số lượng');
    expect(container.textContent).toContain('NK-2026-001');
    expect(container.textContent).toContain('10 vật tư');
    expect(container.textContent).toContain('Nhập thực tế');
    expect(container.textContent).toContain('NK-2026-002');
    expect(container.textContent).toContain('5 vật tư');
    expect(container.textContent).toContain('Nhập dự kiến');
    expect(container.textContent).not.toContain('150.000.000');
    expect(container.textContent).not.toContain('VNĐ');
  });

  it('hides Ngân sách vật tư, updates banner, and omits materialBudget when saving edit modal with !canViewPrices', async () => {
    mockUseCanViewWmsPrices.mockReturnValue(false);
    vi.mocked(projectsService.getByCode).mockResolvedValue({
      ...mockProject,
      materialBudget: 0,
    });
    await renderPage('/warehouse/projects/DA-2026-001');

    const editBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Chỉnh sửa'),
    );
    expect(editBtn).toBeDefined();
    await act(async () => {
      editBtn!.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Tại đây chỉ cấu hình Thủ kho phụ trách kho công trình.');
    expect(dialog.textContent).not.toContain('Ngân sách vật tư');
    expect(dialog.querySelector('input.currency-input-group__input')).toBeNull();

    await act(async () => {
      const saveBtn = [...dialog.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Lưu thay đổi');
      saveBtn!.click();
    });

    expect(projectsService.updateWarehouseConfig).toHaveBeenCalledWith(
      'DA-2026-001',
      {
        warehouseKeepers: [{ userId: 'k1', displayName: 'Trần Thủ Kho' }],
      },
    );
  });

  it('hides Chỉnh sửa button when user lacks wms.warehouse_projects.update (e.g. Thủ kho)', async () => {
    mockUseSession.mockReturnValue({
      user: {
        id: 'usr-tk',
        username: 'thukho',
        role: 'storekeeper',
        permissions: ['wms.warehouse_projects.view'],
      },
      permissions: ['wms.warehouse_projects.view'],
      refresh: vi.fn(),
    });
    mockUseCanViewWmsPrices.mockReturnValue(false);

    await renderPage('/warehouse/projects/DA-2026-001');

    const editBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Chỉnh sửa'),
    );
    expect(editBtn).toBeUndefined();
  });

  it('renders Chỉnh sửa button when non-admin user has wms.warehouse_projects.update', async () => {
    mockUseSession.mockReturnValue({
      user: {
        id: 'usr-pm',
        username: 'pm',
        role: 'manager',
        permissions: ['wms.warehouse_projects.view', 'wms.warehouse_projects.update'],
      },
      permissions: ['wms.warehouse_projects.view', 'wms.warehouse_projects.update'],
      refresh: vi.fn(),
    });

    await renderPage('/warehouse/projects/DA-2026-001');

    const editBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Chỉnh sửa'),
    );
    expect(editBtn).toBeDefined();
  });

  it('user with wms.warehouse_projects.update and without wms.prices.view sees Chỉnh sửa and Thủ kho phụ trách, and does not see Ngân sách vật tư in dialog', async () => {
    mockUseSession.mockReturnValue({
      user: {
        id: 'usr-pm',
        username: 'pm',
        role: 'manager',
        permissions: ['wms.warehouse_projects.view', 'wms.warehouse_projects.update'],
      },
      permissions: ['wms.warehouse_projects.view', 'wms.warehouse_projects.update'],
      refresh: vi.fn(),
    });
    mockUseCanViewWmsPrices.mockReturnValue(false);

    await renderPage('/warehouse/projects/DA-2026-001');

    const editBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Chỉnh sửa'),
    );
    expect(editBtn).toBeDefined();

    await act(async () => {
      editBtn!.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Thủ kho phụ trách');
    expect(dialog.textContent).not.toContain('Ngân sách vật tư');
    expect(dialog.querySelector('input.currency-input-group__input')).toBeNull();
  });

  it('renders project stock columns in exact order without Tồn tối thiểu, computes SL chưa nhập, and keeps unimported estimated/planned rows visible', async () => {
    vi.mocked(projectsService.getInventory).mockResolvedValue([
      {
        projectCode: 'DA-2026-001',
        materialCode: 'VT-EST-PARTIAL',
        materialName: 'Cáp đồng trục RG6',
        unit: 'Cuộn',
        estimatedQty: 100,
        plannedPurchaseQty: 80,
        actualImportQty: 40,
        remainingToImportQty: 60,
        actualExportQty: 10,
        actualInventoryQty: 30,
        plannedImportQty: 0,
        plannedExportQty: 0,
        plannedInventoryQty: 30,
        reservedQty: 0,
        minStockQty: 5,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
      },
      {
        projectCode: 'DA-2026-001',
        materialCode: 'VT-NO-EST',
        materialName: 'Ốc vít inox M8',
        unit: 'Hộp',
        estimatedQty: 0,
        plannedPurchaseQty: 12,
        actualImportQty: 5,
        remainingToImportQty: 0,
        actualExportQty: 0,
        actualInventoryQty: 5,
        plannedImportQty: 0,
        plannedExportQty: 0,
        plannedInventoryQty: 5,
        reservedQty: 0,
        minStockQty: 0,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
      },
      {
        projectCode: 'DA-2026-001',
        materialCode: 'VT-OVER-IMPORT',
        materialName: 'Băng keo điện 3M',
        unit: 'Cuộn',
        estimatedQty: 10,
        plannedPurchaseQty: 10,
        actualImportQty: 15,
        remainingToImportQty: 0,
        actualExportQty: 2,
        actualInventoryQty: 13,
        plannedImportQty: 0,
        plannedExportQty: 0,
        plannedInventoryQty: 13,
        reservedQty: 0,
        minStockQty: 0,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
      },
      {
        projectCode: 'DA-2026-001',
        materialCode: 'VT-UNIMPORTED',
        materialName: 'Tủ điện phân phối MSB',
        unit: 'Bộ',
        estimatedQty: 30,
        plannedPurchaseQty: 25,
        actualImportQty: 0,
        remainingToImportQty: 30,
        actualExportQty: 0,
        actualInventoryQty: 0,
        plannedImportQty: 0,
        plannedExportQty: 0,
        plannedInventoryQty: 0,
        reservedQty: 0,
        minStockQty: 0,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
      },
      {
        projectCode: 'DA-2026-001',
        materialCode: 'VT-MIN-ONLY-HIDDEN',
        materialName: 'Vật tư chỉ có tồn tối thiểu',
        unit: 'Cái',
        estimatedQty: 0,
        plannedPurchaseQty: 0,
        actualImportQty: 0,
        remainingToImportQty: 0,
        actualExportQty: 0,
        actualInventoryQty: 0,
        plannedImportQty: 0,
        plannedExportQty: 0,
        plannedInventoryQty: 0,
        reservedQty: 0,
        minStockQty: 10,
        pendingDefectQty: 0,
        issuedFromPoQty: 0,
        issuedFromGeneralQty: 0,
      },
    ]);

    await renderPage();

    const table = container.querySelector('table.project-detail-stock-table');
    expect(table).not.toBeNull();
    const headers = [...table!.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    expect(headers).toEqual([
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
      'Cấp thẳng từ PO',
      'Cấp thẳng từ Kho tồn',
      'Tổng cấp thẳng',
    ]);
    expect(headers).not.toContain('Tồn tối thiểu');
    expect(container.querySelector('table.project-detail-stock-table input')).toBeNull();
    expect(container.textContent).not.toContain('mặt hàng đang dưới tồn tối thiểu');

    const rows = [...table!.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(4);
    expect(container.textContent).not.toContain('VT-MIN-ONLY-HIDDEN');

    const partialCells = [...rows[0].querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(partialCells.slice(0, 9)).toEqual(['VT-EST-PARTIAL', 'Cáp đồng trục RG6', 'Cuộn', '100', '80', '40', '60', '10', '30']);

    const noEstCells = [...rows[1].querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(noEstCells.slice(0, 9)).toEqual(['VT-NO-EST', 'Ốc vít inox M8', 'Hộp', '—', '12', '5', '—', '—', '5']);

    const overCells = [...rows[2].querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(overCells[3]).toBe('10');
    expect(overCells[5]).toBe('15');
    expect(overCells[6]).toContain('0');
    expect(overCells[6]).toContain('+5 vượt DT');

    const unimportedCells = [...rows[3].querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(unimportedCells.slice(0, 9)).toEqual(['VT-UNIMPORTED', 'Tủ điện phân phối MSB', 'Bộ', '30', '25', '—', '30', '—', '0']);
  });

  it('renders KPI currency values on .project-detail-stat-grid with mobileColumns={1}, regular space before VNĐ, and safe wrapping rules in CSS', async () => {
    vi.mocked(projectsService.getByCode).mockResolvedValue({
      ...mockProject,
      materialBudgetRemaining: -450_877_257.77,
    });

    await renderPage();

    const statGrid = container.querySelector('.project-detail-stat-grid');
    expect(statGrid?.className).toContain('erp-metrics-strip--mobile-1');

    const statValues = [...container.querySelectorAll('.project-detail-stat-grid .kpi-card__value')].map(
      el => el.textContent ?? '',
    );
    expect(statValues.some(v => v.includes('-450.877.257,77 VNĐ'))).toBe(true);
    for (const v of statValues) {
      expect(v).not.toContain('\u00a0VNĐ');
    }

    await act(async () => {
      clickTab('Dự toán');
    });
    const budgetStatGrid = container.querySelector('.project-detail-stat-grid');
    expect(budgetStatGrid?.className).toContain('erp-metrics-strip--mobile-1');

    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const wmsPanelsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/wms-panels-trees.css'),
      'utf-8',
    );
    const componentsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components.css'),
      'utf-8',
    );
    const statValueRule = wmsPanelsCss.match(
      /\.project-detail-page\s+\.project-detail-stat-grid\s+\.kpi-card__value\s*\{[^}]*\}/,
    );
    expect(statValueRule).not.toBeNull();
    expect(statValueRule?.[0]).toContain('font-size: clamp(0.9rem, 1.15vw, 1.3rem);');
    expect(statValueRule?.[0]).toContain('overflow-wrap: break-word;');
    expect(statValueRule?.[0]).toContain('word-break: normal;');
    expect(statValueRule?.[0]).not.toContain('word-break: keep-all');
    expect(statValueRule?.[0]).not.toContain('overflow-wrap: normal');

    const globalKpiValueRule = componentsCss.match(/\.kpi-card__value\s*\{[^}]*\}/);
    expect(globalKpiValueRule?.[0]).toContain('overflow-wrap: break-word;');
  });
});
