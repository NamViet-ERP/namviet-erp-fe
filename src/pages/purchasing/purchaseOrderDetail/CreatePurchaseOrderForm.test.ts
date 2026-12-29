import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../../../components/ui/Toast';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import { purchasePaymentDocTypesService } from '../../../services/purchasePaymentDocTypesService';
import { purchasePlansService } from '../../../services/purchasePlansService';
import { supplierPayablesService } from '../../../services/supplierPayablesService';
import { suppliersService } from '../../../services/suppliersService';
import type {
  PurchasePlanApiDto,
  PurchasePlanDetailApiDto,
  PurchasePlanLineApiDto,
} from '../../../types/api/purchasingApi';
import type { SupplierApiDto } from '../../../types/wms';
import { CreatePurchaseOrderForm } from './CreatePurchaseOrderForm';

vi.mock('../../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

vi.mock('../../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
    hasAny: () => true,
    hasAll: () => true,
  }),
}));

vi.mock('../../../services/purchasePaymentDocTypesService', async () => {
  const actual = await vi.importActual<typeof import('../../../services/purchasePaymentDocTypesService')>(
    '../../../services/purchasePaymentDocTypesService',
  );
  return {
    ...actual,
    purchasePaymentDocTypesService: {
      ...actual.purchasePaymentDocTypesService,
      list: vi.fn(),
    },
  };
});

vi.mock('../../../services/purchasePlansService', () => ({
  purchasePlansService: {
    list: vi.fn(),
    getByCode: vi.fn(),
  },
}));

vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    create: vi.fn(),
  },
}));

vi.mock('../../../services/supplierPayablesService', () => ({
  supplierPayablesService: {
    snapshot: vi.fn(),
  },
}));

vi.mock('../../../services/suppliersService', async () => {
  const actual = await vi.importActual<typeof import('../../../services/suppliersService')>(
    '../../../services/suppliersService',
  );
  return {
    ...actual,
    suppliersService: {
      ...actual.suppliersService,
      list: vi.fn(),
    },
  };
});

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function setSelectValue(el: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
    await Promise.resolve();
  });
}

function makePlanLine(overrides: Partial<PurchasePlanLineApiDto> = {}): PurchasePlanLineApiDto {
  return {
    id: 101,
    lineNo: 1,
    systemName: 'Hệ kết cấu thép',
    category: 'Thép hình',
    materialCode: 'VT-THEP-I300',
    productName: 'Thép hình I300x150x6.5x9',
    spec: 'SS400 · dài 12m',
    description: 'Cột chính nhà turbine',
    unit: 'Cây',
    quantity: 20,
    kgPerUnit: 440,
    lineNote: 'Giao tại cổng số 2',
    purchaseStatus: 'Chờ đặt hàng',
    budgetUnitPrice: 11_000_000,
    budgetAmount: 220_000_000,
    proposalUnitPrice: 10_000_000,
    proposalSupplierName: 'Công ty TNHH Vật Tư Miền Nam',
    proposalAmount: 200_000_000,
    purchaseUnitPrice: 10_100_000,
    purchaseSupplierName: 'Công ty Cổ phần Thép Hòa Phát',
    purchaseAmount: 202_000_000,
    selectedSupplierName: 'Công ty Cổ phần Thép Pomina',
    selectedUnitPrice: 10_000_000,
    selectionReason: 'Chốt giá mua thực tế theo báo giá ngày 20/11',
    orderedQty: 0,
    receivedQty: 0,
    defectQty: 0,
    remainingOrderableQty: 20,
    expectedDeliveryDate: '2026-12-10',
    actualReceiptDate: null,
    quotes: [],
    pos: [],
    lineType: 'material',
    ...overrides,
  };
}

