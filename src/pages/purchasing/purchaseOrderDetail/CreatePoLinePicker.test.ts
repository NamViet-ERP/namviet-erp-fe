import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchasePlanLineApiDto } from '../../../types/api/purchasingApi';
import { CreatePoLinePicker } from './CreatePoLinePicker';
import { planUnitPriceOf, supplierOf, unitPriceOf } from './poDetailHelpers';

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

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('poDetailHelpers', () => {
  it('unitPriceOf prioritizes purchaseUnitPrice over selectedUnitPrice and proposalUnitPrice', () => {
    const line = makeLine({
      proposalUnitPrice: 9_800_000,
      selectedUnitPrice: 10_000_000,
      purchaseUnitPrice: 10_100_000,
    });
    expect(unitPriceOf(line)).toBe(10_100_000);

    expect(
      unitPriceOf(
        makeLine({
          proposalUnitPrice: 9_800_000,
          selectedUnitPrice: 10_000_000,
          purchaseUnitPrice: null,
        }),
      ),
    ).toBe(10_000_000);

    expect(
      unitPriceOf(
        makeLine({
          proposalUnitPrice: 9_800_000,
          selectedUnitPrice: null,
          purchaseUnitPrice: null,
        }),
      ),
    ).toBe(9_800_000);
  });

  it('planUnitPriceOf prioritizes purchaseUnitPrice over selectedUnitPrice, proposalUnitPrice, and budgetUnitPrice', () => {
    expect(
      planUnitPriceOf(
        makeLine({
          purchaseUnitPrice: 5_900_000,
          selectedUnitPrice: 6_000_000,
          proposalUnitPrice: 6_100_000,
          budgetUnitPrice: 6_500_000,
        }),
      ),
    ).toBe(5_900_000);
    expect(
      planUnitPriceOf(
        makeLine({
          purchaseUnitPrice: null,
          selectedUnitPrice: 6_000_000,
          proposalUnitPrice: 6_100_000,
          budgetUnitPrice: 6_500_000,
        }),
      ),
    ).toBe(6_000_000);
    expect(
      planUnitPriceOf(
        makeLine({
          purchaseUnitPrice: null,
          selectedUnitPrice: null,
          proposalUnitPrice: 6_100_000,
          budgetUnitPrice: 6_500_000,
        }),
      ),
    ).toBe(6_100_000);
    expect(
      planUnitPriceOf(
        makeLine({
          purchaseUnitPrice: null,
          selectedUnitPrice: null,
          proposalUnitPrice: null,
          budgetUnitPrice: 6_500_000,
        }),
      ),
    ).toBe(6_500_000);
  });

  it('supplierOf prioritizes purchaseSupplierName over selectedSupplierName and proposalSupplierName', () => {
    const line = makeLine({
      proposalSupplierName: 'Công ty TNHH Vật Tư Miền Nam',
      selectedSupplierName: 'Công ty Cổ phần Thép Pomina',
      purchaseSupplierName: '  Công ty Cổ phần Thép Hòa Phát  ',
    });
    expect(supplierOf(line)).toBe('Công ty Cổ phần Thép Hòa Phát');

    expect(
      supplierOf(
        makeLine({
          proposalSupplierName: 'Công ty TNHH Vật Tư Miền Nam',
          selectedSupplierName: 'Công ty Cổ phần Thép Pomina',
          purchaseSupplierName: '',
        }),
      ),
    ).toBe('Công ty Cổ phần Thép Pomina');

    expect(
      supplierOf(
        makeLine({
          proposalSupplierName: 'Công ty TNHH Vật Tư Miền Nam',
          selectedSupplierName: null,
          purchaseSupplierName: null,
        }),
      ),
    ).toBe('Công ty TNHH Vật Tư Miền Nam');
  });
});

