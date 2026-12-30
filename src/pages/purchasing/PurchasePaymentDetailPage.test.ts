import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as printSheetModule from '../../lib/purchasing/printPoSheet';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import { purchasePaymentDocTypesService } from '../../services/purchasePaymentDocTypesService';
import { purchasePaymentPlansService } from '../../services/purchasePaymentPlansService';
import { purchasePaymentsService } from '../../services/purchasePaymentsService';
import type {
  PurchaseOrderApiDto,
  PurchaseOrderDetailApiDto,
  PurchasePaymentApiDto,
  PurchasePaymentNextStageApiDto,
} from '../../types/api/purchasingApi';
import { paymentDetailSubtitle } from './payments/paymentStatusHelpers';
import PurchasePaymentDetailPage from './PurchasePaymentDetailPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../services/purchasePaymentsService', () => ({
  purchasePaymentsService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    submit: vi.fn(),
    pay: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock('../../services/purchasePaymentPlansService', () => ({
  purchasePaymentPlansService: {
    list: vi.fn(),
    getNextStage: vi.fn(),
  },
}));

vi.mock('../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    list: vi.fn(),
    getByCode: vi.fn(),
  },
}));

vi.mock('../../services/purchasePaymentDocTypesService', async () => {
  const actual = await vi.importActual<typeof import('../../services/purchasePaymentDocTypesService')>(
    '../../services/purchasePaymentDocTypesService',
  );
  return {
    ...actual,
    purchasePaymentDocTypesService: {
      ...actual.purchasePaymentDocTypesService,
      list: vi.fn(),
    },
  };
});

const mockHas = vi.fn((_perm: string) => true);
vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) => mockHas(perm),
    hasAny: (perms: string[]) => perms.some(p => mockHas(p)),
    hasAll: (perms: string[]) => perms.every(p => mockHas(p)),
  }),
}));

vi.mock('../../constants/systemUsers', () => ({
  getSessionUser: () => ({
    id: 'usr-cungung-01',
    username: 'nguyenvanhoang',
    name: 'Nguyễn Văn Hoàng',
    role: 'purchasing',
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleOrders: PurchaseOrderApiDto[] = [
  {
    code: 'PO-2026-041',
    planCode: 'KHMH-2026-014',
    projectCode: 'DA-NHONTRACH-03',
    projectName: 'Nhà máy Nhiệt điện Nhơn Trạch 3',
    supplierId: 12,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    orderDate: '2026-11-10',
    createdAt: '2026-11-10T08:00:00Z',
    totalAmount: 300_000_000,
    approvalStatus: 'approved',
    orderPlacementStatus: 'placed',
    deliveryStatus: 'partial',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    supplierPaymentTermsDays: 30,
  },
];

const sampleOrderDetail: PurchaseOrderDetailApiDto = {
  code: 'PO-2026-041',
  planCode: 'KHMH-2026-014',
  projectCode: 'DA-NHONTRACH-03',
  projectName: 'Nhà máy Nhiệt điện Nhơn Trạch 3',
  supplierId: 12,
  supplierName: 'Công ty Cổ phần Thép Hòa Phát',
  orderDate: '2026-11-10',
  createdAt: '2026-11-10T08:00:00Z',
  updatedAt: '2026-11-12T09:00:00Z',
  totalAmount: 300_000_000,
  approvalStatus: 'approved',
  orderPlacementStatus: 'placed',
  deliveryStatus: 'partial',
  paymentStatus: 'unpaid',
  paymentWarning: false,
  note: 'Giao đợt 1 theo tiến độ',
  supplierPaymentTermsDays: 30,
  paymentDueDate: '2026-12-10',
  createdByName: 'Nguyễn Văn Hoàng',
  lines: [
    {
      id: 1,
      materialCode: 'VT-THEP-I300',
      sku: 'THEP-I300',
      name: 'Thép hình I300x150x6.5x9',
      unit: 'Cây',
      ordered: 50,
      received: 25,
      poPrice: 6_000_000,
      estPrice: 6_500_000,
      lineAmount: 300_000_000,
      warrantyMonths: 12,
      warrantyAnchorType: 'delivery',
    },
  ],
  installments: [
    {
      id: 1,
      stageNumber: 1,
      percent: 50,
      status: 'pending',
      requiredDocTypes: ['HD', 'BBGH'],
      documents: [],
    },
    {
      id: 2,
      stageNumber: 2,
      percent: 50,
      status: 'pending',
      requiredDocTypes: ['BBNT'],
      documents: [],
    },
  ],
};

function makePayment(overrides: Partial<PurchasePaymentApiDto> = {}): PurchasePaymentApiDto {
  return {
    code: 'DNTT-2026-009',
    poCode: 'PO-2026-041',
    stageNumber: 1,
    supplierId: 12,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    invoiceNo: 'HD-2611-088',
    amount: 150_000_000,
    dueDate: '2026-12-10',
    status: 'draft',
    note: 'Thanh toán đợt 1 hợp đồng thép I300',
    createdAt: '2026-11-15T08:30:00Z',
    createdByName: 'Nguyễn Văn Hoàng',
    ...overrides,
  };
}

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function findButtonByText(rootEl: ParentNode, text: string): HTMLButtonElement {
  const found = Array.from(rootEl.querySelectorAll('button')).find(b => b.textContent?.includes(text));
  if (!found) throw new Error(`Button containing "${text}" not found`);
  return found;
}

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  mockHas.mockImplementation(() => true);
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

  vi.mocked(purchaseOrdersService.list).mockResolvedValue({
    items: sampleOrders,
    totalCount: sampleOrders.length,
    page: 1,
    pageSize: 200,
    totalPages: 1,
  });
  vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue(sampleOrderDetail);
  vi.mocked(purchasePaymentsService.list).mockResolvedValue({
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 50,
    totalPages: 1,
  });
  vi.mocked(purchasePaymentDocTypesService.list).mockResolvedValue([
    {
      id: 1,
      code: 'BBGH',
      name: 'Biên bản giao hàng',
      description: 'Biên bản bàn giao vật tư tại công trường',
      sortOrder: 10,
      isActive: true,
      isSystem: true,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
    {
      id: 2,
      code: 'BBNT',
      name: 'Biên bản nghiệm thu',
      description: 'Biên bản nghiệm thu khối lượng',
      sortOrder: 20,
      isActive: true,
      isSystem: true,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ]);

  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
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
    await new Promise(resolve => setTimeout(resolve, 60));
  });
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 60));
  });
}