const sampleSupplier: SupplierApiDto = {
  id: 7,
  supplierCode: 'NCC-HOAPHAT',
  supplierName: 'Công ty Cổ phần Thép Hòa Phát',
  taxCode: '0900189284',
  contactPhone: '02462848666',
  headquartersAddress: 'KCN Phố Nối A, Hưng Yên',
  maxDebtDays: 30,
  creditLimit: 5_000_000_000,
  rating: 'A',
  isBlacklisted: false,
  approvalStatus: 'approved',
  purchasedRevenue: 0,
  industryGroups: ['Thép'],
  contactCount: 1,
};

const samplePlanSummary: PurchasePlanApiDto = {
  code: 'KHMH-2026-014',
  kind: 'plan',
  projectCode: 'DA-CRM2',
  projectName: 'Cầu Rạch Miễu 2',
  status: 'approved',
  budgetTotal: 220_000_000,
  proposalTotal: 200_000_000,
  purchaseTotal: 202_000_000,
  paidTotal: 0,
  createdAt: '2026-11-20T08:00:00Z',
  revisionNumber: 1,
  isLatestRevision: true,
};

function makePlanDetail(lineOverrides: Partial<PurchasePlanLineApiDto> = {}): PurchasePlanDetailApiDto {
  return {
    ...samplePlanSummary,
    updatedAt: '2026-11-20T09:00:00Z',
    lines: [makePlanLine(lineOverrides)],
    relatedOrders: [],
  };
}

