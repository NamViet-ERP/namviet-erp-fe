import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchasePaymentPlanRowApiDto } from '../../../types/api/purchasingApi';
import PurchasePaymentPlansTable from './PurchasePaymentPlansTable';

describe('PurchasePaymentPlansTable', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it('renders Nhà cung cấp column right after Mã PO with supplierName and fallback', async () => {
    const items: PurchasePaymentPlanRowApiDto[] = [
      {
        poCode: 'PO-2026-041',
        supplierName: 'Công ty Cổ phần Thép Hòa Phát',
        projectCode: 'DA-01',
        projectName: 'Nhà máy Nhơn Trạch 3',
        poTotalAmount: 300_000_000,
        poApprovalStatus: 'approved',
        poPaymentStatus: 'partial',
        completedStages: 1,
        totalStages: 2,
        stages: [
          { stageNumber: 1, percent: 50, amount: 150_000_000, paymentStatus: 'paid', paymentCode: 'DNTT-01' },
          { stageNumber: 2, percent: 50, amount: 150_000_000, paymentStatus: 'pending', paymentCode: null },
        ],
      },
      {
        poCode: 'PO-2026-042',
        supplierName: null,
        projectCode: 'DA-02',
        projectName: 'Nhà máy Nhơn Trạch 4',
        poTotalAmount: 100_000_000,
        poApprovalStatus: 'approved',
        poPaymentStatus: 'unpaid',
        completedStages: 0,
        totalStages: 1,
        stages: [
          { stageNumber: 1, percent: 100, amount: 100_000_000, paymentStatus: 'pending', paymentCode: null },
        ],
      },
    ];

    await act(async () => {
      root.render(
        createElement(PurchasePaymentPlansTable, {
          items,
          stageHeaders: [1, 2],
          isLoading: false,
          errorMessage: null,
          emptyMessage: 'Không có dữ liệu',
          onRetry: vi.fn(),
          onOpenOrder: vi.fn(),
          rowActions: () => [],
          pagination: {
            embedded: true,
            currentPage: 1,
            pageSize: 20,
            totalItems: 2,
            totalPages: 1,
            onPageChange: vi.fn(),
            onPageSizeChange: vi.fn(),
          },
        }),
      );
    });

    const headers = Array.from(container.querySelectorAll('thead th')).map(th => th.textContent?.trim());
    expect(headers.slice(0, 3)).toEqual(['Mã PO', 'Nhà cung cấp', 'Dự án']);

    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(2);

    const row1Cells = Array.from(rows[0].querySelectorAll('td'));
    expect(row1Cells[0].textContent).toContain('PO-2026-041');
    expect(row1Cells[1].textContent).toContain('Công ty Cổ phần Thép Hòa Phát');
    expect(row1Cells[1].querySelector('span')?.getAttribute('title')).toBe('Công ty Cổ phần Thép Hòa Phát');

    const row2Cells = Array.from(rows[1].querySelectorAll('td'));
    expect(row2Cells[0].textContent).toContain('PO-2026-042');
    expect(row2Cells[1].textContent?.trim()).toBe('—');
  });
});
