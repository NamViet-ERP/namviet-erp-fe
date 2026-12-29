import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Transfer } from '../../types';
import { transfersService } from '../../services/transfersService';
import { materialsService } from '../../services/materialsService';
import { projectsService } from '../../services/projectsService';
import { stocktakesService } from '../../services/stocktakesService';
import { stockService } from '../../services/stockService';
import { factoryPurchasingService } from '../../services/factoryPurchasingService';
import { apiClient, saveBlob } from '../../lib/apiClient';
import { showToast } from '../../components/ui/Toast';
import TransferListPageRoute from './TransferListPageApi';
import TransferDetailModal from './transfer/TransferDetailModal';

vi.mock('../../services/transfersService', () => ({
  transfersService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    submit: vi.fn(),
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

vi.mock('../../services/factoryPurchasingService', () => ({
  factoryPurchasingService: {
    getSummary: vi.fn(),
    getStock: vi.fn(),
    getProjectPlanLines: vi.fn(),
    getProjectExports: vi.fn(),
    downloadProjectExportsExcel: vi.fn(),
  },
}));

vi.mock('../../services/stockService', () => ({
  stockService: {
    getCompanyAvailability: vi.fn(),
    getMatrix: vi.fn(),
    getWarehouseInventory: vi.fn(),
  },
}));

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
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

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleTransfers: Transfer[] = [
  {
    id: 'tf-1',
    voucherCode: 'CK-2026-007',
    date: '25/11/2026',
    createdAt: '2026-11-25T08:00:00.000Z',
    fromWarehouseId: 'WH-CRM2',
    fromWarehouseName: 'Kho Cầu Rạch Miễu 2',
    toWarehouseId: 'WH-CENTRAL',
    toWarehouseName: 'Kho trung tâm',
    project: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    items: [
      { productId: 'VT-CAP-CU95', sku: 'VT-CAP-CU95', name: 'Cáp đồng trần 95mm2', qty: 120, unit: 'Mét' },
    ],
    status: 'draft',
    createdBy: 'Nguyễn Hoàng Nam',
    note: 'Hoàn trả cáp dư sau nghiệm thu hạng mục trạm',
  },
  {
    id: 'tf-2',
    voucherCode: 'CK-2026-008',
    date: '25/11/2026',
    createdAt: '2026-11-25T09:45:00.000Z',
    fromWarehouseId: 'WH-CRM2',
    fromWarehouseName: 'Kho Cầu Rạch Miễu 2',
    toWarehouseId: 'WH-VSIP3',
    toWarehouseName: 'Kho KCN VSIP III',
    project: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    toProject: 'DA-VSIP3',
    toProjectName: 'Nhà máy Mayzer VSIP III',
    items: [
      { productId: 'VT-ONG-D114', sku: 'VT-ONG-D114', name: 'Ống thép đúc D114', qty: 30, unit: 'Mét' },
    ],
    status: 'pending',
    createdBy: 'Lê Thị Thu Hà',
    note: 'Điều chuyển ống thép sang VSIP III',
  },
  {
    id: 'tf-3',
    voucherCode: 'CK-2026-009',
    date: '24/11/2026',
    createdAt: '2026-11-24T11:00:00.000Z',
    fromWarehouseId: 'WH-VSIP3',
    fromWarehouseName: 'Kho KCN VSIP III',
    toWarehouseId: 'WH-CENTRAL',
    toWarehouseName: 'Kho trung tâm',
    project: 'DA-VSIP3',
    projectName: 'Nhà máy Mayzer VSIP III',
    items: [
      { productId: 'VT-VAN-BI-DN50', sku: 'VT-VAN-BI-DN50', name: 'Van bi inox DN50', qty: 8, unit: 'Cái' },
    ],
    status: 'approved',
    createdBy: 'Trần Minh Quang',
    approvedBy: 'Phạm Văn An',
    approvedAt: '2026-11-24T15:20:00.000Z',
    note: 'Đã nhập lại kho trung tâm',
  },
];

function setSearchInput(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TransferListPageApi characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();

    vi.mocked(transfersService.list).mockResolvedValue(sampleTransfers);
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
    vi.mocked(stockService.getCompanyAvailability).mockResolvedValue([
      {
        materialCode: 'VT-ONG-D114',
        generalAvailableQty: 60,
        factoryAvailableQty: 10,
      },
      {
        materialCode: 'VT-BULONG-M16',
        generalAvailableQty: 120,
        factoryAvailableQty: 80,
      },
    ]);
    vi.mocked(factoryPurchasingService.getStock).mockResolvedValue([
      {
        materialCode: 'VT-BULONG-M16',
        materialName: 'Bu lông neo M16',
        unit: 'Bộ',
        actualQty: 100,
        availableQty: 80,
        latestPrice: 45_000,
        totalValue: 4_500_000,
      },
      {
        materialCode: 'VT-QUEHAN-32',
        materialName: 'Que hàn 3.2mm',
        unit: 'Kg',
        actualQty: 50,
        availableQty: 50,
        latestPrice: 35_000,
        totalValue: 1_750_000,
      },
    ]);
    vi.mocked(factoryPurchasingService.getProjectPlanLines).mockResolvedValue([
      {
        planLineId: 901,
        planCode: 'KHMH-2026-001',
        lineNo: 1,
        materialCode: 'VT-BULONG-M16',
        productName: 'Bu lông neo M16',
        unit: 'Bộ',
        planKind: 'plan',
        plannedQty: 30,
        orderedQty: 0,
        generalIssuedQty: 0,
        factoryIssuedQty: 5,
        remainingOrderableQty: 25,
        availableQty: 80,
        factoryAvailableQty: 80,
        factoryLatestPrice: 45_000,
        unitPrice: 45_000,
      },
    ]);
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
          createElement(MemoryRouter, null, createElement(TransferListPageRoute)),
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

  it('filters rows by typeTabs (return/cross-project), status tabs, and search query', async () => {
    await renderPage();

    expect(container.querySelectorAll('tbody tr').length).toBe(3);
    expect(container.querySelector('tbody tr .nv-code-cell .nv-code-cell__creator')?.textContent).toBe('Nguyễn Hoàng Nam');
    expect(container.querySelector('tbody tr:nth-child(3) .nv-approval-actor__avatar')?.textContent).toBe('PA');

    await act(async () => {
      clickTab('Chuyển sang Kho dự án khác');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('CK-2026-008');

    await act(async () => {
      clickTab('Hoàn trả Kho tồn');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(2);
    expect(container.textContent).toContain('CK-2026-007');
    expect(container.textContent).toContain('CK-2026-009');

    await act(async () => {
      clickTab('Nháp');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('CK-2026-007');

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
      setSearchInput(searchEl, 'CK-2026-008');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('Nhà máy Mayzer VSIP III');
  });

  it('opens create modal and guards Excel export toast on saveBlob return value', async () => {
    await renderPage();

    const createBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Tạo phiếu chuyển'),
    ) as HTMLButtonElement;
    await act(async () => {
      createBtn.click();
    });
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Tạo phiếu chuyển kho dự án');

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
      '/api/transfers/export',
      expect.objectContaining({ status: undefined, search: undefined }),
    );
    expect(showToast).toHaveBeenCalledWith('success', 'Đã xuất danh sách phiếu chuyển');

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

  it('supports factory-issue mode with required Mục đích xuất (CHẾ TẠO / LẮP ĐẶT), KHMH/MHPS picker, and no direct-issue toggle', async () => {
    vi.mocked(transfersService.create).mockResolvedValue({
      ...sampleTransfers[0],
      id: 'tf-factory-1',
      voucherCode: 'CK-2026-099',
      fromWarehouseId: 'wh-factory',
      fromWarehouseName: 'Kho vật tư phụ',
      toProject: 'DA-CRM2',
      toProjectName: 'Cầu Rạch Miễu 2',
      isFactoryDirectIssue: false,
      exportPurpose: 'che_tao',
      exportPurposeLabel: 'CHẾ TẠO',
      totalAmount: 1_125_000,
    });

    await renderPage();

    const createBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Tạo phiếu chuyển'),
    ) as HTMLButtonElement;
    await act(async () => {
      createBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const factoryModeBtn = [...dialog.querySelectorAll('[role="radio"]')].find(b =>
      b.textContent?.includes('Xuất Kho vật tư phụ → Dự án'),
    ) as HTMLButtonElement;
    expect(factoryModeBtn).toBeDefined();

    await act(async () => {
      factoryModeBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(dialog.textContent).toContain('Xuất Kho vật tư phụ → Dự án');
    expect(dialog.textContent).not.toContain('Nhập vào Kho Dự án');
    expect(dialog.textContent).toContain('không qua sổ tồn Kho dự án');
    expect(dialog.textContent).toContain('Mục đích xuất');
    expect(dialog.textContent).toContain('CHẾ TẠO');
    expect(dialog.textContent).toContain('LẮP ĐẶT');

    // Select target project DA-CRM2
    const targetProjectSelect = dialog.querySelector('select') as HTMLSelectElement;
    expect(targetProjectSelect).not.toBeNull();
    await act(async () => {
      targetProjectSelect.value = 'DA-CRM2';
      targetProjectSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    // Check KHMH/MHPS line picker appears & pick VT-BULONG-M16
    expect(dialog.textContent).toContain('Chọn nhanh từ KHMH / MHPS đã duyệt của kho dự án');
    expect(dialog.textContent).toContain('KHMH');
    const khmhCheckbox = dialog.querySelector('input[aria-label="Chọn dòng KHMH VT-BULONG-M16"]') as HTMLInputElement;
    expect(khmhCheckbox).not.toBeNull();
    await act(async () => {
      khmhCheckbox.click();
    });

    // Attempting submit without Mục đích xuất shows validation error and does not call API
    const submitPendingBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.trim() === 'Chốt dự kiến',
    ) as HTMLButtonElement;
    await act(async () => {
      submitPendingBtn.click();
    });
    expect(transfersService.create).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain('Vui lòng chọn mục đích xuất (CHẾ TẠO hoặc LẮP ĐẶT)');

    // Pick CHẾ TẠO and submit
    const cheTaoPill = [...dialog.querySelectorAll('[role="radio"]')].find(b =>
      b.textContent?.trim() === 'CHẾ TẠO',
    ) as HTMLButtonElement;
    expect(cheTaoPill).toBeDefined();
    await act(async () => {
      cheTaoPill.click();
    });
    await act(async () => {
      submitPendingBtn.click();
    });

    expect(transfersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        fromWarehouseId: 'wh-factory',
        project: '',
        toProject: 'DA-CRM2',
        isFactoryDirectIssue: true,
        exportPurpose: 'che_tao',
        items: expect.arrayContaining([
          expect.objectContaining({
            productId: 'VT-BULONG-M16',
            purchasePlanLineId: 901,
            qty: 25,
          }),
        ]),
      }),
    );
  });

  it('supports general-issue (Kho tồn → Kho dự án) mode, MHPS quick-pick badge, and wh-general payload', async () => {
    vi.mocked(transfersService.list).mockResolvedValue([
      ...sampleTransfers,
      {
        ...sampleTransfers[0],
        id: 'tf-gen-1',
        voucherCode: 'CK-2026-105',
        fromWarehouseId: 'wh-general',
        fromWarehouseName: 'Kho tồn',
        project: '',
        projectName: '',
        toProject: 'DA-CRM2',
        toProjectName: 'Cầu Rạch Miễu 2',
        status: 'pending',
      },
    ]);
    vi.mocked(factoryPurchasingService.getProjectPlanLines).mockImplementation(async (_projectCode, scope) => {
      if (scope === 'general') {
        return [
          {
            planLineId: 955,
            planCode: 'MHPS-2026-009',
            lineNo: 1,
            materialCode: 'VT-ONG-D114',
            productName: 'Ống thép đúc D114',
            unit: 'Mét',
            planKind: 'adhoc',
            plannedQty: 20,
            orderedQty: 0,
            generalIssuedQty: 5,
            factoryIssuedQty: 0,
            remainingOrderableQty: 15,
            availableQty: 60,
            factoryAvailableQty: 10,
            factoryLatestPrice: 0,
            unitPrice: 120_000,
          },
        ];
      }
      return [];
    });
    vi.mocked(transfersService.create).mockResolvedValue({
      ...sampleTransfers[0],
      id: 'tf-gen-new',
      voucherCode: 'CK-2026-106',
      fromWarehouseId: 'wh-general',
      fromWarehouseName: 'Kho tồn',
      toProject: 'DA-CRM2',
      toProjectName: 'Cầu Rạch Miễu 2',
    });

    await renderPage();

    // Verify new general-issue tab exists & filters correctly
    await act(async () => {
      clickTab('Kho tồn → Kho dự án');
    });
    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('CK-2026-105');

    const createBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Tạo phiếu chuyển'),
    ) as HTMLButtonElement;
    await act(async () => {
      createBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const generalModeBtn = [...dialog.querySelectorAll('[role="radio"]')].find(b =>
      b.textContent?.includes('Kho tồn → Kho dự án'),
    ) as HTMLButtonElement;
    expect(generalModeBtn).toBeDefined();

    await act(async () => {
      generalModeBtn.click();
    });

    expect(dialog.textContent).toContain('Kho tồn → Kho dự án');
    expect(dialog.textContent).not.toContain('Mục đích xuất');

    const targetProjectSelect = dialog.querySelector('select') as HTMLSelectElement;
    await act(async () => {
      targetProjectSelect.value = 'DA-CRM2';
      targetProjectSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(factoryPurchasingService.getProjectPlanLines).toHaveBeenCalledWith('DA-CRM2', 'general');
    expect(dialog.textContent).toContain('MHPS');
    expect(dialog.textContent).toContain('MHPS-2026-009');

    const mhpsCheckbox = dialog.querySelector('input[aria-label="Chọn dòng KHMH VT-ONG-D114"]') as HTMLInputElement;
    expect(mhpsCheckbox).not.toBeNull();
    await act(async () => {
      mhpsCheckbox.click();
    });

    const submitPendingBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.trim() === 'Chốt dự kiến',
    ) as HTMLButtonElement;
    await act(async () => {
      submitPendingBtn.click();
    });

    expect(transfersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        fromWarehouseId: 'wh-general',
        project: '',
        toProject: 'DA-CRM2',
        isFactoryDirectIssue: false,
        items: expect.arrayContaining([
          expect.objectContaining({
            productId: 'VT-ONG-D114',
            purchasePlanLineId: 955,
            qty: 15,
          }),
        ]),
      }),
    );
  });

  it('opens detail modal automatically from location.state.openVoucherCode and stays closed after closing', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [{ pathname: '/warehouse/transfer', state: { openVoucherCode: 'CK-2026-008' } }] },
            createElement(TransferListPageRoute),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('CK-2026-008');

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

  it('displays Mục đích xuất badge in TransferTable and Mục đích xuất field in TransferDetailModal', async () => {
    vi.mocked(transfersService.list).mockResolvedValue([
      {
        ...sampleTransfers[0],
        id: 'tf-fac-lapdat',
        voucherCode: 'CK-2026-120',
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho vật tư phụ',
        project: '',
        projectName: '',
        toProject: 'DA-CRM2',
        toProjectName: 'Cầu Rạch Miễu 2',
        exportPurpose: 'lap_dat',
        exportPurposeLabel: 'LẮP ĐẶT',
        status: 'approved',
      },
    ]);

    await renderPage();

    const row = container.querySelector('tbody tr') as HTMLTableRowElement;
    expect(row).not.toBeNull();
    expect(row.textContent).toContain('CK-2026-120');
    expect(row.textContent).toContain('LẮP ĐẶT');

    await act(async () => {
      row.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Mục đích xuất');
    expect(dialog.textContent).toContain('LẮP ĐẶT');
  });

  it('filters transfers by Dự án and Mục đích xuất (CHẾ TẠO / LẮP ĐẶT) and updates summary strip', async () => {
    vi.mocked(projectsService.list).mockResolvedValue({
      items: [
        {
          projectCode: 'DA-CRM2',
          projectName: 'Cầu Rạch Miễu 2',
          status: 'Active',
        },
        {
          projectCode: 'DA-LTA',
          projectName: 'Sân bay Long Thành',
          status: 'Active',
        },
      ] as never,
      totalCount: 2,
      totalPages: 1,
      page: 1,
      pageSize: 200,
    });
    vi.mocked(transfersService.list).mockResolvedValue([
      {
        ...sampleTransfers[0],
        id: 'tf-f1',
        voucherCode: 'CK-2026-201',
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho vật tư phụ',
        toProject: 'DA-CRM2',
        toProjectName: 'Cầu Rạch Miễu 2',
        isFactoryDirectIssue: true,
        exportPurpose: 'che_tao',
        exportPurposeLabel: 'CHẾ TẠO',
        status: 'approved',
        items: [{ lineId: 1, productId: 'VT-1', sku: 'VT-1', name: 'Bulong', unit: 'Cái', qty: 10 }],
        totalAmount: 1_000_000,
      },
      {
        ...sampleTransfers[0],
        id: 'tf-f2',
        voucherCode: 'CK-2026-202',
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho vật tư phụ',
        toProject: 'DA-LTA',
        toProjectName: 'Sân bay Long Thành',
        isFactoryDirectIssue: true,
        exportPurpose: 'lap_dat',
        exportPurposeLabel: 'LẮP ĐẶT',
        status: 'approved',
        items: [{ lineId: 2, productId: 'VT-2', sku: 'VT-2', name: 'Ống thép', unit: 'Cây', qty: 20 }],
        totalAmount: 2_500_000,
      },
    ]);

    await renderPage();

    const projectSelect = container.querySelector('#transfer-project-filter') as HTMLSelectElement;
    expect(projectSelect).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(projectSelect, 'DA-LTA');
      projectSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(container.textContent).toContain('CK-2026-202');
    expect(container.textContent).not.toContain('CK-2026-201');
    expect(container.textContent).toContain('Tổng SL vật tư:');
    expect(container.textContent).toContain('20');

    const resetBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xóa lọc'),
    ) as HTMLButtonElement | undefined;
    expect(resetBtn).toBeDefined();
    await act(async () => {
      resetBtn?.click();
    });
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);

    const cheTaoFilter = [...container.querySelectorAll('[aria-label="Lọc mục đích xuất"] button')].find(
      b => b.textContent?.trim() === 'CHẾ TẠO',
    ) as HTMLButtonElement;
    expect(cheTaoFilter).toBeDefined();
    await act(async () => {
      cheTaoFilter.click();
    });

    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(container.textContent).toContain('CK-2026-201');
    expect(container.textContent).not.toContain('CK-2026-202');
  });

  it('Wave 2 A.6: shows kgPerUnit & price/kg in TransferDetailModal when canViewPrices=true and hides money when false', async () => {
    const weightedTransfer: Transfer = {
      ...sampleTransfers[0],
      id: 'tf-kg-1',
      voucherCode: 'CK-2026-300',
      fromWarehouseId: 'wh-factory',
      fromWarehouseName: 'Kho vật tư phụ',
      toProject: 'DA-CRM2',
      toProjectName: 'Cầu Rạch Miễu 2',
      isFactoryDirectIssue: true,
      exportPurpose: 'che_tao',
      exportPurposeLabel: 'CHẾ TẠO',
      totalAmount: 10_000_000,
      items: [
        {
          lineId: 1,
          productId: 'VT-THEP-T10',
          sku: 'VT-THEP-T10',
          name: 'Thép tấm dày 10mm',
          qty: 2,
          unit: 'Tấm',
          unitPrice: 20_000,
          totalAmount: 2_000_000,
          kgPerUnit: 50,
        },
      ],
    };

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            null,
            createElement(TransferDetailModal, {
              isOpen: true,
              onClose: vi.fn(),
              selected: weightedTransfer,
              canViewPrices: true,
              isSubmitPending: false,
              isApprovePending: false,
              onSubmit: vi.fn(),
              onApprove: vi.fn(),
            }),
          ),
        ),
      );
    });

    const visibleText = (document.body.querySelector('[role="dialog"]')?.textContent ?? '').replace(/\u00a0/g, ' ');
    expect(visibleText).toContain('20.000 đ/kg · 50 kg/ĐVT');
    expect(visibleText).toContain('2.000.000 VNĐ');

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            null,
            createElement(TransferDetailModal, {
              isOpen: true,
              onClose: vi.fn(),
              selected: weightedTransfer,
              canViewPrices: false,
              isSubmitPending: false,
              isApprovePending: false,
              onSubmit: vi.fn(),
              onApprove: vi.fn(),
            }),
          ),
        ),
      );
    });

    const hiddenText = (document.body.querySelector('[role="dialog"]')?.textContent ?? '').replace(/\u00a0/g, ' ');
    expect(hiddenText).not.toContain('kg/ĐVT');
    expect(hiddenText).not.toContain('20.000 VNĐ');
    expect(hiddenText).not.toContain('2.000.000 VNĐ');
    expect(hiddenText).not.toContain('Tổng giá trị');
  });
});
