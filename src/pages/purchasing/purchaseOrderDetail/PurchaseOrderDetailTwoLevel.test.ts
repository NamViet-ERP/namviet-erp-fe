import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import type { PurchaseOrderDetailApiDto } from '../../../types/api/purchasingApi';
import { PurchaseOrderDetailView } from './PurchaseOrderDetailView';

vi.mock('../../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'usr-1', username: 'kieuanh', fullName: 'Nguyễn Thị Kiều Anh', role: 'procurement_lead' },
    permissions: [
      'purchasing.orders.view',
      'purchasing.orders.update',
      'purchasing.orders.submit',
      'purchasing.orders.approve_l1',
      'purchasing.orders.approve_l2',
      'purchasing.orders.reject',
      'purchasing.orders.place',
    ],
    refresh: vi.fn(),
  }),
}));

vi.mock('../../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
    hasAny: () => true,
    hasAll: () => true,
  }),
}));

vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    getByCode: vi.fn(),
    submit: vi.fn(),
    approveL1: vi.fn(),
    approveL2: vi.fn(),
    reject: vi.fn(),
    unapprove: vi.fn(),
    place: vi.fn(),
    cancel: vi.fn(),
    update: vi.fn(),
    listRevisions: vi.fn().mockResolvedValue([]),
    createRevision: vi.fn(),
  },
}));

vi.mock('../../../components/purchasing/PoAttachmentsPanel', () => ({ default: () => null }));
vi.mock('../../../components/purchasing/PoCommentsPanel', () => ({ default: () => null }));
vi.mock('../../../components/purchasing/PoVoucherPreview', () => ({ default: () => null }));
vi.mock('./PoDeliveryEvaluationsSection', () => ({ PoDeliveryEvaluationsSection: () => null }));
vi.mock('./PoInstallmentsSection', () => ({ PoInstallmentsSection: () => null }));
vi.mock('./PoRelatedImportsSection', () => ({ PoRelatedImportsSection: () => null }));
vi.mock('./PoServiceAcceptanceSection', () => ({ PoServiceAcceptanceSection: () => null }));
vi.mock('../../../components/ui/Toast', () => ({ showToast: vi.fn() }));

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function makeOrder(overrides: Partial<PurchaseOrderDetailApiDto> = {}): PurchaseOrderDetailApiDto {
  return {
    code: 'PO-2026-100',
    planCode: 'KHMH-2026-020',
    projectCode: 'DA-RM2',
    projectName: 'Cầu Rạch Miễu 2',
    supplierId: 10,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    orderDate: '2026-12-01',
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:30:00Z',
    createdByName: 'Lê Minh Tuấn',
    totalAmount: 95_000_000,
    planTotalAmount: 100_000_000,
    priceVarianceAmount: -5_000_000,
    priceVariancePercent: -5,
    approvalStatus: 'pending_l1',
    orderPlacementStatus: 'not_placed',
    deliveryStatus: 'none',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    supplierPaymentTermsDays: 30,
    note: 'Deal giảm 5% so với KHMH',
    targetScope: 'project',
    installments: [],
    lines: [
      {
        id: 1,
        planLineId: 501,
        materialCode: 'VT-THEP-I300',
        sku: 'VT-THEP-I300',
        name: 'Thép hình I300',
        spec: 'SS400',
        unit: 'Cây',
        ordered: 10,
        received: 0,
        poPrice: 9_500_000,
        estPrice: 10_000_000,
        planUnitPrice: 10_000_000,
        planLineAmount: 100_000_000,
        budgetUnitPrice: 10_500_000,
        lineAmount: 95_000_000,
        priceVarianceAmount: -5_000_000,
        warrantyMonths: 12,
        warrantyAnchorType: 'delivery',
        lineType: 'material',
        acceptedServiceQty: 0,
      },
    ],
    ...overrides,
  };
}

