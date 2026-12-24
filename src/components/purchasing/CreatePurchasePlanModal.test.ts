import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { projectsService } from '../../services/projectsService';
import { suppliersService } from '../../services/suppliersService';
import { materialsService } from '../../services/materialsService';
import { serviceExpenseItemsService } from '../../services/serviceExpenseItemsService';
import { purchasePlansService } from '../../services/purchasePlansService';
import { showToast } from '../ui/Toast';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import type { PurchasePlanDetailApiDto, PurchasePlanImportPreviewApiDto } from '../../types/api/purchasingApi';
import CreatePurchasePlanModal from './CreatePurchasePlanModal';

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/suppliersService', async () => {
  const actual = await vi.importActual<typeof import('../../services/suppliersService')>('../../services/suppliersService');
  return {
    ...actual,
    suppliersService: {
      ...actual.suppliersService,
      list: vi.fn(),
    },
  };
});

vi.mock('../../services/materialsService', () => ({
  materialsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/serviceExpenseItemsService', () => ({
  serviceExpenseItemsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/purchasePlansService', () => ({
  purchasePlansService: {
    getByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    importPreview: vi.fn(),
    downloadImportTemplate: vi.fn(),
    lookupSupplierMaterialRisks: vi.fn(),
  },
}));

vi.mock('../ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleProjects = [
  {
    projectCode: 'DA-CRM2',
    projectName: 'Cầu Rạch Miễu 2',
    projectType: 'EPC',
    pmId: 'pm-1',
    pmName: 'Nguyễn Hữu Phước',
    startDate: '2026-01-10T00:00:00Z',
    endDate: null,
    materialBudget: 2_000_000_000,
    status: 'Active',
    clientName: 'Ban QLDA Mỹ Thuận',
    scMembers: null,
    stockActualQty: 0,
    stockPlannedQty: 0,
    stockReservedQty: 0,
    stockMaterialCount: 0,
    approvedImportValue: 0,
    materialBudgetRemaining: 2_000_000_000,
    warehouseKeepers: [],
    stage: null,
  },
];

const sampleSuppliers = [
  {
    id: 1,
    supplierCode: 'NCC-HOA-PHAT',
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    taxCode: '0900189284',
    contactPhone: '02436282011',
    maxDebtDays: 30,
    rating: 'A',
    approvalStatus: 'Approved',
    isBlacklisted: false,
    purchasedRevenue: 1_200_000_000,
    industryGroups: ['Thép kết cấu'],
  },
];

const sampleMaterials = [
  {
    materialCode: 'VT-THEP-H300',
    materialName: 'Thép hình H300x300',
    categoryId: 1,
    categoryName: 'Thép kết cấu',
    categoryPath: { danhMuc: 'Vật tư chính', nhomVatTu: 'Thép hình' },
    unit: 'Cây',
    isConsumable: false,
    isActive: true,
    origin: 'Việt Nam',
    ceilingPrice: 4_500_000,
  },
];

const sampleServices = [
  {
    id: 10,
    code: 'DV-VC-01',
    name: 'Vận chuyển thiết bị siêu trường',
    type: 'service' as const,
    unit: 'Chuyến',
    referencePrice: 25_000_000,
    isActive: true,
  },
];

const existingPlanDetail: PurchasePlanDetailApiDto = {
  code: 'KHMH-2026-015',
  projectCode: 'DA-CRM2',
  projectName: 'Cầu Rạch Miễu 2',
  kind: 'plan',
  status: 'draft',
  revisionNumber: 1,
  isLatestRevision: true,
  note: 'Đợt 1 sắt thép kết cấu',
  budgetTotal: 90_000_000,
  proposalTotal: 88_000_000,
  purchaseTotal: 0,
  paidTotal: 0,
  createdAt: '2026-11-10T08:00:00Z',
  updatedAt: '2026-11-10T08:00:00Z',
  lines: [
    {
      id: 501,
      lineNo: 1,
      lineType: 'material',
      materialCode: 'VT-THEP-H300',
      productName: 'Thép hình H300x300',
      unit: 'Cây',
      quantity: 20,
      orderedQty: 0,
      receivedQty: 0,
      defectQty: 0,
      remainingOrderableQty: 20,
      budgetUnitPrice: 4_500_000,
      requiredDate: '2026-12-01T00:00:00Z',
      quotes: [],
    },
  ],
};

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

async function selectProjectOption(dialog: HTMLElement, queryOrMatch: string) {
  const projectInput = dialog.querySelector('input[aria-label="Dự án"]') as HTMLInputElement;
  expect(projectInput).not.toBeNull();
  await act(async () => {
    projectInput.focus();
    setInputValue(projectInput, queryOrMatch);
  });
  const optionEl = [...document.body.querySelectorAll('[role="option"]')].find(
    el => el.textContent?.includes(queryOrMatch),
  ) as HTMLElement;
  expect(optionEl, `Project option matching "${queryOrMatch}" should exist`).toBeTruthy();
  await act(async () => {
    optionEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  });
}