describe('CreatePurchaseOrderForm', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.clearAllMocks();

    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [samplePlanSummary],
      totalCount: 1,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(suppliersService.list).mockResolvedValue({
      items: [sampleSupplier],
      totalCount: 1,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(supplierPayablesService.snapshot).mockResolvedValue({
      supplierId: 7,
      supplierCode: 'NCC-HOAPHAT',
      supplierName: 'Công ty Cổ phần Thép Hòa Phát',
      outstanding: 120_000_000,
      creditLimit: 5_000_000_000,
      overdueCount: 0,
      overdueAmount: 0,
      unpaidCount: 1,
      overLimit: false,
      maxDebtDays: 30,
    });
    vi.mocked(purchaseOrdersService.create).mockResolvedValue({
      code: 'PO-2026-099',
    } as Awaited<ReturnType<typeof purchaseOrdersService.create>>);
    vi.mocked(purchasePaymentDocTypesService.list).mockResolvedValue([
      {
        id: 1,
        code: 'CO',
        name: 'C/O',
        description: 'Giấy chứng nhận xuất xứ',
        sortOrder: 10,
        isActive: true,
        isSystem: true,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 2,
        code: 'BBGH',
        name: 'Biên bản giao hàng',
        description: 'Biên bản bàn giao tại công trường',
        sortOrder: 20,
        isActive: true,
        isSystem: true,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ]);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  async function renderAndSelectLine(lineOverrides: Partial<PurchasePlanLineApiDto> = {}) {
    const planDetail = makePlanDetail(lineOverrides);
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(planDetail);
    const onCreated = vi.fn();
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            null,
            createElement(CreatePurchaseOrderForm, { onCreated }),
          ),
        ),
      );
    });
    await flush();

    const planInput = container.querySelector<HTMLInputElement>('input[aria-label="Mã kế hoạch mua hàng"]')!;
    vi.spyOn(planInput, 'getBoundingClientRect').mockReturnValue({
      width: 280,
      height: 36,
      top: 40,
      left: 40,
      bottom: 76,
      right: 320,
      x: 40,
      y: 40,
      toJSON: () => ({}),
    });
    await act(async () => {
      planInput.focus();
    });
    await flush();

    const planOption = Array.from(document.body.querySelectorAll('[role="option"]')).find(el =>
      el.textContent?.includes('KHMH-2026-014'),
    ) as HTMLElement | undefined;
    expect(planOption).toBeDefined();
    await act(async () => {
      planOption!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await flush();

    const supplierSelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Nhà cung cấp theo kế hoạch mua hàng"]',
    )!;
    const optionValues = Array.from(supplierSelect.options).map(o => o.value);
    expect(optionValues).toContain('Công ty Cổ phần Thép Hòa Phát');
    expect(optionValues).not.toContain('Công ty Cổ phần Thép Pomina');

    await act(async () => {
      setSelectValue(supplierSelect, 'Công ty Cổ phần Thép Hòa Phát');
    });
    await flush();

    const checkbox = container.querySelector<HTMLInputElement>(
      'input[aria-label="Chọn Thép hình I300x150x6.5x9"]',
    )!;
    await act(async () => {
      checkbox.click();
    });
    await flush();

    const addDocBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Thêm dòng'),
    )!;
    await act(async () => {
      addDocBtn.click();
    });
    await flush();

    return { onCreated };
  }

  it('auto-populates ĐG mua (10.100.000) and submits edited unitPrice to purchaseOrdersService.create', async () => {
    const { onCreated } = await renderAndSelectLine();

    const priceInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Đơn giá Thép hình I300x150x6.5x9"]',
    )!;
    expect(priceInput.value).toBe('10.100.000');

    await act(async () => {
      priceInput.focus();
    });
    await act(async () => {
      setInputValue(priceInput, '10500000');
    });
    await act(async () => {
      priceInput.blur();
    });
    await flush();
    expect(priceInput.value).toBe('10.500.000');

    const submitBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Tạo Đơn Hàng'),
    )!;
    await act(async () => {
      submitBtn.click();
    });
    await flush();

    expect(purchaseOrdersService.create).toHaveBeenCalledTimes(1);
    expect(purchaseOrdersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        planCode: 'KHMH-2026-014',
        supplierId: 7,
        lines: [
          expect.objectContaining({
            planLineId: 101,
            qty: 20,
            unitPrice: 10_500_000,
          }),
        ],
      }),
    );
    expect(onCreated).toHaveBeenCalledWith('PO-2026-099');
  });

  it('preserves full backend precision (>6 decimals) when unitPrice input is untouched', async () => {
    await renderAndSelectLine({ purchaseUnitPrice: 10_100_000.1234567 });

    const submitBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Tạo Đơn Hàng'),
    )!;
    await act(async () => {
      submitBtn.click();
    });
    await flush();

    expect(purchaseOrdersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            planLineId: 101,
            unitPrice: 10_100_000.1234567,
          }),
        ],
      }),
    );
  });

  it('blocks submit with warning toast when user erases unitPrice completely', async () => {
    await renderAndSelectLine();

    const priceInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Đơn giá Thép hình I300x150x6.5x9"]',
    )!;
    await act(async () => {
      priceInput.focus();
    });
    await act(async () => {
      setInputValue(priceInput, '');
    });
    await act(async () => {
      priceInput.blur();
    });
    await flush();

    const submitBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Tạo Đơn Hàng'),
    )!;
    await act(async () => {
      submitBtn.click();
    });
    await flush();

    expect(purchaseOrdersService.create).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('warning', 'Vui lòng nhập đơn giá hợp lệ.');
  });

  it('deduplicates supplier dropdown when KHMH lines mix supplierCode and supplierName for the same master supplier', async () => {
    const dangGiaPhatName = 'CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ XUẤT NHẬP KHẨU ĐẶNG GIA PHÁT';
    const dangGiaPhatSupplier: SupplierApiDto = {
      ...sampleSupplier,
      id: 42,
      supplierCode: 'NCC-PK-PHUKIEN-DANGGIAPHAT',
      supplierName: dangGiaPhatName,
    };
    vi.mocked(suppliersService.list).mockResolvedValue({
      items: [dangGiaPhatSupplier],
      totalCount: 1,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue({
      ...samplePlanSummary,
      updatedAt: '2026-11-20T09:00:00Z',
      lines: [
        makePlanLine({
          id: 201,
          lineNo: 1,
          materialCode: 'VT-PK-01',
          productName: 'Bản lề cửa thép chống cháy',
          purchaseSupplierName: 'NCC-PK-PHUKIEN-DANGGIAPHAT',
        }),
        makePlanLine({
          id: 202,
          lineNo: 2,
          materialCode: 'VT-PK-02',
          productName: 'Khóa tay gạt inox 304',
          purchaseSupplierName: dangGiaPhatName,
        }),
      ],
      relatedOrders: [],
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            null,
            createElement(CreatePurchaseOrderForm, { onCreated: vi.fn() }),
          ),
        ),
      );
    });
    await flush();

    const planInput = container.querySelector<HTMLInputElement>('input[aria-label="Mã kế hoạch mua hàng"]')!;
    vi.spyOn(planInput, 'getBoundingClientRect').mockReturnValue({
      width: 280,
      height: 36,
      top: 40,
      left: 40,
      bottom: 76,
      right: 320,
      x: 40,
      y: 40,
      toJSON: () => ({}),
    });
    await act(async () => {
      planInput.focus();
    });
    await flush();

    const planOption = Array.from(document.body.querySelectorAll('[role="option"]')).find(el =>
      el.textContent?.includes('KHMH-2026-014'),
    ) as HTMLElement | undefined;
    expect(planOption).toBeDefined();
    await act(async () => {
      planOption!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await flush();

    const supplierSelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Nhà cung cấp theo kế hoạch mua hàng"]',
    )!;
    const nonEmptyOptions = Array.from(supplierSelect.options)
      .map(o => o.value)
      .filter(Boolean);
    expect(nonEmptyOptions).toEqual([dangGiaPhatName]);

    await act(async () => {
      setSelectValue(supplierSelect, dangGiaPhatName);
    });
    await flush();

    expect(
      container.querySelector('input[aria-label="Chọn Bản lề cửa thép chống cháy"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('input[aria-label="Chọn Khóa tay gạt inox 304"]'),
    ).not.toBeNull();
  });

  it('Wave 2 A.5: submits line vatPercent when creating PO', async () => {
    vi.mocked(purchasePlansService.getByCode).mockResolvedValue(
      makePlanDetail({
        id: 701,
        productName: 'Thép tấm Q345B',
        materialCode: 'VT-Q345B',
        purchaseSupplierName: 'Công ty Cổ phần Thép Hòa Phát',
        remainingOrderableQty: 10,
        purchaseUnitPrice: 2_000_000,
      }),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(MemoryRouter, null, createElement(CreatePurchaseOrderForm, { onCreated: vi.fn() })),
        ),
      );
    });
    await flush();

    const planInput = container.querySelector<HTMLInputElement>('input[aria-label="Mã kế hoạch mua hàng"]')!;
    vi.spyOn(planInput, 'getBoundingClientRect').mockReturnValue({
      width: 280,
      height: 36,
      top: 40,
      left: 40,
      bottom: 76,
      right: 320,
      x: 40,
      y: 40,
      toJSON: () => ({}),
    });
    await act(async () => {
      planInput.focus();
    });
    await flush();

    const planOption = Array.from(document.body.querySelectorAll('[role="option"]')).find(el =>
      el.textContent?.includes('KHMH-2026-014'),
    ) as HTMLElement;
    await act(async () => {
      planOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await flush();

    const supplierSelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Nhà cung cấp theo kế hoạch mua hàng"]',
    )!;
    await act(async () => {
      setSelectValue(supplierSelect, 'Công ty Cổ phần Thép Hòa Phát');
    });
    await flush();

    const lineCheckbox = container.querySelector<HTMLInputElement>('input[aria-label="Chọn Thép tấm Q345B"]')!;
    await act(async () => {
      lineCheckbox.click();
    });

    const addDocBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Thêm dòng'),
    )!;
    await act(async () => {
      addDocBtn.click();
    });
    await flush();

    const vatInput = container.querySelector<HTMLInputElement>('input[aria-label="VAT (%) Thép tấm Q345B"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(vatInput, '8');
      vatInput.dispatchEvent(new Event('input', { bubbles: true }));
      vatInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const submitBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Tạo Đơn Hàng'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    await flush();

    expect(purchaseOrdersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            planLineId: 701,
            vatPercent: 8,
          }),
        ],
      }),
    );
  });
});