async function renderPaymentPage(initialEntry: string) {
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
              path: '/purchasing/payments/new',
              element: createElement(PurchasePaymentDetailPage),
            }),
            createElement(Route, {
              path: '/purchasing/payments/:code',
              element: createElement(PurchasePaymentDetailPage),
            }),
          ),
        ),
      ),
    );
  });
  await flushQueries();
}

describe('PurchasePaymentDetailPage characterization', () => {
  it('create mode: PO selection hydrates stage banner, amount, and blocks save on missing-doc gate banner', async () => {
    const blockedStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      stageNumber: 1,
      totalStages: 2,
      percent: 50,
      amount: 150_000_000,
      poTotalAmount: 300_000_000,
      missingDocTypes: ['HD', 'BBGH'],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue(blockedStage);

    await renderPaymentPage('/purchasing/payments/new');

    const poInput = container.querySelector('input[placeholder="Tìm mã PO, NCC hoặc KHMH…"]') as HTMLInputElement;
    expect(poInput).toBeTruthy();

    await act(async () => {
      poInput.focus();
      setInputValue(poInput, 'PO-2026-041');
    });

    const option = [...document.body.querySelectorAll('[role="option"]')].find(el =>
      el.textContent?.includes('PO-2026-041'),
    ) as HTMLElement;
    expect(option).toBeTruthy();

    await act(async () => {
      option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    await flushQueries();

    expect(container.textContent).toContain('Đợt 1/2');
    expect(container.textContent).toContain('50% giá trị PO');

    const amountInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;
    expect(amountInput.value).toBe('150.000.000');

    expect(container.textContent).toContain('Chưa đủ chứng từ đợt 1');
    expect(container.textContent).toContain('Thiếu: HD, Biên bản giao hàng');

    const saveBtn = findButtonByText(container, 'Lưu DNTT');
    expect(saveBtn.disabled).toBe(true);
  });

  it('create mode: allows saving DNTT when docs gate is satisfied', async () => {
    const readyStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      stageNumber: 1,
      totalStages: 2,
      percent: 50,
      amount: 150_000_000,
      poTotalAmount: 300_000_000,
      missingDocTypes: [],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue(readyStage);
    vi.mocked(purchasePaymentsService.create).mockResolvedValue(makePayment({ code: 'DNTT-2026-015' }));

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    const invoiceInput = container.querySelector('input[aria-label="Số hóa đơn NCC"]') as HTMLInputElement;
    const noteInput = container.querySelector('textarea[aria-label="Nội dung ghi chú trên giấy"]') as HTMLTextAreaElement;

    await act(async () => {
      setInputValue(invoiceInput, 'HD-2611-099');
      setInputValue(noteInput, 'Thanh toán đợt 1 theo biên bản giao hàng');
    });

    const saveBtn = findButtonByText(container, 'Lưu DNTT');
    expect(saveBtn.disabled).toBe(false);

    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.create).toHaveBeenCalledWith({
      poCode: 'PO-2026-041',
      invoiceNo: 'HD-2611-099',
      amount: 150_000_000,
      vatPercent: 0,
      vatAmount: 0,
      dueDate: '2026-12-10',
      note: 'Thanh toán đợt 1 theo biên bản giao hàng',
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/payments/DNTT-2026-015', { replace: true });
  });

  it('create mode: calculates VAT from preset/percent, supports custom vatAmount override, and submits total', async () => {
    const readyStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      stageNumber: 1,
      totalStages: 2,
      percent: 50,
      stageAmount: 150_000_000,
      amount: 150_000_000,
      poTotalAmount: 300_000_000,
      missingDocTypes: [],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue(readyStage);
    vi.mocked(purchasePaymentsService.create).mockResolvedValue(
      makePayment({
        code: 'DNTT-2026-016',
        preVatAmount: 150_000_000,
        vatPercent: null,
        vatAmount: 12_345_678,
        amount: 162_345_678,
      }),
    );

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    const preVatInput = container.querySelector('input[aria-label="Tiền hàng đợt (trước VAT)"]') as HTMLInputElement;
    expect(preVatInput.value).toBe('150.000.000');

    // Click 8% VAT preset
    const vat8Btn = findButtonByText(container, '8%');
    await act(async () => {
      vat8Btn.click();
    });

    const vatPercentInput = container.querySelector('input[aria-label="Thuế suất VAT (%)"]') as HTMLInputElement;
    const vatAmountInput = container.querySelector('input[aria-label="Tiền VAT"]') as HTMLInputElement;
    const totalInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;

    expect(vatPercentInput.value).toBe('8');
    expect(vatAmountInput.value).toBe('12.000.000');
    expect(totalInput.value).toBe('162.000.000');

    // Override Tiền VAT directly to match red invoice
    await act(async () => {
      vatAmountInput.focus();
      setInputValue(vatAmountInput, '12345678');
      vatAmountInput.blur();
    });

    expect(totalInput.value).toBe('162.345.678');

    const previewArticle = container.querySelector('article.dntt05');
    expect(previewArticle?.textContent).toContain('Tiền trước VAT');
    expect(previewArticle?.textContent).toContain('Thuế VAT');
    expect(previewArticle?.textContent).toContain('12.345.678\u00a0VNĐ');
    expect(previewArticle?.textContent).toContain('162.345.678\u00a0VNĐ');

    const saveBtn = findButtonByText(container, 'Lưu DNTT');
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.create).toHaveBeenCalledWith({
      poCode: 'PO-2026-041',
      invoiceNo: null,
      amount: 162_345_678,
      vatPercent: null,
      vatAmount: 12_345_678,
      dueDate: '2026-12-10',
      note: null,
    });
  });

  it('detail mode: hydrates draft payment, renders DnttVoucherPreview, and submits draft', async () => {
    const draftPayment = makePayment({ status: 'draft' });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(draftPayment);
    vi.mocked(purchasePaymentsService.submit).mockResolvedValue({ ...draftPayment, status: 'submitted' });

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    expect(container.textContent).toContain('DNTT DNTT-2026-009');
    expect(container.textContent).toContain('Người tạo: Nguyễn Văn Hoàng');
    expect(container.textContent).toContain('Đợt 1');
    expect(container.textContent).toContain('DNTT gắn đợt thanh toán số 1 của PO-2026-041');

    const invoiceInput = container.querySelector('input[aria-label="Số hóa đơn NCC"]') as HTMLInputElement;
    const amountInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;
    expect(invoiceInput.value).toBe('HD-2611-088');
    expect(amountInput.value).toBe('150.000.000');

    // DnttVoucherPreview rendered
    const previewArticle = container.querySelector('article.dntt05');
    expect(previewArticle).toBeTruthy();
    expect(previewArticle?.textContent).toContain('GIẤY ĐỀ NGHỊ THANH TOÁN');
    expect(previewArticle?.textContent).toContain('Công ty Cổ phần Thép Hòa Phát');
    expect(previewArticle?.textContent).toContain('Thép hình I300x150x6.5x9');
    expect(previewArticle?.textContent).toContain('150.000.000\u00a0VNĐ');

    const submitBtn = findButtonByText(container, 'Gửi đề nghị');
    await act(async () => {
      submitBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.submit).toHaveBeenCalledWith('DNTT-2026-009');
  });

  it('detail mode: draft payment supports Hủy đề nghị and calls cancel endpoint', async () => {
    const draftPayment = makePayment({ status: 'draft' });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(draftPayment);
    vi.mocked(purchasePaymentsService.cancel).mockResolvedValue({ ...draftPayment, status: 'cancelled' });

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    const cancelBtn = findButtonByText(container, 'Hủy đề nghị');
    await act(async () => {
      cancelBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.cancel).toHaveBeenCalledWith('DNTT-2026-009');
  });

  it('detail mode: submitted payment supports Ghi nhận đã thanh toán and Hủy đề nghị', async () => {
    const submittedPayment = makePayment({ status: 'submitted' });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(submittedPayment);
    vi.mocked(purchasePaymentsService.pay).mockResolvedValue({ ...submittedPayment, status: 'paid' });
    vi.mocked(purchasePaymentsService.cancel).mockResolvedValue({ ...submittedPayment, status: 'cancelled' });

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    const payBtn = findButtonByText(container, 'Ghi nhận đã thanh toán');
    await act(async () => {
      payBtn.click();
    });
    await flushQueries();
    expect(purchasePaymentsService.pay).toHaveBeenCalledWith('DNTT-2026-009');

    const cancelBtn = findButtonByText(container, 'Hủy đề nghị');
    await act(async () => {
      cancelBtn.click();
    });
    await flushQueries();
    expect(purchasePaymentsService.cancel).toHaveBeenCalledWith('DNTT-2026-009');
  });

  it('create mode: rounds fractional VND amounts to integers in editor inputs, DnttVoucherPreview, and create payload', async () => {
    const fractionalStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      stageNumber: 1,
      totalStages: 3,
      percent: 33.33,
      preVatAmount: 100_000_000.17,
      stageAmount: 100_000_000.17,
      vatPercent: 8,
      vatAmount: 8_000_000.34,
      amount: 108_000_000.51,
      poTotalAmount: 300_000_000,
      missingDocTypes: [],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue(fractionalStage);
    vi.mocked(purchasePaymentsService.create).mockResolvedValue(
      makePayment({
        code: 'DNTT-2026-017',
        preVatAmount: 100_000_000,
        vatPercent: 8,
        vatAmount: 8_000_000,
        amount: 108_000_000,
      }),
    );

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    const preVatInput = container.querySelector('input[aria-label="Tiền hàng đợt (trước VAT)"]') as HTMLInputElement;
    const vatAmountInput = container.querySelector('input[aria-label="Tiền VAT"]') as HTMLInputElement;
    const totalInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;

    expect(preVatInput.value).toBe('100.000.000');
    expect(vatAmountInput.value).toBe('8.000.000');
    expect(totalInput.value).toBe('108.000.000');

    const previewArticle = container.querySelector('article.dntt05');
    expect(previewArticle?.textContent).toContain('100.000.000\u00a0VNĐ');
    expect(previewArticle?.textContent).toContain('8.000.000\u00a0VNĐ');
    expect(previewArticle?.textContent).toContain('108.000.000\u00a0VNĐ');
    expect(previewArticle?.textContent).not.toContain(',17');
    expect(previewArticle?.textContent).not.toContain(',34');
    expect(previewArticle?.textContent).not.toContain(',51');

    const saveBtn = findButtonByText(container, 'Lưu DNTT');
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.create).toHaveBeenCalledWith({
      poCode: 'PO-2026-041',
      invoiceNo: null,
      amount: 108_000_000,
      vatPercent: 8,
      vatAmount: 8_000_000,
      dueDate: '2026-12-10',
      note: null,
    });
  });

  it('create mode: supports full_po scope toggle, mixed per-item VAT overrides, and DnttVoucherPreview breakdown', async () => {
    const multiLineOrder: PurchaseOrderDetailApiDto = {
      ...sampleOrderDetail,
      totalAmount: 300_000_000,
      lines: [
        {
          ...sampleOrderDetail.lines[0],
          id: 1,
          name: 'Thép hình I300',
          lineAmount: 200_000_000,
        },
        {
          ...sampleOrderDetail.lines[0],
          id: 2,
          materialCode: 'VT-ONG-D28',
          sku: 'ONG-D28',
          name: 'Ống đồng D28',
          lineAmount: 100_000_000,
        },
      ],
    };
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue(multiLineOrder);
    const readyStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      stageNumber: 1,
      totalStages: 2,
      percent: 50,
      preVatAmount: 150_000_000,
      stageAmount: 150_000_000,
      vatPercent: 10,
      vatAmount: 15_000_000,
      amount: 165_000_000,
      poTotalAmount: 300_000_000,
      missingDocTypes: [],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue(readyStage);
    vi.mocked(purchasePaymentsService.create).mockResolvedValue(
      makePayment({ code: 'DNTT-2026-018', amount: 327_000_000 }),
    );

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    // Toggle to Toàn bộ PO
    const fullPoBtn = findButtonByText(container, 'Toàn bộ PO');
    await act(async () => {
      fullPoBtn.click();
    });

    const preVatInput = container.querySelector('input[aria-label="Tiền hàng đợt (trước VAT)"]') as HTMLInputElement;
    const vatAmountInput = container.querySelector('input[aria-label="Tiền VAT"]') as HTMLInputElement;
    const totalInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;

    expect(preVatInput.value).toBe('150.000.000');
    expect(vatAmountInput.value).toBe('30.000.000');
    expect(totalInput.value).toBe('180.000.000');
    expect(container.textContent).toContain('Tiền hàng đợt này (trước VAT)');
    expect(container.textContent).toContain('Tiền hàng tính VAT (Toàn bộ PO)');
    expect(container.textContent).toContain('300.000.000\u00a0VNĐ');

    // Expand per-item VAT table
    const expandBtn = findButtonByText(container, 'Phân bổ VAT riêng theo từng vật tư (2 dòng đang theo 10%)');
    await act(async () => {
      expandBtn.click();
    });

    // Click "Theo phiếu (10%)" on second line (Ống đồng D28) to override to 7%
    const inheritBtns = Array.from(container.querySelectorAll('button')).filter(b =>
      b.textContent?.includes('Theo phiếu (10%)'),
    );
    expect(inheritBtns).toHaveLength(2);

    await act(async () => {
      inheritBtns[1].click();
    });

    const line2VatInput = container.querySelector('input[aria-label="VAT % cho Ống đồng D28"]') as HTMLInputElement;
    expect(line2VatInput).toBeTruthy();

    await act(async () => {
      setInputValue(line2VatInput, '7');
    });

    // 200M * 10% + 100M * 7% = 27M VAT, Total = 150M (stage) + 27M = 177M
    expect(vatAmountInput.value).toBe('27.000.000');
    expect(totalInput.value).toBe('177.000.000');
    expect(container.textContent).toContain('Đang chỉnh riêng 1/2 dòng');
    expect(container.textContent).not.toContain('7% · Riêng');

    const previewArticle = container.querySelector('article.dntt05');
    expect(previewArticle?.textContent).toContain('Tổng giá trị PO (2 dòng)');
    expect(previewArticle?.textContent).toContain('Tiền trước VAT — Đợt 1/2 (50% PO)');
    expect(previewArticle?.textContent).toContain('150.000.000\u00a0VNĐ');
    expect(previewArticle?.textContent).toContain('VAT 10% (1 dòng · tính trên 100% PO)');
    expect(previewArticle?.textContent).toContain('VAT 7% (1 dòng · tính trên 100% PO)');
    // Verify dedicated VAT column shows per-line rate & amount
    const previewHeaders = Array.from(previewArticle?.querySelectorAll('thead th') ?? []).map(th => th.textContent?.trim());
    expect(previewHeaders).toEqual(['STT', 'Nội dung thanh toán', 'VAT', 'Số tiền']);
    const lineRows = Array.from(previewArticle?.querySelectorAll('tbody tr') ?? []);
    expect(lineRows[0]?.textContent).toContain('10%');
    expect(lineRows[0]?.textContent).toContain('20.000.000\u00a0VNĐ');
    expect(lineRows[1]?.textContent).toContain('7%');
    expect(lineRows[1]?.textContent).toContain('7.000.000\u00a0VNĐ');
    const footerLabelCells = Array.from(previewArticle?.querySelectorAll('tfoot td.dntt05__total-label') ?? []);
    expect(footerLabelCells.every(td => td.getAttribute('colspan') === '3')).toBe(true);

    // Change header VAT to 8% -> line 1 becomes 8% (16M), line 2 stays 7% (7M) => total VAT = 23M, Total = 150M + 23M = 173M
    const vat8Btn = findButtonByText(container, '8%');
    await act(async () => {
      vat8Btn.click();
    });
    expect(vatAmountInput.value).toBe('23.000.000');
    expect(totalInput.value).toBe('173.000.000');
    expect(previewArticle?.textContent).toContain('VAT 8% (1 dòng · tính trên 100% PO)');
    expect(previewArticle?.textContent).toContain('VAT 7% (1 dòng · tính trên 100% PO)');

    const saveBtn = findButtonByText(container, 'Lưu DNTT');
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.create).toHaveBeenCalledWith({
      poCode: 'PO-2026-041',
      invoiceNo: null,
      amount: 173_000_000,
      vatPercent: 8,
      vatAmount: 23_000_000,
      dueDate: '2026-12-10',
      note: null,
      vatScope: 'full_po',
      vatLines: [
        { poItemId: 1, vatRate: 8, vatAmount: 16_000_000 },
        { poItemId: 2, vatRate: 7, vatAmount: 7_000_000 },
      ],
    });
  });

  it('detail mode: hydrates mixed vatLines and renders breakdown in editor and DnttVoucherPreview', async () => {
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue({
      ...sampleOrderDetail,
      totalAmount: 300_000_000,
      lines: [
        {
          ...sampleOrderDetail.lines[0],
          id: 1,
          name: 'Thép hình I300',
          lineAmount: 200_000_000,
        },
        {
          ...sampleOrderDetail.lines[0],
          id: 2,
          materialCode: 'VT-ONG-D28',
          sku: 'ONG-D28',
          name: 'Ống đồng D28',
          lineAmount: 100_000_000,
        },
      ],
    });
    const mixedPayment = makePayment({
      status: 'draft',
      preVatAmount: 300_000_000,
      vatPercent: null,
      vatAmount: 27_000_000,
      amount: 327_000_000,
      vatScope: 'full_po',
      vatLines: [
        { poItemId: 1, materialName: 'Thép hình I300', preVatAmount: 200_000_000, vatRate: 10, vatAmount: 20_000_000 },
        { poItemId: 2, materialName: 'Ống đồng D28', preVatAmount: 100_000_000, vatRate: 7, vatAmount: 7_000_000 },
      ],
    });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(mixedPayment);

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    expect(container.textContent).toContain('Chi tiết theo thuế suất');
    expect(container.textContent).toContain('VAT 10% (1 dòng)');
    expect(container.textContent).toContain('VAT 7% (1 dòng)');

    const previewArticle = container.querySelector('article.dntt05');
    expect(previewArticle?.textContent).toContain('VAT 10% (1 dòng · tính trên 100% PO)');
    expect(previewArticle?.textContent).toContain('VAT 7% (1 dòng · tính trên 100% PO)');
    const previewHeaders = Array.from(previewArticle?.querySelectorAll('thead th') ?? []).map(th => th.textContent?.trim());
    expect(previewHeaders).toEqual(['STT', 'Nội dung thanh toán', 'VAT', 'Số tiền']);
    const lineRows = Array.from(previewArticle?.querySelectorAll('tbody tr') ?? []);
    expect(lineRows[0]?.textContent).toContain('10%');
    expect(lineRows[0]?.textContent).toContain('20.000.000\u00a0VNĐ');
    expect(lineRows[1]?.textContent).toContain('7%');
    expect(lineRows[1]?.textContent).toContain('7.000.000\u00a0VNĐ');
  });

  it('create mode: supports multi-stage VAT grouping (Gộp đợt) for 4-stage PO where Stage 1 had 0% VAT', async () => {
    const fourStageOrder: PurchaseOrderDetailApiDto = {
      ...sampleOrderDetail,
      totalAmount: 400_000_000,
      lines: [
        {
          ...sampleOrderDetail.lines[0],
          id: 1,
          name: 'Thép hình I300',
          lineAmount: 300_000_000,
        },
        {
          ...sampleOrderDetail.lines[0],
          id: 2,
          materialCode: 'VT-ONG-D28',
          sku: 'ONG-D28',
          name: 'Ống đồng D28',
          lineAmount: 100_000_000,
        },
      ],
      installments: [
        { id: 1, stageNumber: 1, percent: 20, status: 'paid', requiredDocTypes: [], documents: [] },
        { id: 2, stageNumber: 2, percent: 30, status: 'pending', requiredDocTypes: [], documents: [] },
        { id: 3, stageNumber: 3, percent: 30, status: 'pending', requiredDocTypes: [], documents: [] },
        { id: 4, stageNumber: 4, percent: 20, status: 'pending', requiredDocTypes: [], documents: [] },
      ],
    };
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue(fourStageOrder);
    vi.mocked(purchasePaymentsService.list).mockResolvedValue({
      items: [
        makePayment({
          code: 'DNTT-2026-001',
          stageNumber: 1,
          amount: 80_000_000,
          vatPercent: 0,
          vatAmount: 0,
          status: 'paid',
        }),
      ],
      totalCount: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1,
    });
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue({
      poCode: 'PO-2026-041',
      stageNumber: 2,
      totalStages: 4,
      percent: 30,
      preVatAmount: 120_000_000,
      stageAmount: 120_000_000,
      vatPercent: 10,
      vatAmount: 12_000_000,
      amount: 132_000_000,
      poTotalAmount: 400_000_000,
      missingDocTypes: [],
    });
    vi.mocked(purchasePaymentsService.create).mockResolvedValue(
      makePayment({
        code: 'DNTT-2026-020',
        stageNumber: 2,
        vatScope: 'custom',
        vatBasePercent: 50,
        amount: 218_500_000,
      }),
    );

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    // Click "Gộp đợt"
    const mergeBtn = findButtonByText(container, 'Gộp đợt');
    await act(async () => {
      mergeBtn.click();
    });

    // Click "Đợt 1 · 20% (0% VAT)" to merge Stage 1 (20%) + Stage 2 (30%) = 50%
    const stage1Chip = findButtonByText(container, 'Đợt 1 · 20% (0% VAT)');
    expect(stage1Chip.textContent).not.toContain('+ ');
    expect(stage1Chip.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      stage1Chip.click();
    });

    const stage1ChipAfter = findButtonByText(container, 'Đợt 1 · 20% (0% VAT)');
    const stage2ChipAfter = findButtonByText(container, 'Đợt 2 · 30% (Đợt này)');
    const stage3Chip = findButtonByText(container, 'Đợt 3 · 30% (Chưa đến)');
    const stage4Chip = findButtonByText(container, 'Đợt 4 · 20% (Chưa đến)');
    expect(stage1ChipAfter.textContent).toContain('✓ Đợt 1 · 20% (0% VAT)');
    expect(stage1ChipAfter.getAttribute('aria-pressed')).toBe('true');
    expect(stage1ChipAfter.className).toContain('bg-[var(--md-primary)]');
    expect(stage2ChipAfter.textContent).toContain('✓ Đợt 2 · 30% (Đợt này)');
    expect(stage2ChipAfter.getAttribute('aria-pressed')).toBe('true');
    expect(stage2ChipAfter.disabled).toBe(true);
    expect(stage3Chip.disabled).toBe(true);
    expect(stage4Chip.disabled).toBe(true);
    await act(async () => {
      stage2ChipAfter.click();
      stage3Chip.click();
      stage4Chip.click();
    });
    expect(container.textContent).toContain('Đang tính VAT cho: Đợt 1 (20%) + Đợt 2 (30%) = 50% PO');
    expect(container.textContent).toContain('Tính VAT trên (% giá trị PO)');
    expect(container.textContent).toContain('= 200.000.000\u00a0VNĐ');

    const basePctInput = container.querySelector('input[aria-label="Tính VAT trên (% giá trị PO)"]') as HTMLInputElement;
    const preVatInput = container.querySelector('input[aria-label="Tiền hàng đợt (trước VAT)"]') as HTMLInputElement;
    const vatAmountInput = container.querySelector('input[aria-label="Tiền VAT"]') as HTMLInputElement;
    const totalInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;

    expect(basePctInput.value).toBe('50');
    expect(preVatInput.value).toBe('120.000.000');
    expect(vatAmountInput.value).toBe('20.000.000');
    expect(totalInput.value).toBe('140.000.000');

    // Expand per-item VAT and override line 2 (50M base) to 7%
    const expandBtn = findButtonByText(container, 'Phân bổ VAT riêng theo từng vật tư');
    await act(async () => {
      expandBtn.click();
    });
    const inheritBtns = Array.from(container.querySelectorAll('button')).filter(b =>
      b.textContent?.includes('Theo phiếu (10%)'),
    );
    await act(async () => {
      inheritBtns[1].click();
    });
    const line2VatInput = container.querySelector('input[aria-label="VAT % cho Ống đồng D28"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(line2VatInput, '7');
    });

    // 150M * 10% (15M) + 50M * 7% (3.5M) = 18.5M VAT => Total = 120M (stage) + 18.5M = 138.5M
    expect(vatAmountInput.value).toBe('18.500.000');
    expect(totalInput.value).toBe('138.500.000');
    const previewArticle = container.querySelector('article.dntt05');
    expect(previewArticle?.textContent).toContain('Tổng giá trị PO (2 dòng)');
    expect(previewArticle?.textContent).toContain('Tiền trước VAT — Đợt 2/4 (30% PO)');
    expect(previewArticle?.textContent).toContain('120.000.000\u00a0VNĐ');
    expect(previewArticle?.textContent).toContain('138.500.000\u00a0VNĐ');
    expect(previewArticle?.textContent).toContain('tính trên 50% PO');

    const saveBtn = findButtonByText(container, 'Lưu DNTT');
    await act(async () => {
      saveBtn.click();
    });
    await flushQueries();

    expect(purchasePaymentsService.create).toHaveBeenCalledWith({
      poCode: 'PO-2026-041',
      invoiceNo: null,
      amount: 138_500_000,
      vatPercent: 10,
      vatAmount: 18_500_000,
      dueDate: '2026-12-10',
      note: null,
      vatScope: 'custom',
      vatBasePercent: 50,
      vatLines: [
        { poItemId: 1, vatRate: 10, vatAmount: 15_000_000 },
        { poItemId: 2, vatRate: 7, vatAmount: 3_500_000 },
      ],
    });
  });

  it('detail mode: displays Gộp X% PO badge when payment has custom vatScope', async () => {
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(
      makePayment({
        status: 'draft',
        vatScope: 'custom',
        vatBasePercent: 50,
        preVatAmount: 200_000_000,
        vatPercent: 10,
        vatAmount: 20_000_000,
        amount: 220_000_000,
      }),
    );

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    expect(container.textContent).toContain('Gộp 50% PO');
  });

  it('renders strictly A4 portrait paper preview without orientation switcher and prints cleanly via printVoucherSheet', async () => {
    const draftPayment = makePayment({ status: 'draft' });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(draftPayment);
    const printSpy = vi.spyOn(printSheetModule, 'printVoucherSheet').mockReturnValue(true);

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    const sheet = container.querySelector('.pur-dntt__preview-sheet') as HTMLElement;
    expect(sheet).toBeTruthy();
    expect(sheet.getAttribute('data-paper-format')).toBe('a4-portrait');
    expect(sheet.classList.contains('pur-dntt__preview-sheet--a4')).toBe(true);
    expect(container.textContent).toContain('Giấy đề nghị thanh toán · chuẩn khổ A4 dọc');
    expect(container.textContent).toContain('Khổ A4 (210 × 297 mm)');

    expect(container.querySelector('[role="radiogroup"][aria-label="Khổ giấy xem trước"]')).toBeNull();
    expect(container.textContent).not.toContain('A4 ngang');
    expect(container.textContent).not.toContain('Tự do');

    const printBtn = findButtonByText(container, 'In');
    await act(async () => {
      printBtn.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(printSpy).toHaveBeenCalledWith(sheet, {
      documentTitle: 'DNTT-2026-009',
      pageSize: 'A4 portrait',
      pageMargin: '12mm',
    });
  });

  it('CSS invariants: Mẫu 05-TT does not truncate ref/sign/po-tile text and @media print keeps 4 signature columns on A4', () => {
    const cssPath = resolve(process.cwd(), 'src/styles/modules/purchasing/payments-and-print.css');
    const css = readFileSync(cssPath, 'utf8');

    const extractRule = (selectorPattern: RegExp): string => {
      const m = css.match(selectorPattern);
      expect(m, `Missing CSS rule for ${selectorPattern}`).toBeTruthy();
      return m![0];
    };

    for (const pattern of [
      /\.pur-dntt__po-tile strong\s*\{[^}]*\}/,
      /\.dntt05__who strong\s*\{[^}]*\}/,
      /\.dntt05__ref strong\s*\{[^}]*\}/,
      /\.dntt05__sign-name\s*\{[^}]*\}/,
    ]) {
      const block = extractRule(pattern);
      expect(block).not.toContain('text-overflow: ellipsis');
      expect(block).not.toContain('white-space: nowrap');
      expect(block).toContain('white-space: normal');
      expect(block).toContain('overflow-wrap: anywhere');
    }

    const printStart = css.indexOf('@media print {');
    expect(printStart).toBeGreaterThan(-1);
    const printSection = css.slice(printStart);

    const deskRule = extractRule(/\.pur-dntt__desk\s*\{[^}]*padding:[^}]*\}/);
    expect(deskRule).toContain('overflow-x: auto');
    expect(deskRule).toContain('overflow-y: visible');
    expect(css).not.toContain('overscroll-behavior: contain');

    expect(printSection).toMatch(/\.dntt05__signs\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
    expect(printSection).toMatch(/\.dntt05__signs\s*\{[^}]*break-inside:\s*avoid/);
    expect(printSection).toMatch(/\.dntt05__refs\s*\{[^}]*break-inside:\s*avoid/);
    expect(printSection).toMatch(/\.dntt05__ref\s*\{[^}]*grid-template-columns:\s*6rem minmax\(0,\s*1fr\)/);
  });

  it('Wave 2 A.5: auto-seeds uniform PO VAT and mixed line-level PO VAT on DNTT create while keeping legacy 0% PO compatible', async () => {
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValueOnce({
      ...sampleOrderDetail,
      totalAmount: 100_000_000,
      vatAmount: 10_000_000,
      totalAfterVat: 110_000_000,
      lines: [
        {
          ...sampleOrderDetail.lines[0]!,
          id: 1,
          lineAmount: 100_000_000,
          vatPercent: 10,
          vatAmount: 10_000_000,
          totalAfterVat: 110_000_000,
        },
      ],
    });
    const uniformStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      poTotalAmount: 100_000_000,
      stageNumber: 1,
      totalStages: 2,
      percent: 50,
      amount: 50_000_000,
      preVatAmount: 50_000_000,
      vatPercent: 10,
      vatAmount: 5_000_000,
      defaultVatLines: [
        {
          poItemId: 1,
          materialName: 'Thép hình I300x150x6.5x9',
          vatRate: 10,
          preVatAmount: 50_000_000,
          vatAmount: 5_000_000,
        },
      ],
      missingDocTypes: [],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValueOnce(uniformStage);

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    expect((container.querySelector('input[aria-label="Tiền VAT"]') as HTMLInputElement).value).toBe('5.000.000');
    expect((container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement).value).toBe('55.000.000');
  });

  it('Wave 2 A.5: auto-seeds mixed line-level PO VAT and expands per-line VAT panel on DNTT create', async () => {
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue({
      ...sampleOrderDetail,
      totalAmount: 200_000_000,
      vatAmount: 15_000_000,
      totalAfterVat: 215_000_000,
      lines: [
        {
          id: 1,
          materialCode: 'VT-1',
          sku: 'VT-1',
          name: 'Thép I300',
          unit: 'Cây',
          ordered: 10,
          received: 10,
          poPrice: 10_000_000,
          estPrice: 10_000_000,
          lineAmount: 100_000_000,
          vatPercent: 10,
          vatAmount: 10_000_000,
          totalAfterVat: 110_000_000,
          warrantyMonths: 12,
          warrantyAnchorType: 'delivery',
        },
        {
          id: 2,
          materialCode: 'VT-2',
          sku: 'VT-2',
          name: 'Ống đồng D28',
          unit: 'Mét',
          ordered: 100,
          received: 100,
          poPrice: 1_000_000,
          estPrice: 1_000_000,
          lineAmount: 100_000_000,
          vatPercent: 5,
          vatAmount: 5_000_000,
          totalAfterVat: 105_000_000,
          warrantyMonths: 12,
          warrantyAnchorType: 'delivery',
        },
      ],
    });
    const mixedStage: PurchasePaymentNextStageApiDto = {
      poCode: 'PO-2026-041',
      poTotalAmount: 200_000_000,
      stageNumber: 1,
      totalStages: 2,
      percent: 50,
      amount: 100_000_000,
      preVatAmount: 100_000_000,
      vatPercent: null,
      vatAmount: 7_500_000,
      defaultVatLines: [
        {
          poItemId: 1,
          materialName: 'Thép I300',
          vatRate: 10,
          preVatAmount: 50_000_000,
          vatAmount: 5_000_000,
        },
        {
          poItemId: 2,
          materialName: 'Ống đồng D28',
          vatRate: 5,
          preVatAmount: 50_000_000,
          vatAmount: 2_500_000,
        },
      ],
      missingDocTypes: [],
    };
    vi.mocked(purchasePaymentPlansService.getNextStage).mockResolvedValue(mixedStage);

    await renderPaymentPage('/purchasing/payments/new?po=PO-2026-041');

    const vatAmountInput = container.querySelector('input[aria-label="Tiền VAT"]') as HTMLInputElement;
    const totalInput = container.querySelector('input[aria-label="Số tiền đề nghị"]') as HTMLInputElement;
    expect(vatAmountInput.value).toBe('7.500.000');
    expect(totalInput.value).toBe('107.500.000');
    // Mixed rates automatically expand per-line overrides
    expect(container.querySelector('input[aria-label="VAT % cho Thép I300"]')).not.toBeNull();
    expect(container.querySelector('input[aria-label="VAT % cho Ống đồng D28"]')).not.toBeNull();
  });

  it('paymentDetailSubtitle includes Người tạo for draft and paid payments', () => {
    expect(
      paymentDetailSubtitle({
        status: 'draft',
        createdAt: '2026-11-15T08:30:00Z',
        createdByName: 'Nguyễn Văn Hoàng',
      }),
    ).toContain('Người tạo: Nguyễn Văn Hoàng');

    const paidSubtitle = paymentDetailSubtitle({
      status: 'paid',
      createdAt: '2026-11-15T08:30:00Z',
      createdByName: 'Nguyễn Văn Hoàng',
      paidAt: '2026-11-16T10:00:00Z',
      paidByName: 'Trần Thị Kế Toán',
    });
    expect(paidSubtitle).toContain('Đã thanh toán');
    expect(paidSubtitle).toContain('Trần Thị Kế Toán');
    expect(paidSubtitle).toContain('Người tạo: Nguyễn Văn Hoàng');
  });

  it('detail mode: hides Gửi đề nghị, Ghi nhận đã thanh toán, and Hủy đề nghị when user only has purchasing.payments.create', async () => {
    mockHas.mockImplementation(
      perm => perm === 'purchasing.payments.view' || perm === 'purchasing.payments.create',
    );
    const draftPayment = makePayment({ status: 'draft' });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(draftPayment);

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    const btnLabels = Array.from(container.querySelectorAll('button')).map(b => b.textContent?.trim() ?? '');
    expect(btnLabels.some(l => l.includes('Gửi đề nghị'))).toBe(false);
    expect(btnLabels.some(l => l.includes('Hủy đề nghị'))).toBe(false);

    const submittedPayment = makePayment({ status: 'submitted' });
    vi.mocked(purchasePaymentsService.getByCode).mockResolvedValue(submittedPayment);

    await renderPaymentPage('/purchasing/payments/DNTT-2026-009');

    const submittedLabels = Array.from(container.querySelectorAll('button')).map(b => b.textContent?.trim() ?? '');
    expect(submittedLabels.some(l => l.includes('Ghi nhận đã thanh toán'))).toBe(false);
    expect(submittedLabels.some(l => l.includes('Hủy đề nghị'))).toBe(false);
  });
});