describe('PurchaseOrderDetailView 2-level approval & price comparison', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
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

  async function renderDetail(order: PurchaseOrderDetailApiDto) {
    vi.mocked(purchaseOrdersService.getByCode).mockResolvedValue(order);
    vi.mocked(purchaseOrdersService.listRevisions).mockResolvedValue([]);
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(PurchaseOrderDetailView, { code: order.code })),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('renders 3-card KPI price comparison strip, line planUnitPrice/variance, and Duyệt cấp 1 action on pending_l1', async () => {
    const order = makeOrder();
    vi.mocked(purchaseOrdersService.approveL1).mockResolvedValue({
      ...order,
      approvalStatus: 'pending_l2',
      l1ApprovedByName: 'Nguyễn Thị Kiều Anh',
    });

    await renderDetail(order);

    expect(container.textContent).toContain('Giá trị theo kế hoạch');
    expect(container.textContent).toContain('100.000.000');
    expect(container.textContent).toContain('Giá trị thực tế PO');
    expect(container.textContent).toContain('95.000.000');
    expect(container.textContent).toContain('Tiết kiệm 5.000.000');
    expect(container.textContent).toContain('-5% so với kế hoạch');
    expect(container.textContent).toContain('Chênh lệch so với kế hoạch');
    expect(container.textContent).toContain('Đơn giá kế hoạch');
    expect(container.textContent).toContain('Chênh lệch');

    const approveL1Btn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Duyệt cấp 1'),
    ) as HTMLButtonElement;
    expect(approveL1Btn).toBeTruthy();

    await act(async () => {
      approveL1Btn.click();
    });
    expect(purchaseOrdersService.approveL1).toHaveBeenCalledWith('PO-2026-100');
  });

  it('renders Reject Reason Alert Banner and allows Edit + Resubmit when rejected', async () => {
    const rejectedOrder = makeOrder({
      approvalStatus: 'rejected',
      rejectedByName: 'Ngộ Tranh',
      rejectedAt: '2026-12-01T11:00:00Z',
      rejectReason: 'Đơn giá chưa tối ưu, cần thương lượng lại',
      totalAmount: 108_000_000,
      priceVarianceAmount: 8_000_000,
      priceVariancePercent: 8,
    });
    vi.mocked(purchaseOrdersService.submit).mockResolvedValue({
      ...rejectedOrder,
      approvalStatus: 'pending_l1',
    });

    await renderDetail(rejectedOrder);

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Ngộ Tranh');
    expect(alert?.textContent).toContain('Đơn giá chưa tối ưu, cần thương lượng lại');
    expect(container.textContent).toContain('Vượt kế hoạch +8.000.000');

    const editBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.trim() === 'Chỉnh sửa',
    ) as HTMLButtonElement;
    const submitBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Gửi duyệt'),
    ) as HTMLButtonElement;
    expect(editBtn).toBeTruthy();
    expect(submitBtn).toBeTruthy();

    await act(async () => {
      submitBtn.click();
    });
    expect(purchaseOrdersService.submit).toHaveBeenCalledWith('PO-2026-100');
  });

  it('renders Thành tiền kế hoạch and Thành tiền PO in PoDetailLinesTable and updates line + KPI cards live while editing', async () => {
    const draftOrder = makeOrder({
      approvalStatus: 'draft',
      totalAmount: 95_000_000,
      planTotalAmount: 100_000_000,
      priceVarianceAmount: -5_000_000,
      priceVariancePercent: -5,
    });

    await renderDetail(draftOrder);

    const headers = [...container.querySelectorAll('.pur-detail__lines-table--po thead th')].map(
      th => th.textContent?.trim(),
    );
    expect(headers).toContain('Đơn giá kế hoạch');
    expect(headers).toContain('Thành tiền kế hoạch');
    expect(headers).toContain('Đơn giá PO');
    expect(headers).toContain('Thành tiền PO');
    expect(headers.indexOf('Thành tiền kế hoạch')).toBe(headers.indexOf('Đơn giá kế hoạch') + 1);
    expect(headers.indexOf('Thành tiền PO')).toBe(headers.indexOf('Đơn giá PO') + 1);

    // Enter edit mode
    const editBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.trim() === 'Chỉnh sửa',
    ) as HTMLButtonElement;
    expect(editBtn).toBeTruthy();

    await act(async () => {
      editBtn.click();
    });

    // Change SL from 10 to 7 -> planLineAmount = 70.000.000, PO amount = 66.500.000
    const qtyInput = container.querySelector<HTMLInputElement>('input[aria-label="Số lượng Thép hình I300"]');
    expect(qtyInput).not.toBeNull();
    await act(async () => {
      setInputValue(qtyInput!, '7');
    });

    const kpiStrip = container.querySelector('[aria-label="So sánh giá trị kế hoạch và thực tế PO"]');
    expect(kpiStrip?.textContent).toContain('70.000.000');
    expect(kpiStrip?.textContent).toContain('66.500.000');
    expect(kpiStrip?.textContent).toContain('Tiết kiệm 3.500.000');

    const linesTable = container.querySelector('.pur-detail__lines-table--po');
    expect(linesTable?.textContent).toContain('70.000.000');
    expect(linesTable?.textContent).toContain('66.500.000');

    // Change Đơn giá PO from 9.500.000 to 11.000.000 -> PO amount = 77.000.000, variance = +7.000.000
    const priceInput = container.querySelector<HTMLInputElement>('input[aria-label="Đơn giá Thép hình I300"]');
    expect(priceInput).not.toBeNull();
    await act(async () => {
      priceInput!.focus();
      setInputValue(priceInput!, '11000000');
    });

    expect(kpiStrip?.textContent).toContain('70.000.000');
    expect(kpiStrip?.textContent).toContain('77.000.000');
    expect(kpiStrip?.textContent).toContain('Vượt kế hoạch +7.000.000');
    expect(linesTable?.textContent).toContain('77.000.000');
  });

  it('displays Khối lượng (kg) and computes Dual-Mode SL × Khối lượng × Đơn giá live when editing steel/iron lines', async () => {
    const steelOrder = makeOrder({
      approvalStatus: 'draft',
      totalAmount: 64_045_842,
      planTotalAmount: 64_045_842,
      priceVarianceAmount: 0,
      priceVariancePercent: 0,
      lines: [
        {
          id: 1,
          planLineId: 501,
          materialCode: 'VT-THEP-TAM',
          sku: 'VT-THEP-TAM',
          name: 'Thép tấm SS400 10mm',
          spec: '10x1500x6000',
          unit: 'Tấm',
          ordered: 1,
          received: 0,
          poPrice: 26_313,
          estPrice: 26_313,
          planUnitPrice: 26_313,
          planLineAmount: 64_045_842,
          lineAmount: 64_045_842,
          priceVarianceAmount: 0,
          warrantyMonths: 0,
          warrantyAnchorType: 'delivery',
          lineType: 'material',
          acceptedServiceQty: 0,
          kgPerUnit: 2434,
          planKgPerUnit: 2434,
        },
      ],
    });

    await renderDetail(steelOrder);

    const headers = [...container.querySelectorAll('.pur-detail__lines-table--po thead th')].map(
      th => th.textContent?.trim(),
    );
    expect(headers.indexOf('Khối lượng (kg)')).toBe(headers.indexOf('Số lượng') + 1);

    const linesTable = container.querySelector('.pur-detail__lines-table--po');
    expect(linesTable?.textContent).toContain('2.434');
    expect(linesTable?.textContent).toContain('64.045.842');

    const editBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.trim() === 'Chỉnh sửa',
    ) as HTMLButtonElement;
    await act(async () => {
      editBtn.click();
    });

    const qtyInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Số lượng Thép tấm SS400 10mm"]',
    );
    expect(qtyInput).not.toBeNull();
    await act(async () => {
      setInputValue(qtyInput!, '2');
    });

    const kpiStrip = container.querySelector('[aria-label="So sánh giá trị kế hoạch và thực tế PO"]');
    expect(kpiStrip?.textContent).toContain('128.091.684');
    expect(linesTable?.textContent).toContain('128.091.684');
  });
});
