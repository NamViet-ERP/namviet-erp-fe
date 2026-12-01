import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchasePlanLineApiDto } from '../../../types/api/purchasingApi';
import { CreatePoLinePicker } from './CreatePoLinePicker';

function makeLine(overrides: Partial<PurchasePlanLineApiDto> = {}): PurchasePlanLineApiDto {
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
    budgetUnitPrice: 6_500_000,
    budgetAmount: 130_000_000,
    proposalUnitPrice: 6_100_000,
    proposalSupplierName: 'Công ty Cổ phần Thép Hòa Phát',
    proposalAmount: 122_000_000,
    purchaseUnitPrice: 6_000_000,
    purchaseSupplierName: 'Công ty Cổ phần Thép Hòa Phát',
    purchaseAmount: 120_000_000,
    selectedSupplierName: 'Công ty Cổ phần Thép Hòa Phát',
    selectedUnitPrice: 6_000_000,
    selectionReason: 'Đạt chuẩn CO/CQ và tiến độ nhanh',
    orderedQty: 5,
    receivedQty: 0,
    defectQty: 0,
    remainingOrderableQty: 15,
    expectedDeliveryDate: '2026-11-25',
    actualReceiptDate: null,
    quotes: [],
    pos: [],
    lineType: 'material',
    ...overrides,
  };
}

describe('CreatePoLinePicker', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderPicker(selectedLineIds: number[], onToggleLine = vi.fn()) {
    const line = makeLine();
    act(() => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(CreatePoLinePicker, {
            planCode: 'KHMH-2026-014',
            planLoading: false,
            supplierName: 'Công ty Cổ phần Thép Hòa Phát',
            supplierLines: [line],
            visibleSupplierLines: [line],
            productSearch: '',
            onProductSearchChange: vi.fn(),
            selectedLineIds,
            qtyByLine: { [line.id]: '5' },
            onQtyChange: vi.fn(),
            warrantyMonthsByLine: { [line.id]: '12' },
            onWarrantyMonthsChange: vi.fn(),
            warrantyAnchorByLine: { [line.id]: 'delivery' },
            onWarrantyAnchorChange: vi.fn(),
            allVisibleSelected: selectedLineIds.includes(line.id),
            someVisibleSelected: selectedLineIds.includes(line.id),
            onToggleLine,
            onToggleSelectAllVisible: vi.fn(),
          }),
        ),
      );
    });
    return { line, onToggleLine };
  }

  it('toggles row selection when clicking anywhere on the <tr> row', () => {
    const { line, onToggleLine } = renderPicker([]);
    const row = container.querySelector('tbody tr');
    expect(row).not.toBeNull();
    expect(row?.className).toContain('cursor-pointer');
    expect(row?.className).not.toContain('is-selected');

    const nameCell = row?.querySelector('td:nth-child(4)');
    expect(nameCell).not.toBeNull();

    act(() => {
      nameCell?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onToggleLine).toHaveBeenCalledTimes(1);
    expect(onToggleLine).toHaveBeenCalledWith(line.id, true);
  });

  it('does not toggle row selection when clicking SL đặt, Tháng BH, or Mốc BH inputs', () => {
    const { line, onToggleLine } = renderPicker([101]);
    const row = container.querySelector('tbody tr');
    expect(row?.className).toContain('is-selected');

    const qtyInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Số lượng đặt ${line.productName}"]`,
    );
    const warrantyInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Tháng bảo hành ${line.productName}"]`,
    );
    const anchorSelect = container.querySelector<HTMLSelectElement>(
      `select[aria-label="Mốc bảo hành ${line.productName}"]`,
    );

    expect(qtyInput).not.toBeNull();
    expect(warrantyInput).not.toBeNull();
    expect(anchorSelect).not.toBeNull();

    act(() => {
      qtyInput?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      warrantyInput?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      anchorSelect?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onToggleLine).not.toHaveBeenCalled();
  });

  it('toggles selection only once when clicking the row checkbox directly', () => {
    const { line, onToggleLine } = renderPicker([]);
    const checkbox = container.querySelector<HTMLInputElement>(
      `input[aria-label="Chọn ${line.productName}"]`,
    );
    expect(checkbox).not.toBeNull();

    act(() => {
      checkbox?.click();
    });

    expect(onToggleLine).toHaveBeenCalledTimes(1);
    expect(onToggleLine).toHaveBeenCalledWith(line.id, true);
  });
});