describe('CreatePoLinePicker', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  function renderPicker(
    selectedLineIds: number[],
    options?: {
      lineOverrides?: Partial<PurchasePlanLineApiDto>;
      unitPriceByLine?: Record<number, string>;
      onToggleLine?: ReturnType<typeof vi.fn>;
      onUnitPriceChange?: ReturnType<typeof vi.fn>;
    },
  ) {
    const line = makeLine(options?.lineOverrides);
    const onToggleLine = options?.onToggleLine ?? vi.fn();
    const onUnitPriceChange = options?.onUnitPriceChange ?? vi.fn();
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
            unitPriceByLine: options?.unitPriceByLine ?? {},
            onUnitPriceChange,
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
    return { line, onToggleLine, onUnitPriceChange };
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

  it('renders purchaseUnitPrice formatted in VND, disables input when unchecked, enables and emits updates when checked, without toggling row', () => {
    const { line: uncheckedLine } = renderPicker([], {
      lineOverrides: {
        proposalUnitPrice: 10_000_000,
        selectedUnitPrice: 10_000_000,
        purchaseUnitPrice: 10_100_000,
      },
    });
    const disabledPriceInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Đơn giá ${uncheckedLine.productName}"]`,
    );
    expect(disabledPriceInput).not.toBeNull();
    expect(disabledPriceInput?.disabled).toBe(true);
    expect(disabledPriceInput?.value).toBe('10.100.000');

    const onToggleLine = vi.fn();
    const onUnitPriceChange = vi.fn();
    const { line } = renderPicker([101], {
      lineOverrides: {
        proposalUnitPrice: 10_000_000,
        selectedUnitPrice: 10_000_000,
        purchaseUnitPrice: 10_100_000,
      },
      unitPriceByLine: { 101: '10100000' },
      onToggleLine,
      onUnitPriceChange,
    });

    const priceInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Đơn giá ${line.productName}"]`,
    );
    expect(priceInput).not.toBeNull();
    expect(priceInput?.disabled).toBe(false);
    expect(priceInput?.value).toBe('10.100.000');

    act(() => {
      priceInput?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onToggleLine).not.toHaveBeenCalled();

    act(() => {
      priceInput?.focus();
    });
    act(() => {
      setInputValue(priceInput!, '10250000');
    });
    expect(onUnitPriceChange).toHaveBeenCalled();
    const calls = onUnitPriceChange.mock.calls;
    const updater = calls[calls.length - 1]?.[0] as
      | ((prev: Record<number, string>) => Record<number, string>)
      | undefined;
    expect(updater?.({ 101: '10100000' })).toEqual({ 101: '10250000' });
  });

  it('displays read-only Đơn giá kế hoạch using purchaseUnitPrice with 0% default variance when proposalUnitPrice differs, and live variance badge when PO price changes', () => {
    renderPicker([101], {
      lineOverrides: {
        purchaseUnitPrice: 10_000_000,
        selectedUnitPrice: null,
        proposalUnitPrice: 10_500_000,
        budgetUnitPrice: 11_000_000,
      },
      unitPriceByLine: {},
    });

    expect(container.textContent).toContain('Đơn giá kế hoạch');
    expect(container.textContent).toContain('10.000.000');
    expect(container.textContent).not.toMatch(/[+-]\d+(\.\d+)?%/);

    renderPicker([101], {
      lineOverrides: {
        purchaseUnitPrice: 10_000_000,
        selectedUnitPrice: 10_000_000,
        proposalUnitPrice: 10_200_000,
        budgetUnitPrice: 11_000_000,
      },
      unitPriceByLine: { 101: '9500000' },
    });

    expect(container.textContent).toContain('Đơn giá kế hoạch');
    expect(container.textContent).toContain('10.000.000');
    expect(container.textContent).toContain('-5%');

    renderPicker([101], {
      lineOverrides: {
        purchaseUnitPrice: 10_000_000,
        selectedUnitPrice: 10_000_000,
      },
      unitPriceByLine: { 101: '10300000' },
    });
    expect(container.textContent).toContain('+3%');
  });
});