describe('CreatePurchasePlanModal characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 24,
      y: 120,
      top: 120,
      left: 24,
      right: 344,
      bottom: 160,
      width: 320,
      height: 40,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });

    vi.mocked(projectsService.list).mockResolvedValue({
      items: sampleProjects as never,
      totalCount: sampleProjects.length,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(suppliersService.list).mockResolvedValue({
      items: sampleSuppliers as never,
      totalCount: sampleSuppliers.length,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(materialsService.list).mockResolvedValue({
      items: sampleMaterials as never,
      totalCount: sampleMaterials.length,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(serviceExpenseItemsService.list).mockResolvedValue({
      items: sampleServices as never,
      total: sampleServices.length,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(existingPlanDetail);
    vi.mocked(purchasePlansService.create).mockResolvedValue({
      ...existingPlanDetail,
      code: 'KHMH-2026-101',
    });
    vi.mocked(purchasePlansService.update).mockResolvedValue(existingPlanDetail);
    vi.mocked(purchasePlansService.lookupSupplierMaterialRisks).mockResolvedValue([]);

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

  async function flushQueries() {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  async function renderModal(props: Partial<Parameters<typeof CreatePurchasePlanModal>[0]> = {}) {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(CreatePurchasePlanModal, {
            open: true,
            onClose: vi.fn(),
            ...props,
          }),
        ),
      );
    });
    await flushQueries();
  }

  it('selects project, picks a catalog item, adds/expands/removes lines, and creates plan', async () => {
    const onCreated = vi.fn();
    const onClose = vi.fn();
    await renderModal({ onCreated, onClose });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector('.md-dialog.pur-create-plan-modal')).not.toBeNull();
    expect(dialog.textContent).toContain('Tạo kế hoạch mua hàng');

    await selectProjectOption(dialog, 'DA-CRM2');

    const noteInput = dialog.querySelector('input[aria-label="Ghi chú KHMH"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(noteInput, 'KHMH vật tư nhịp chính');
    });

    // Add a second line, then remove it
    const addLineBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Thêm dòng',
    ) as HTMLButtonElement;
    expect(addLineBtn).toBeTruthy();
    await act(async () => {
      addLineBtn.click();
    });
    expect(dialog.querySelectorAll('table.pur-create-plan__table tbody tr')).toHaveLength(2);

    const removeLine2Btn = dialog.querySelector('button[aria-label="Xóa dòng 2"]') as HTMLButtonElement;
    expect(removeLine2Btn).not.toBeNull();
    await act(async () => {
      removeLine2Btn.click();
    });
    expect(dialog.querySelectorAll('table.pur-create-plan__table tbody tr')).toHaveLength(1);

    // Pick material VT-THEP-H300 via PurchaseItemAutocomplete
    const itemInput = dialog.querySelector('table.pur-create-plan__table input[role="combobox"]') as HTMLInputElement;
    expect(itemInput).not.toBeNull();
    await act(async () => {
      itemInput.focus();
      setInputValue(itemInput, 'VT-THEP-H300');
    });
    const optionEl = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-THEP-H300'),
    ) as HTMLElement;
    expect(optionEl).toBeTruthy();
    await act(async () => {
      optionEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect(dialog.textContent).toContain('VT-THEP-H300');

    // Expand detail row and inspect date controls
    const expandBtn = dialog.querySelector('button[aria-label="Mở chi tiết"]') as HTMLButtonElement;
    expect(expandBtn).not.toBeNull();
    await act(async () => {
      expandBtn.click();
    });
    const detailRow = dialog.querySelector('.pur-create-plan__detail-row');
    expect(detailRow).not.toBeNull();
    expect(detailRow?.textContent).toContain('Ngày cần hàng');
    expect(detailRow?.textContent).toContain('Ngày giao dự kiến');
    expect(detailRow?.textContent).toContain('Ngày nhận thực tế');

    // Submit create
    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        projectCode: 'DA-CRM2',
        note: 'KHMH vật tư nhịp chính',
        kind: 'plan',
        lines: expect.arrayContaining([
          expect.objectContaining({
            materialCode: 'VT-THEP-H300',
            unit: 'Cây',
            quantity: 1,
          }),
        ]),
      }),
    );
    expect(onCreated).toHaveBeenCalledWith('KHMH-2026-101');
  });

  it('hydrates existing plan in edit mode and submits update', async () => {
    const onSaved = vi.fn();
    await renderModal({ editCode: 'KHMH-2026-015', onSaved });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Sửa KHMH KHMH-2026-015');

    const projectInput = dialog.querySelector('input[aria-label="Dự án"]') as HTMLInputElement;
    expect(projectInput).not.toBeNull();
    expect(projectInput.value).toBe('[DA-CRM2] Cầu Rạch Miễu 2');
    expect(projectInput.disabled).toBe(true);
    expect(projectInput.readOnly).toBe(true);

    const noteInput = dialog.querySelector('input[aria-label="Ghi chú KHMH"]') as HTMLInputElement;
    expect(noteInput.value).toBe('Đợt 1 sắt thép kết cấu');
    expect(dialog.textContent).toContain('VT-THEP-H300');

    await act(async () => {
      setInputValue(noteInput, 'Đợt 1 sắt thép kết cấu (đã điều chỉnh)');
    });

    const saveBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.update).toHaveBeenCalledWith(
      'KHMH-2026-015',
      expect.objectContaining({
        note: 'Đợt 1 sắt thép kết cấu (đã điều chỉnh)',
      }),
    );
    expect(onSaved).toHaveBeenCalledWith('KHMH-2026-015');
  });

  it('renders missing-material warning banner and blocks save when imported code is unknown', async () => {
    const previewWithUnknownCode: PurchasePlanImportPreviewApiDto = {
      projectCode: 'DA-CRM2',
      sheetName: 'KHMH_T11',
      totalRows: 1,
      validRowCount: 1,
      errorRowCount: 0,
      mappedColumns: [],
      errors: [],
      lines: [
        {
          rowNumber: 2,
          lineNo: 1,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-CHUA-KHAI-BAO',
          productName: 'Thép tấm chưa khai báo',
          unit: 'Tấm',
          quantity: 5,
          budgetUnitPrice: 12_000_000,
          quotes: [],
        },
      ],
    };
    vi.mocked(purchasePlansService.importPreview).mockResolvedValue(previewWithUnknownCode);

    await renderModal({});

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog, 'DA-CRM2');

    const fileInput = dialog.querySelector('input[aria-label="File Excel KHMH"]') as HTMLInputElement;
    const excelFile = new File(['excel-bytes'], 'khmh_crm2.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [excelFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const importBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Import',
    ) as HTMLButtonElement;
    await act(async () => {
      importBtn.click();
    });
    await flushQueries();

    expect(dialog.textContent).toContain('Phát hiện 1 dòng vật tư chưa có trong danh mục hệ thống:');
    expect(dialog.textContent).toContain('VT-CHUA-KHAI-BAO');
    expect(dialog.textContent).toContain('Thép tấm chưa khai báo');

    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });

    expect(purchasePlansService.create).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(
      'error',
      expect.stringContaining('VT-CHUA-KHAI-BAO'),
    );
  });

  it('does not fetch modal catalog or project lists when open is false', async () => {
    await renderModal({ open: false });

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(projectsService.list).not.toHaveBeenCalled();
    expect(suppliersService.list).not.toHaveBeenCalled();
    expect(materialsService.list).not.toHaveBeenCalled();
    expect(serviceExpenseItemsService.list).not.toHaveBeenCalled();
  });

  it('ignores null materialCode or service code entries when open is true', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [{ ...sampleMaterials[0], materialCode: null }, sampleMaterials[0]] as never,
      totalCount: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(serviceExpenseItemsService.list).mockResolvedValue({
      items: [{ ...sampleServices[0], code: null }, sampleServices[0]] as never,
      total: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });

    await renderModal({ open: true });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector('.md-dialog.pur-create-plan-modal')).not.toBeNull();
    expect(dialog.textContent).toContain('Tạo kế hoạch mua hàng');
  });

  it('preserves exact Excel amounts and displayed VND totals on import and create without auto-recalculation', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [
        {
          ...sampleMaterials[0],
          materialCode: 'VT-INOX-304',
          materialName: 'Tấm Inox 304 dày 10mm',
          unit: 'Tấm',
        },
        {
          ...sampleMaterials[0],
          materialCode: 'VT-THEP-TAM',
          materialName: 'Thép tấm A515 dày 20mm',
          unit: 'Tấm',
        },
      ] as never,
      totalCount: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });

    const previewWithExactAmounts: PurchasePlanImportPreviewApiDto = {
      projectCode: 'DA-CRM2',
      sheetName: 'KHMH_INOX',
      totalRows: 2,
      validRowCount: 2,
      errorRowCount: 0,
      mappedColumns: [],
      errors: [],
      lines: [
        {
          rowNumber: 2,
          lineNo: 1,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-INOX-304',
          productName: 'Tấm Inox 304 dày 10mm',
          unit: 'Tấm',
          quantity: 16,
          kgPerUnit: 194,
          budgetUnitPrice: 928_000,
          budgetAmount: 180_032_000,
          proposalKgPerUnit: 194,
          proposalUnitPrice: 13_916_000,
          proposalAmount: 222_656_000,
          purchaseKgPerUnit: 194,
          purchaseUnitPrice: 13_725_000,
          purchaseAmount: 219_600_000,
          selectedUnitPrice: 13_916_000,
          selectedAmount: 222_656_000,
          quotes: [],
        },
        {
          rowNumber: 3,
          lineNo: 2,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-THEP-TAM',
          productName: 'Thép tấm A515 dày 20mm',
          unit: 'Tấm',
          quantity: 1,
          kgPerUnit: 2434,
          budgetUnitPrice: 26_000,
          budgetAmount: 63_284_000,
          proposalKgPerUnit: 2434,
          proposalUnitPrice: 26_681.56,
          proposalAmount: 64_942_909,
          purchaseKgPerUnit: 2434,
          purchaseUnitPrice: 64_046_455,
          purchaseAmount: 64_046_455,
          selectedUnitPrice: 26_681.56,
          selectedAmount: 64_942_909,
          quotes: [],
        },
      ],
    };
    vi.mocked(purchasePlansService.importPreview).mockResolvedValue(previewWithExactAmounts);

    await renderModal({});

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog, 'DA-CRM2');

    const fileInput = dialog.querySelector('input[aria-label="File Excel KHMH"]') as HTMLInputElement;
    const excelFile = new File(['excel-bytes'], 'khmh_inox.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [excelFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const importBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Import',
    ) as HTMLButtonElement;
    await act(async () => {
      importBtn.click();
    });
    await flushQueries();

    const tfoot = dialog.querySelector('table.pur-create-plan__table tfoot') as HTMLElement;
    const subtotals = dialog.querySelector('.pur-create-plan__subtotals') as HTMLElement;
    expect(tfoot.textContent).toContain(formatCurrencyFull(243_316_000));
    expect(subtotals.textContent).toContain(`Đề xuất: ${formatCurrencyFull(287_598_909)}`);
    expect(subtotals.textContent).toContain(`Mua hàng: ${formatCurrencyFull(287_598_909)}`);

    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        projectCode: 'DA-CRM2',
        lines: [
          expect.objectContaining({
            materialCode: 'VT-INOX-304',
            quantity: 16,
            kgPerUnit: 194,
            budgetAmount: 180_032_000,
            proposalAmount: 222_656_000,
            purchaseAmount: 219_600_000,
            selectedAmount: 222_656_000,
          }),
          expect.objectContaining({
            materialCode: 'VT-THEP-TAM',
            quantity: 1,
            kgPerUnit: 2434,
            budgetAmount: 63_284_000,
            proposalAmount: 64_942_909,
            purchaseAmount: 64_046_455,
            selectedAmount: 64_942_909,
          }),
        ],
      }),
    );
  });

  it('unlocks and recalculates all populated stages when quantity changes while keeping lump-sum stages without unitPrice intact', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [
        {
          ...sampleMaterials[0],
          materialCode: 'VT-INOX-304',
          materialName: 'Tấm Inox 304 dày 10mm',
          unit: 'Tấm',
        },
        {
          ...sampleMaterials[0],
          materialCode: 'VT-LUMP-SUM',
          materialName: 'Phụ kiện lắp đặt trọn gói',
          unit: 'Bộ',
        },
      ] as never,
      totalCount: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });

    vi.mocked(purchasePlansService.importPreview).mockResolvedValue({
      projectCode: 'DA-CRM2',
      sheetName: 'KHMH_INOX',
      totalRows: 2,
      validRowCount: 2,
      errorRowCount: 0,
      mappedColumns: [],
      errors: [],
      lines: [
        {
          rowNumber: 2,
          lineNo: 1,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-INOX-304',
          productName: 'Tấm Inox 304 dày 10mm',
          unit: 'Tấm',
          quantity: 16,
          kgPerUnit: 194,
          budgetUnitPrice: 58_000,
          budgetAmount: 180_032_000,
          proposalUnitPrice: 13_916_000,
          proposalAmount: 222_656_000,
          purchaseUnitPrice: 13_725_000,
          purchaseAmount: 219_600_000,
          selectedUnitPrice: 13_916_000,
          selectedAmount: 222_656_000,
          quotes: [],
        },
        {
          rowNumber: 3,
          lineNo: 2,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-LUMP-SUM',
          productName: 'Phụ kiện lắp đặt trọn gói',
          unit: 'Bộ',
          quantity: 10,
          budgetUnitPrice: 500_000,
          budgetAmount: 5_000_000,
          proposalUnitPrice: null,
          proposalAmount: 15_000_000,
          quotes: [],
        },
      ],
    });

    await renderModal({});

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog, 'DA-CRM2');

    const fileInput = dialog.querySelector('input[aria-label="File Excel KHMH"]') as HTMLInputElement;
    const excelFile = new File(['excel-bytes'], 'khmh_inox.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [excelFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const importBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Import',
    ) as HTMLButtonElement;
    await act(async () => {
      importBtn.click();
    });
    await flushQueries();

    // Change quantity from 16 -> 20 on row 1 (all 4 stages have unitPrice) and 10 -> 12 on row 2 (proposal has empty unitPrice)
    const qtyInput1 = dialog.querySelector('input[aria-label="Số lượng dòng 1"]') as HTMLInputElement;
    const qtyInput2 = dialog.querySelector('input[aria-label="Số lượng dòng 2"]') as HTMLInputElement;
    expect(qtyInput1).not.toBeNull();
    expect(qtyInput2).not.toBeNull();
    await act(async () => {
      setInputValue(qtyInput1, '20');
      setInputValue(qtyInput2, '12');
    });

    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            materialCode: 'VT-INOX-304',
            quantity: 20,
            // Budget recalculated: 20 * 194 * 58_000 = 225_040_000
            budgetAmount: 225_040_000,
            // Proposal, purchase, selected also unlock & recalculate because unitPrice is populated
            proposalAmount: 278_320_000,
            purchaseAmount: 274_500_000,
            selectedAmount: 278_320_000,
          }),
          expect.objectContaining({
            materialCode: 'VT-LUMP-SUM',
            quantity: 12,
            budgetAmount: 6_000_000,
            // Lump-sum stage without unitPrice is preserved verbatim instead of wiping to null
            proposalAmount: 15_000_000,
          }),
        ],
      }),
    );
  });

  it('switches between Dùng giá Excel and Dùng giá Web tính, updating displayed totals and submitted payload with stage-isolated KG/ĐVT', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [
        {
          ...sampleMaterials[0],
          materialCode: 'VT-INOX-304',
          materialName: 'Tấm Inox 304 dày 10mm',
          unit: 'Tấm',
        },
        {
          ...sampleMaterials[0],
          materialCode: 'VT-VAN-BI',
          materialName: 'Van bi mặt bích DN100',
          unit: 'Cái',
        },
      ] as never,
      totalCount: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });

    vi.mocked(purchasePlansService.importPreview).mockResolvedValue({
      projectCode: 'DA-CRM2',
      sheetName: 'KHMH_RECONCILE',
      totalRows: 2,
      validRowCount: 2,
      errorRowCount: 0,
      mappedColumns: [],
      errors: [],
      lines: [
        {
          rowNumber: 4,
          lineNo: 1,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-INOX-304',
          productName: 'Tấm Inox 304 dày 10mm',
          unit: 'Tấm',
          quantity: 16,
          kgPerUnit: 194,
          budgetUnitPrice: 58_000,
          budgetAmount: 180_032_000,
          proposalKgPerUnit: null,
          proposalUnitPrice: 58_000,
          proposalAmount: 180_032_000, // Excel multiplied by 194, Web computes 16 * 58.000 = 928.000
          purchaseKgPerUnit: null,
          purchaseUnitPrice: 13_725_000,
          purchaseAmount: 219_600_000,
          selectedUnitPrice: 13_725_000,
          selectedAmount: 219_600_000,
          quotes: [],
        },
        {
          rowNumber: 5,
          lineNo: 2,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-VAN-BI',
          productName: 'Van bi mặt bích DN100',
          unit: 'Cái',
          quantity: 10,
          budgetUnitPrice: 500_000,
          budgetAmount: 4_500_000, // Excel discounted 4.5M vs Web 10 * 500k = 5M
          quotes: [],
        },
      ],
    });

    await renderModal({});

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog, 'DA-CRM2');

    const fileInput = dialog.querySelector('input[aria-label="File Excel KHMH"]') as HTMLInputElement;
    const excelFile = new File(['excel-bytes'], 'khmh_reconcile.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [excelFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const importBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Import',
    ) as HTMLButtonElement;
    await act(async () => {
      importBtn.click();
    });
    await flushQueries();

    // Reconciliation summary is visible with mismatch info
    const reconcilePanel = dialog.querySelector('.pur-create-plan__reconcile') as HTMLElement;
    expect(reconcilePanel).not.toBeNull();
    expect(reconcilePanel.textContent).toContain('Lệch 2 dòng (2 mục)');

    // Default mode is Dùng giá Excel
    const tfoot = dialog.querySelector('table.pur-create-plan__table tfoot') as HTMLElement;
    const subtotals = dialog.querySelector('.pur-create-plan__subtotals') as HTMLElement;
    expect(tfoot.textContent).toContain(formatCurrencyFull(184_532_000));
    expect(subtotals.textContent).toContain(`Đề xuất: ${formatCurrencyFull(180_032_000)}`);

    // Switch to Dùng giá Web tính
    const webModeBtn = [...reconcilePanel.querySelectorAll('button[role="radio"]')].find(
      b => b.textContent?.trim() === 'Dùng giá Web tính',
    ) as HTMLButtonElement;
    expect(webModeBtn).toBeTruthy();
    await act(async () => {
      webModeBtn.click();
    });

    expect(webModeBtn.getAttribute('aria-checked')).toBe('true');
    expect(tfoot.textContent).toContain(formatCurrencyFull(185_032_000));
    expect(subtotals.textContent).toContain(`Đề xuất: ${formatCurrencyFull(928_000)}`);

    // Also verify KG/ĐVT đề xuất & KG/ĐVT mua hàng inputs exist inside expanded detail row
    const expandBtn = dialog.querySelector('button[aria-label="Mở chi tiết"]') as HTMLButtonElement;
    await act(async () => {
      expandBtn.click();
    });
    expect(dialog.querySelector('input[aria-label="KG/ĐVT đề xuất"]')).not.toBeNull();
    expect(dialog.querySelector('input[aria-label="KG/ĐVT mua hàng"]')).not.toBeNull();

    // Submit while in Web mode -> payload carries Web-calculated amounts
    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        projectCode: 'DA-CRM2',
        lines: [
          expect.objectContaining({
            materialCode: 'VT-INOX-304',
            budgetAmount: 180_032_000,
            proposalAmount: 928_000,
            purchaseAmount: 219_600_000,
            selectedAmount: 219_600_000,
          }),
          expect.objectContaining({
            materialCode: 'VT-VAN-BI',
            budgetAmount: 5_000_000,
          }),
        ],
      }),
    );
  });

  it('shows edit-mode reconciliation panel, allows stage-level Tính lại SL×ĐG and Dùng giá Web tính switcher, while defaulting to Giữ giá đã lưu', async () => {
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue({
      ...existingPlanDetail,
      lines: [
        {
          id: 501,
          lineNo: 1,
          lineType: 'material',
          materialCode: 'VT-THEP-H300',
          productName: 'Thép hình H300x300',
          unit: 'Cây',
          quantity: 10,
          kgPerUnit: 50,
          budgetUnitPrice: 100_000,
          budgetAmount: 45_000_000, // saved 45M vs Web 50M
          proposalUnitPrice: 120_000,
          proposalAmount: 1_000_000, // saved 1M vs Web 1.2M
          orderedQty: 0,
          receivedQty: 0,
          defectQty: 0,
          remainingOrderableQty: 10,
          quotes: [],
        },
      ],
    });

    await renderModal({ editCode: 'KHMH-2026-015' });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const reconcilePanel = dialog.querySelector('.pur-create-plan__reconcile') as HTMLElement;
    expect(reconcilePanel).not.toBeNull();
    expect(reconcilePanel.textContent).toContain('Lệch 1 dòng (2 mục)');
    expect(reconcilePanel.textContent).toContain('Giá đã lưu');

    const keepSavedBtn = [...reconcilePanel.querySelectorAll('button[role="radio"]')].find(
      b => b.textContent?.trim() === 'Giữ giá đã lưu',
    ) as HTMLButtonElement;
    const webModeBtn = [...reconcilePanel.querySelectorAll('button[role="radio"]')].find(
      b => b.textContent?.trim() === 'Dùng giá Web tính',
    ) as HTMLButtonElement;
    expect(keepSavedBtn.getAttribute('aria-checked')).toBe('true');
    expect(webModeBtn.getAttribute('aria-checked')).toBe('false');

    // Expand detail row to verify stage Thành tiền + Tính lại SL×ĐG button
    const expandBtn = dialog.querySelector('button[aria-label="Mở chi tiết"]') as HTMLButtonElement;
    await act(async () => {
      expandBtn.click();
    });
    const detailRow = dialog.querySelector('.pur-create-plan__detail-row') as HTMLElement;
    expect(detailRow.textContent).toContain(formatCurrencyFull(1_000_000));
    const recalcBtns = [...detailRow.querySelectorAll('button')].filter(
      b => b.textContent?.trim() === 'Tính lại SL×ĐG',
    ) as HTMLButtonElement[];
    expect(recalcBtns).toHaveLength(1);

    // Click Tính lại SL×ĐG on Đề xuất mua -> proposal recalculates to 1.2M while Dự toán stays 45M
    await act(async () => {
      recalcBtns[0].click();
    });
    expect(detailRow.textContent).toContain(formatCurrencyFull(1_200_000));
    const tfoot = dialog.querySelector('table.pur-create-plan__table tfoot') as HTMLElement;
    expect(tfoot.textContent).toContain(formatCurrencyFull(45_000_000));

    // Toggle Dùng giá Web tính -> Dự toán also uses Web formula (50M) and saves cleanly
    await act(async () => {
      webModeBtn.click();
    });
    expect(webModeBtn.getAttribute('aria-checked')).toBe('true');
    expect(tfoot.textContent).toContain(formatCurrencyFull(50_000_000));

    const saveBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.update).toHaveBeenCalledWith(
      'KHMH-2026-015',
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            materialCode: 'VT-THEP-H300',
            budgetAmount: 50_000_000,
            proposalAmount: 1_200_000,
          }),
        ],
      }),
    );
  });

  it('replaces budgetUnitPrice and unlocks budgetAmount when picking a different material in edit mode', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [
        sampleMaterials[0],
        {
          ...sampleMaterials[0],
          materialCode: 'VT-ONG-DN100',
          materialName: 'Ống thép đúc DN100',
          unit: 'Ống',
          ceilingPrice: 2_000_000,
        },
      ] as never,
      totalCount: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue({
      ...existingPlanDetail,
      lines: [
        {
          ...existingPlanDetail.lines![0],
          quantity: 20,
          budgetUnitPrice: 4_500_000,
          budgetAmount: 90_000_000,
        },
      ],
    });

    await renderModal({ editCode: 'KHMH-2026-015' });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const itemInput = dialog.querySelector('table.pur-create-plan__table input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      itemInput.focus();
      setInputValue(itemInput, 'VT-ONG-DN100');
    });

    const optionEl = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-ONG-DN100'),
    ) as HTMLElement;
    expect(optionEl).toBeTruthy();
    await act(async () => {
      optionEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    const tfoot = dialog.querySelector('table.pur-create-plan__table tfoot') as HTMLElement;
    expect(tfoot.textContent).toContain(formatCurrencyFull(40_000_000));

    const saveBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.update).toHaveBeenCalledWith(
      'KHMH-2026-015',
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            materialCode: 'VT-ONG-DN100',
            unit: 'Ống',
            quantity: 20,
            budgetUnitPrice: 2_000_000,
            budgetAmount: 40_000_000,
          }),
        ],
      }),
    );
  });

  it('guards revision draft lines: disables delete when orderedQty > 0, blocks quantity < orderedQty, and preserves sourcePlanLineId', async () => {
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue({
      ...existingPlanDetail,
      code: 'KHMH-2026-015-R2',
      revisionNumber: 2,
      supersedesPlanCode: 'KHMH-2026-015',
      lines: [
        {
          ...existingPlanDetail.lines![0],
          id: 201,
          sourcePlanLineId: 101,
          quantity: 10,
          orderedQty: 6,
          remainingOrderableQty: 4,
        },
      ],
    });
    vi.mocked(purchasePlansService.update).mockResolvedValue({
      ...existingPlanDetail,
      code: 'KHMH-2026-015-R2',
    });

    await renderModal({ editCode: 'KHMH-2026-015-R2' });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const deleteBtn = dialog.querySelector('button[aria-label="Xóa dòng 1"]') as HTMLButtonElement;
    expect(deleteBtn).toBeTruthy();
    expect(deleteBtn.disabled).toBe(true);
    expect(dialog.textContent).toContain('Đã đặt: 6');

    const qtyInput = dialog.querySelector('input[aria-label="Số lượng dòng 1"]') as HTMLInputElement;
    expect(qtyInput).toBeTruthy();
    await act(async () => {
      setInputValue(qtyInput, '4');
    });

    const saveBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(showToast).toHaveBeenCalledWith(
      'warning',
      expect.stringContaining('không được nhỏ hơn số lượng đã đặt hàng (6)'),
    );
    expect(purchasePlansService.update).not.toHaveBeenCalled();

    // Updating quantity >= orderedQty succeeds and preserves sourcePlanLineId
    await act(async () => {
      setInputValue(qtyInput, '8');
    });
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.update).toHaveBeenCalledWith(
      'KHMH-2026-015-R2',
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            sourcePlanLineId: 101,
            quantity: 8,
          }),
        ],
      }),
    );
  });

  it('sends full-precision imported unitPrice to purchasePlansService.create when submitting Tạo KHMH', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [
        {
          ...sampleMaterials[0],
          materialCode: 'VT-THEP-TAM',
          materialName: 'Thép tấm A515 dày 20mm',
          unit: 'Tấm',
        },
      ] as never,
      totalCount: 1,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(purchasePlansService.importPreview).mockResolvedValue({
      projectCode: 'DA-CRM2',
      sheetName: 'KHMH_PRECISION',
      totalRows: 1,
      validRowCount: 1,
      errorRowCount: 0,
      mappedColumns: [],
      errors: [],
      lines: [
        {
          rowNumber: 7,
          lineNo: 1,
          isValid: true,
          lineType: 'material',
          materialCode: 'VT-THEP-TAM',
          productName: 'Thép tấm A515 dày 20mm',
          unit: 'Tấm',
          quantity: 1,
          kgPerUnit: 2434,
          proposalKgPerUnit: 2434,
          proposalUnitPrice: 26818.181818181816,
          proposalAmount: 65275454.55,
          selectedUnitPrice: 26818.181818181816,
          selectedAmount: 65275454.55,
          quotes: [
            {
              sortOrder: 1,
              supplierName: 'Công ty Cổ phần Thép Hòa Phát',
              kgPerUnit: 2434,
              unitPrice: 26818.181818181816,
              amount: 65275454.55,
            },
          ],
        },
      ],
    });

    await renderModal({});

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog, 'DA-CRM2');

    const fileInput = dialog.querySelector('input[aria-label="File Excel KHMH"]') as HTMLInputElement;
    const excelFile = new File(['excel-bytes'], 'khmh_precision.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput, 'files', { value: [excelFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const importBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Import',
    ) as HTMLButtonElement;
    await act(async () => {
      importBtn.click();
    });
    await flushQueries();

    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        projectCode: 'DA-CRM2',
        lines: [
          expect.objectContaining({
            materialCode: 'VT-THEP-TAM',
            proposalUnitPrice: 26818.181818181816,
            selectedUnitPrice: 26818.181818181816,
            quotes: [
              expect.objectContaining({
                unitPrice: 26818.181818181816,
              }),
            ],
          }),
        ],
      }),
    );
  });

  it('deduplicates projectCode === projectName in ProjectAutocomplete options and closed label', async () => {
    vi.mocked(projectsService.list).mockResolvedValue({
      items: [
        {
          ...sampleProjects[0],
          projectCode: '24-DABACO',
          projectName: '24-DABACO',
          clientName: 'Tập đoàn Dabaco',
        },
      ] as never,
      totalCount: 1,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });

    await renderModal({});
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const projectInput = dialog.querySelector('input[aria-label="Dự án"]') as HTMLInputElement;
    await act(async () => {
      projectInput.focus();
    });

    const optionEl = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('[24-DABACO]'),
    ) as HTMLElement;
    expect(optionEl).toBeTruthy();
    expect(optionEl.textContent).not.toContain('24-DABACO — 24-DABACO');
    expect(optionEl.textContent).not.toContain('[24-DABACO] 24-DABACO');

    await act(async () => {
      optionEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect(projectInput.value).toBe('24-DABACO');
  });

  it('supports targetScope=factory with read-only Kho vật tư phụ and submits projectCode=null', async () => {
    const onCreated = vi.fn();
    await renderModal({ targetScope: 'factory', onCreated });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Tạo KHMH Kho vật tư phụ');
    expect(projectsService.list).not.toHaveBeenCalled();

    const warehouseInput = dialog.querySelector('input[aria-label="Kho nhận"]') as HTMLInputElement;
    expect(warehouseInput).not.toBeNull();
    expect(warehouseInput.value).toBe('Kho vật tư phụ');
    expect(warehouseInput.readOnly).toBe(true);
    expect(warehouseInput.disabled).toBe(true);

    const itemInput = dialog.querySelector('table.pur-create-plan__table input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      itemInput.focus();
      setInputValue(itemInput, 'VT-THEP-H300');
    });
    const optionEl = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-THEP-H300'),
    ) as HTMLElement;
    await act(async () => {
      optionEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    const submitBtn = [...dialog.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo KHMH'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        targetScope: 'factory',
        projectCode: null,
        kind: 'plan',
      }),
    );
    expect(onCreated).toHaveBeenCalledWith('KHMH-2026-101');
  });

  it('auto-fills category, spec, and description from catalog for both KHMH and MHPS creation and clears them onClear', async () => {
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [
        {
          ...sampleMaterials[0],
          materialCode: 'VT-THEP-H300',
          materialName: 'Thép hình H300x300',
          categoryName: 'Thép kết cấu',
          categoryPath: { danhMuc: 'Vật tư chính', nhomVatTu: 'Thép hình' },
          technicalSpec: 'SS400 L=12m',
          generalTechnicalSpec: 'Tiêu chuẩn JIS G3101',
        },
        {
          ...sampleMaterials[0],
          materialCode: 'VT-ONG-GEN',
          materialName: 'Ống thép mạ kẽm DN50',
          categoryName: 'Ống công nghiệp',
          categoryPath: { danhMuc: 'Vật tư phụ', nhomVatTu: null },
          technicalSpec: null,
          generalTechnicalSpec: 'BS1387 Class B',
          unit: 'Cây',
          ceilingPrice: 650_000,
        },
        {
          ...sampleMaterials[0],
          materialCode: 'VT-VAN-STD',
          materialName: 'Van bi đồng DN25',
          categoryName: 'Van nước',
          categoryPath: { danhMuc: 'Vật tư MEP', nhomVatTu: 'Van' },
          technicalSpec: 'DN25 PN16',
          generalTechnicalSpec: null,
          qualityStandard: 'ISO 9001',
          unit: 'Cái',
          ceilingPrice: 280_000,
        },
        {
          ...sampleMaterials[0],
          materialCode: 'VT-CAP-STD',
          materialName: 'Cáp chống cháy 2x2.5',
          categoryName: 'Cáp điện',
          categoryPath: { danhMuc: 'Vật tư điện', nhomVatTu: 'Cáp' },
          technicalSpec: '2x2.5mm2',
          generalTechnicalSpec: 'Chịu nhiệt 750°C',
          qualityStandard: 'IEC 60331',
          unit: 'Mét',
          ceilingPrice: 45_000,
        },
      ] as never,
      totalCount: 2,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(serviceExpenseItemsService.list).mockResolvedValue({
      items: [
        {
          ...sampleServices[0],
          code: 'DV-VC-01',
          name: 'Vận chuyển thiết bị siêu trường',
          description: 'Vận chuyển bằng xe moóc lùn từ cảng về công trường',
        },
      ] as never,
      total: 1,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });

    // 1. KHMH (kind='plan'): select material -> auto-fills category & spec; switch to service -> clears category/spec & fills description; clear -> empties all
    await renderModal({ kind: 'plan' });
    const dialog1 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog1, 'DA-CRM2');

    const expandBtn1 = dialog1.querySelector('button[aria-label="Mở chi tiết"]') as HTMLButtonElement;
    await act(async () => {
      expandBtn1.click();
    });

    const itemInput1 = dialog1.querySelector('table.pur-create-plan__table input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      itemInput1.focus();
      setInputValue(itemInput1, 'VT-THEP-H300');
    });
    const matOption1 = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-THEP-H300'),
    ) as HTMLElement;
    await act(async () => {
      matOption1.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    expect((dialog1.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('Vật tư chính');
    expect((dialog1.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('Thép hình');
    expect((dialog1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('SS400 L=12m');
    expect((dialog1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('Tiêu chuẩn JIS G3101');

    // Re-selecting same material preserves manual edits while filling blank fields from catalog
    await act(async () => {
      setInputValue(dialog1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement, '');
      setInputValue(dialog1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement, 'Dầm chính cầu');
      itemInput1.focus();
    });
    const sameMatOpt = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-THEP-H300'),
    ) as HTMLElement;
    await act(async () => {
      sameMatOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect((dialog1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('SS400 L=12m');
    expect((dialog1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('Dầm chính cầu');

    // Switch to service item -> clears material category/spec, auto-fills description
    await act(async () => {
      itemInput1.focus();
      setInputValue(itemInput1, 'DV-VC-01');
    });
    const svcOption1 = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('DV-VC-01'),
    ) as HTMLElement;
    await act(async () => {
      svcOption1.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    expect((dialog1.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('');
    expect((dialog1.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('');
    expect((dialog1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((dialog1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe(
      'Vận chuyển bằng xe moóc lùn từ cảng về công trường',
    );

    // Clear input -> clears category, materialGroup, spec, description cleanly
    await act(async () => {
      setInputValue(itemInput1, '');
    });
    expect((dialog1.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('');
    expect((dialog1.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('');
    expect((dialog1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((dialog1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('');

    // 2. MHPS (kind='adhoc'): fallback to categoryPath.danhMuc + generalTechnicalSpec (in description) and qualityStandard fallback
    await renderModal({ open: false });
    await renderModal({ kind: 'adhoc' });
    const dialog2 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await selectProjectOption(dialog2, 'DA-CRM2');

    const expandBtn2 = dialog2.querySelector('button[aria-label="Mở chi tiết"]') as HTMLButtonElement;
    await act(async () => {
      expandBtn2.click();
    });

    const itemInput2 = dialog2.querySelector('table.pur-create-plan__table input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      itemInput2.focus();
      setInputValue(itemInput2, 'VT-VAN-STD');
    });
    const stdOption1 = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-VAN-STD'),
    ) as HTMLElement;
    await act(async () => {
      stdOption1.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect((dialog2.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('DN25 PN16');
    expect((dialog2.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('ISO 9001');

    await act(async () => {
      itemInput2.focus();
      setInputValue(itemInput2, 'VT-CAP-STD');
    });
    const stdOption2 = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-CAP-STD'),
    ) as HTMLElement;
    await act(async () => {
      stdOption2.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect((dialog2.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('2x2.5mm2');
    expect((dialog2.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('Chịu nhiệt 750°C · IEC 60331');

    await act(async () => {
      itemInput2.focus();
      setInputValue(itemInput2, 'VT-ONG-GEN');
    });
    const matOption2 = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-ONG-GEN'),
    ) as HTMLElement;
    await act(async () => {
      matOption2.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    expect((dialog2.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('Vật tư phụ');
    expect((dialog2.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('');
    expect((dialog2.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((dialog2.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('BS1387 Class B');

    const submitBtn2 = [...dialog2.querySelectorAll('.md-dialog__footer button')].find(
      b => b.textContent?.includes('Tạo phiếu'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn2.click();
    });
    await flushQueries();

    expect(purchasePlansService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'adhoc',
        lines: [
          expect.objectContaining({
            materialCode: 'VT-ONG-GEN',
            category: 'Vật tư phụ',
            materialGroup: null,
            spec: null,
            description: 'BS1387 Class B',
          }),
        ],
      }),
    );
  });
});
