import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchasePaymentsService } from '../../services/purchasePaymentsService';
import type { PurchasePaymentApiDto } from '../../types/api/purchasingApi';
import PurchasePaymentsPage from './PurchasePaymentsPage';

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
    submit: vi.fn(),
    pay: vi.fn(),
    cancel: vi.fn(),
  },
}));

const mockHas = vi.fn((_perm: string) => true);
vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) => mockHas(perm),
    hasAny: (perms: string[]) => perms.some(p => mockHas(p)),
    hasAll: (perms: string[]) => perms.every(p => mockHas(p)),
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const samplePayments: PurchasePaymentApiDto[] = [
  {
    code: 'DNTT-2026-011',
    poCode: 'PO-2026-041',
    stageNumber: 1,
    supplierId: 12,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    invoiceNo: 'HD-2612-001',
    amount: 150_000_000,
    dueDate: '2026-12-20',
    status: 'draft',
    createdAt: '2026-12-10T08:00:00Z',
    createdByName: 'Nguyễn Văn Hoàng',
  },
  {
    code: 'DNTT-2026-012',
    poCode: 'PO-2026-042',
    stageNumber: 1,
    supplierId: 13,
    supplierName: 'Công ty TNHH Xi măng Hà Tiên',
    invoiceNo: 'HD-2612-002',
    amount: 85_000_000,
    dueDate: '2026-12-22',
    status: 'paid',
    createdAt: '2026-12-11T08:00:00Z',
    createdByName: 'Nguyễn Văn Hoàng',
    paidByName: 'Trần Thị Thu Hà',
    paidAt: '2026-12-11T10:30:00Z',
  },
];

describe('PurchasePaymentsPage row actions', () => {
  let container: HTMLDivElement;
  let root: Root;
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

    vi.mocked(purchasePaymentsService.list).mockResolvedValue({
      items: samplePayments,
      totalCount: samplePayments.length,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });
    vi.mocked(purchasePaymentsService.cancel).mockResolvedValue({
      ...samplePayments[0],
      status: 'cancelled',
    });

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

  async function flush() {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('shows Hủy đề nghị in row actions for draft DNTT and calls cancel endpoint, while hiding it for paid DNTT', async () => {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(PurchasePaymentsPage)),
        ),
      );
    });
    await flush();

    expect(container.querySelector('thead')?.textContent).not.toContain('Ngày tạo');
    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('.pur-erp__td-code .nv-code-cell__creator')?.textContent).toBe('Nguyễn Văn Hoàng');
    expect(rows[0].querySelector('.pur-erp__td-code .nv-code-cell__time')?.textContent).toBeTruthy();
    expect(rows[1].querySelector('.nv-approval-actor__avatar')?.textContent).toBe('TH');
    expect(rows[1].textContent).toContain('Trần Thị Thu Hà');

    // Paid row (index 1) should not have Hủy đề nghị in dropdown
    const paidMenuBtn = rows[1].querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(paidMenuBtn).toBeTruthy();
    await act(async () => {
      paidMenuBtn.click();
    });
    const paidMenuItems = Array.from(document.body.querySelectorAll('[role="menuitem"]')).map(el =>
      el.textContent?.trim(),
    );
    expect(paidMenuItems).not.toContain('Hủy đề nghị');

    // Close menu by clicking paidMenuBtn again
    await act(async () => {
      paidMenuBtn.click();
    });

    // Draft row (index 0) should show Hủy đề nghị and call purchasePaymentsService.cancel
    const draftMenuBtn = rows[0].querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(draftMenuBtn).toBeTruthy();
    await act(async () => {
      draftMenuBtn.click();
    });

    const cancelItem = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find(el =>
      el.textContent?.includes('Hủy đề nghị'),
    ) as HTMLButtonElement | undefined;
    expect(cancelItem).toBeTruthy();

    await act(async () => {
      cancelItem!.click();
    });
    await flush();

    expect(purchasePaymentsService.cancel).toHaveBeenCalledWith('DNTT-2026-011');
  });

  it('does NOT grant submit, pay, or cancel row actions when user only has purchasing.payments.create', async () => {
    mockHas.mockImplementation(
      perm => perm === 'purchasing.payments.view' || perm === 'purchasing.payments.create',
    );
    vi.mocked(purchasePaymentsService.list).mockResolvedValue({
      items: [
        samplePayments[0],
        { ...samplePayments[1], status: 'submitted' },
      ],
      totalCount: 2,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(PurchasePaymentsPage)),
        ),
      );
    });
    await flush();

    expect(container.textContent).toContain('Tạo DNTT');

    const rows = Array.from(container.querySelectorAll('tbody tr'));
    const draftMenuBtn = rows[0].querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => {
      draftMenuBtn.click();
    });
    const draftLabels = Array.from(document.body.querySelectorAll('[role="menuitem"]')).map(el =>
      el.textContent?.trim(),
    );
    expect(draftLabels).toContain('Xem chi tiết');
    expect(draftLabels).not.toContain('Gửi đề nghị');
    expect(draftLabels).not.toContain('Hủy đề nghị');

    await act(async () => {
      draftMenuBtn.click();
    });

    const submittedMenuBtn = rows[1].querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => {
      submittedMenuBtn.click();
    });
    const submittedLabels = Array.from(document.body.querySelectorAll('[role="menuitem"]')).map(el =>
      el.textContent?.trim(),
    );
    expect(submittedLabels).toContain('Xem chi tiết');
    expect(submittedLabels).not.toContain('Ghi nhận đã thanh toán');
    expect(submittedLabels).not.toContain('Hủy đề nghị');
  });
});
