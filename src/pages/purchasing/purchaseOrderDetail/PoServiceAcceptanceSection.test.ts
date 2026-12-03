import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import { showToast } from '../../../components/ui/Toast';
import type { PurchaseOrderDetailApiDto } from '../../../types/api/purchasingApi';
import { PoServiceAcceptanceSection } from './PoServiceAcceptanceSection';

vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    acceptServices: vi.fn(),
  },
}));

vi.mock('../../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

function makeOrder(overrides: Partial<PurchaseOrderDetailApiDto> = {}): PurchaseOrderDetailApiDto {
  return {
    code: 'PO-DV-2026-001',
    planCode: 'KHMH-2026-010',
    projectCode: 'DA-VSIP3',
    projectName: 'Nhà máy VSIP III',
    supplierId: 5,
    supplierName: 'Công ty TNHH Vận tải Hoàng Long',
    orderDate: '2026-11-20',
    createdAt: '2026-11-20T08:00:00Z',
    updatedAt: '2026-11-20T08:00:00Z',
    totalAmount: 55_000_000,
    approvalStatus: 'approved',
    orderPlacementStatus: 'placed',
    deliveryStatus: 'none',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    note: null,
    supplierPaymentTermsDays: 15,
    paymentDueDate: '2026-12-05',
    approvedByName: 'Giám đốc',
    approvedAt: '2026-11-20T09:00:00Z',
    placedByName: 'Cung ứng',
    placedAt: '2026-11-20T10:00:00Z',
    createdByName: 'Cung ứng',
    installments: [],
    lines: [
      {
        id: 701,
        planLineId: 1001,
        materialCode: null,
        sku: 'DV-VC-01',
        name: 'Thuê cẩu 50 tấn lắp dựng lò hơi',
        spec: 'Ca 8h',
        unit: 'Ca',
        ordered: 5,
        received: 0,
        poPrice: 8_000_000,
        estPrice: 8_500_000,
        lineAmount: 40_000_000,
        expectedDeliveryDate: '2026-11-25',
        note: null,
        warrantyMonths: 0,
        warrantyAnchorType: 'delivery',
        lineType: 'service',
        acceptedServiceQty: 2,
        serviceAcceptanceNote: 'Nghiệm thu đợt 1',
        serviceAcceptedAt: '2026-11-26T15:00:00Z',
        serviceAcceptedByName: 'Nguyễn Minh Tuấn',
      },
      {
        id: 702,
        planLineId: 1002,
        materialCode: null,
        sku: 'CP-KD-01',
        name: 'Chi phí kiểm định an toàn áp lực',
        spec: null,
        unit: 'Lần',
        ordered: 1,
        received: 0,
        poPrice: 15_000_000,
        estPrice: 15_000_000,
        lineAmount: 15_000_000,
        expectedDeliveryDate: '2026-11-28',
        note: null,
        warrantyMonths: 0,
        warrantyAnchorType: 'delivery',
        lineType: 'expense',
        acceptedServiceQty: 0,
        serviceAcceptanceNote: null,
        serviceAcceptedAt: null,
        serviceAcceptedByName: null,
      },
    ],
    ...overrides,
  };
}

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('PoServiceAcceptanceSection characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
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

  async function renderSection(order: PurchaseOrderDetailApiDto, canUpdate = true) {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PoServiceAcceptanceSection, {
            poCode: order.code,
            order,
            canUpdate,
          }),
        ),
      );
    });
  }

  it('does not render when PO is not approved & placed or has only material lines', async () => {
    await renderSection(makeOrder({ approvalStatus: 'draft' }));
    expect(container.textContent).toBe('');

    await renderSection(makeOrder({ orderPlacementStatus: 'not_placed' }));
    expect(container.textContent).toBe('');

    await renderSection(
      makeOrder({
        lines: [
          {
            ...makeOrder().lines[0],
            lineType: 'material',
          },
        ],
      }),
    );
    expect(container.textContent).toBe('');
  });

  it('validates cumulative qty range and submits acceptServices request', async () => {
    const order = makeOrder();
    vi.mocked(purchaseOrdersService.acceptServices).mockResolvedValue(order);

    await renderSection(order, true);

    expect(container.textContent).toContain('Nghiệm thu Dịch vụ / Chi phí');
    expect(container.textContent).toContain('Thuê cẩu 50 tấn lắp dựng lò hơi');
    expect(container.textContent).toContain('Chi phí kiểm định an toàn áp lực');
    expect(container.textContent).toContain('Nguyễn Minh Tuấn');

    const craneInput = container.querySelector('input[aria-label="SL nghiệm thu Thuê cẩu 50 tấn lắp dựng lò hơi"]') as HTMLInputElement;
    const inspectInput = container.querySelector('input[aria-label="SL nghiệm thu Chi phí kiểm định an toàn áp lực"]') as HTMLInputElement;
    const noteInput = container.querySelector('input[aria-label="Ghi chú nghiệm thu"]') as HTMLInputElement;

    // Invalid > ordered (5)
    await act(async () => {
      setInputValue(craneInput, '8');
    });
    const submitBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận nghiệm thu'),
    ) as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });
    expect(purchaseOrdersService.acceptServices).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('warning', expect.stringContaining('0 đến 5'));

    // Valid values
    await act(async () => {
      setInputValue(craneInput, '5');
      setInputValue(inspectInput, '1');
      setInputValue(noteInput, 'Nghiệm thu hoàn tất toàn bộ hạng mục');
    });
    await act(async () => {
      submitBtn.click();
    });

    expect(purchaseOrdersService.acceptServices).toHaveBeenCalledWith('PO-DV-2026-001', {
      items: [
        { poItemId: 701, acceptedQty: 5 },
        { poItemId: 702, acceptedQty: 1 },
      ],
      note: 'Nghiệm thu hoàn tất toàn bộ hạng mục',
    });
    expect(showToast).toHaveBeenCalledWith(
      'success',
      'Đã cập nhật nghiệm thu dịch vụ/chi phí cho PO-DV-2026-001.',
    );
  });
});
