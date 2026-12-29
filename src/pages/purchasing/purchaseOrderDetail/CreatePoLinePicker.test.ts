import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchasePlanLineApiDto } from '../../../types/api/purchasingApi';
import { buildCompanyAvailabilityMap } from '../../../hooks/useCompanyAvailability';
import { CreatePoLinePicker } from './CreatePoLinePicker';
import { computePoLineAmount, planKgPerUnitOf, planUnitPriceOf, supplierOf, unitPriceOf } from './poDetailHelpers';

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

  it('renders Thành tiền kế hoạch and Thành tiền PO headers/values and recalculates live with totals strip when SL đặt or Đơn giá PO changes', () => {
    const line = makeLine({
      id: 202,
      productName: 'Ống thép D114',
      remainingOrderableQty: 20,
      purchaseUnitPrice: 1_000_000,
      selectedUnitPrice: 1_000_000,
    });

    function StatefulWrapper() {
      const [selectedLineIds, setSelectedLineIds] = useState<number[]>([202]);
      const [qtyByLine, setQtyByLine] = useState<Record<number, string>>({ 202: '10' });
      const [unitPriceByLine, setUnitPriceByLine] = useState<Record<number, string>>({ 202: '950000' });
      const [warrantyMonthsByLine, setWarrantyMonthsByLine] = useState<Record<number, string>>({ 202: '12' });
      const [warrantyAnchorByLine, setWarrantyAnchorByLine] = useState<Record<number, string>>({ 202: 'delivery' });

      return createElement(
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
          qtyByLine,
          onQtyChange: setQtyByLine,
          unitPriceByLine,
          onUnitPriceChange: setUnitPriceByLine,
          warrantyMonthsByLine,
          onWarrantyMonthsChange: setWarrantyMonthsByLine,
          warrantyAnchorByLine,
          onWarrantyAnchorChange: setWarrantyAnchorByLine,
          allVisibleSelected: selectedLineIds.length === 1,
          someVisibleSelected: selectedLineIds.length > 0,
          onToggleLine: (id, checked) =>
            setSelectedLineIds(prev => (checked ? [...prev, id] : prev.filter(x => x !== id))),
          onToggleSelectAllVisible: checked => setSelectedLineIds(checked ? [202] : []),
        }),
      );
    }

    act(() => {
      root.render(createElement(StatefulWrapper));
    });

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    expect(headers).toContain('Đơn giá kế hoạch');
    expect(headers).toContain('Thành tiền kế hoạch');
    expect(headers).toContain('Đơn giá PO');
    expect(headers).toContain('Thành tiền PO');
    expect(headers.indexOf('Thành tiền kế hoạch')).toBe(headers.indexOf('Đơn giá kế hoạch') + 1);
    expect(headers.indexOf('Thành tiền PO')).toBe(headers.indexOf('Đơn giá PO') + 1);

    // Initial: qty 10 * 1.000.000 = 10.000.000 (plan), qty 10 * 950.000 = 9.500.000 (PO)
    expect(container.textContent).toContain('10.000.000');
    expect(container.textContent).toContain('9.500.000');
    const summaryStrip = container.querySelector('[aria-label="Tổng hợp giá trị dòng hàng đã chọn"]');
    expect(summaryStrip?.textContent).toContain('Đã chọn: 1 dòng');
    expect(summaryStrip?.textContent).toContain('Tổng tiền kế hoạch: 10.000.000');
    expect(summaryStrip?.textContent).toContain('Tổng tiền PO: 9.500.000');
    expect(summaryStrip?.textContent).toContain('Chênh lệch: -500.000');

    // Change SL đặt from 10 to 7
    const qtyInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Số lượng đặt ${line.productName}"]`,
    );
    expect(qtyInput).not.toBeNull();
    act(() => {
      setInputValue(qtyInput!, '7');
    });

    expect(container.textContent).toContain('7.000.000');
    expect(container.textContent).toContain('6.650.000');
    expect(summaryStrip?.textContent).toContain('Tổng tiền kế hoạch: 7.000.000');
    expect(summaryStrip?.textContent).toContain('Tổng tiền PO: 6.650.000');
    expect(summaryStrip?.textContent).toContain('Chênh lệch: -350.000');

    // Change Đơn giá PO from 950.000 to 1.100.000
    const priceInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Đơn giá ${line.productName}"]`,
    );
    expect(priceInput).not.toBeNull();
    act(() => {
      priceInput!.focus();
      setInputValue(priceInput!, '1100000');
    });

    expect(container.textContent).toContain('7.700.000');
    expect(summaryStrip?.textContent).toContain('Tổng tiền kế hoạch: 7.000.000');
    expect(summaryStrip?.textContent).toContain('Tổng tiền PO: 7.700.000');
    expect(summaryStrip?.textContent).toContain('Chênh lệch: +700.000');

    // Click - / + stepper buttons on SL đặt and Tháng BH
    const decQtyBtn = container.querySelector<HTMLButtonElement>(
      `button[aria-label="Giảm số lượng đặt ${line.productName}"]`,
    );
    const incWarrantyBtn = container.querySelector<HTMLButtonElement>(
      `button[aria-label="Tăng tháng bảo hành ${line.productName}"]`,
    );
    const warrantyInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Tháng bảo hành ${line.productName}"]`,
    );
    expect(decQtyBtn).not.toBeNull();
    expect(incWarrantyBtn).not.toBeNull();
    expect(warrantyInput?.value).toBe('12');

    act(() => {
      decQtyBtn!.click();
      incWarrantyBtn!.click();
    });

    expect(qtyInput!.value).toBe('6');
    expect(warrantyInput!.value).toBe('13');
    expect(summaryStrip?.textContent).toContain('Tổng tiền kế hoạch: 6.000.000');
    expect(summaryStrip?.textContent).toContain('Tổng tiền PO: 6.600.000');
    expect(summaryStrip?.textContent).toContain('Chênh lệch: +600.000');
  });

  it('clears displayed SL đặt input to empty string alongside — when a row is unchecked even if qtyByLine retains a prior value', () => {
    const { line } = renderPicker([]);
    const qtyInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Số lượng đặt ${line.productName}"]`,
    );
    expect(qtyInput).not.toBeNull();
    expect(qtyInput?.disabled).toBe(true);
    expect(qtyInput?.value).toBe('');
    expect(container.textContent).toContain('—');
  });

  it('computes SL × Khối lượng × Đơn giá for steel/iron items with kgPerUnit and SL × Đơn giá for normal items', () => {
    expect(computePoLineAmount(1, 26_313, 2434)).toBe(64_045_842);
    expect(computePoLineAmount(2, 26_313, 2434)).toBe(128_091_684);
    expect(computePoLineAmount(3, 500_000, null)).toBe(1_500_000);
    expect(computePoLineAmount(3, 500_000, 0)).toBe(1_500_000);

    const steelLine = makeLine({
      id: 301,
      productName: 'Thép tấm SS400 10mm',
      unit: 'Tấm',
      remainingOrderableQty: 10,
      purchaseUnitPrice: 26_313,
      purchaseKgPerUnit: 2434,
      selectedUnitPrice: 26_313,
      selectedKgPerUnit: 2434,
      kgPerUnit: 2434,
    });
    const normalLine = makeLine({
      id: 302,
      productName: 'Bulong M16x60',
      unit: 'Bộ',
      remainingOrderableQty: 50,
      purchaseUnitPrice: 12_000,
      purchaseKgPerUnit: null,
      selectedUnitPrice: 12_000,
      selectedKgPerUnit: null,
      kgPerUnit: null,
    });

    expect(planKgPerUnitOf(steelLine)).toBe(2434);
    expect(planKgPerUnitOf(normalLine)).toBeNull();
    expect(planKgPerUnitOf(makeLine({ lineType: 'service', purchaseKgPerUnit: 100 }))).toBeNull();

    function StatefulDualModeWrapper() {
      const [selectedIds, setSelectedIds] = useState<number[]>([301, 302]);
      const [qtyByLine, setQtyByLine] = useState<Record<number, string>>({
        301: '1',
        302: '10',
      });
      const [unitPriceByLine, setUnitPriceByLine] = useState<Record<number, string>>({
        301: '26313',
        302: '12000',
      });
      const [warrantyMonthsByLine, setWarrantyMonthsByLine] = useState<Record<number, string>>({
        301: '0',
        302: '0',
      });
      const [warrantyAnchorByLine, setWarrantyAnchorByLine] = useState<Record<number, string>>({
        301: 'delivery',
        302: 'delivery',
      });
      return createElement(
        MemoryRouter,
        null,
        createElement(CreatePoLinePicker, {
          planCode: 'KHMH-2026-009',
          planLoading: false,
          supplierName: 'Công ty Cổ phần Thép Hòa Phát',
          supplierLines: [steelLine, normalLine],
          visibleSupplierLines: [steelLine, normalLine],
          productSearch: '',
          onProductSearchChange: vi.fn(),
          selectedLineIds: selectedIds,
          qtyByLine,
          onQtyChange: setQtyByLine,
          unitPriceByLine,
          onUnitPriceChange: setUnitPriceByLine,
          warrantyMonthsByLine,
          onWarrantyMonthsChange: setWarrantyMonthsByLine,
          warrantyAnchorByLine,
          onWarrantyAnchorChange: setWarrantyAnchorByLine,
          allVisibleSelected: true,
          someVisibleSelected: true,
          onToggleLine: (id, checked) =>
            setSelectedIds(prev => (checked ? [...prev, id] : prev.filter(x => x !== id))),
          onToggleSelectAllVisible: vi.fn(),
        }),
      );
    }

    act(() => {
      root.render(createElement(StatefulDualModeWrapper));
    });

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    expect(headers.indexOf('Khối lượng (kg)')).toBe(headers.indexOf('Số lượng đặt') + 1);

    // Steel: 1 * 2434 * 26313 = 64.045.842; Normal: 10 * 12000 = 120.000; Total = 64.165.842
    expect(container.textContent).toContain('2.434');
    expect(container.textContent).toContain('64.045.842');
    expect(container.textContent).toContain('120.000');
    const summaryStrip = container.querySelector('[aria-label="Tổng hợp giá trị dòng hàng đã chọn"]');
    expect(summaryStrip?.textContent).toContain('Tổng tiền PO: 64.165.842');

    // Update steel qty from 1 to 2 -> 2 * 2434 * 26313 = 128.091.684; Total = 128.211.684
    const steelQtyInput = container.querySelector<HTMLInputElement>(
      `input[aria-label="Số lượng đặt ${steelLine.productName}"]`,
    );
    expect(steelQtyInput).not.toBeNull();
    act(() => {
      setInputValue(steelQtyInput!, '2');
    });

    expect(container.textContent).toContain('128.091.684');
    expect(summaryStrip?.textContent).toContain('Tổng tiền PO: 128.211.684');
  });

  it('renders Khả dụng Kho tồn and Khả dụng Kho VT phụ columns right before Còn lại when availabilityByCode is passed', () => {
    const line1 = makeLine({ id: 401, materialCode: 'VT-THEP-I300', productName: 'Thép hình I300' });
    const line2 = makeLine({ id: 402, materialCode: 'VT-CHUA-CO', productName: 'Vật tư chưa có tồn' });
    const availabilityByCode = buildCompanyAvailabilityMap([
      { materialCode: 'VT-THEP-I300', generalAvailableQty: 42, factoryAvailableQty: 18 },
    ]);

    act(() => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(CreatePoLinePicker, {
            planCode: 'KHMH-2026-014',
            planLoading: false,
            supplierName: 'Công ty Cổ phần Thép Hòa Phát',
            availabilityByCode,
            supplierLines: [line1, line2],
            visibleSupplierLines: [line1, line2],
            productSearch: '',
            onProductSearchChange: vi.fn(),
            selectedLineIds: [],
            qtyByLine: {},
            onQtyChange: vi.fn(),
            unitPriceByLine: {},
            onUnitPriceChange: vi.fn(),
            warrantyMonthsByLine: {},
            onWarrantyMonthsChange: vi.fn(),
            warrantyAnchorByLine: {},
            onWarrantyAnchorChange: vi.fn(),
            allVisibleSelected: false,
            someVisibleSelected: false,
            onToggleLine: vi.fn(),
            onToggleSelectAllVisible: vi.fn(),
          }),
        ),
      );
    });

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    const genIdx = headers.indexOf('Khả dụng Kho tồn');
    const facIdx = headers.indexOf('Khả dụng Kho VT phụ');
    const remIdx = headers.indexOf('Còn lại');
    expect(genIdx).toBeGreaterThan(-1);
    expect(facIdx).toBe(genIdx + 1);
    expect(remIdx).toBe(facIdx + 1);

    const rows = [...container.querySelectorAll('tbody tr')];
    expect(rows[0]?.textContent).toContain('42');
    expect(rows[0]?.textContent).toContain('18');
    expect(rows[1]?.textContent).toContain('—');
  });

  it('Wave 2 A.5: edits line VAT (%) and updates Tiền VAT, Tổng sau VAT, and summary strip live', () => {
    const line1 = makeLine({
      id: 501,
      productName: 'Thép góc V50',
      kgPerUnit: null,
      purchaseKgPerUnit: null,
      selectedKgPerUnit: null,
      purchaseUnitPrice: 1_000_000,
      remainingOrderableQty: 10,
    });

    function StatefulVatPicker() {
      const [selectedIds] = useState<number[]>([501]);
      const [qtyByLine, setQtyByLine] = useState<Record<number, string>>({ 501: '10' });
      const [unitPriceByLine, setUnitPriceByLine] = useState<Record<number, string>>({ 501: '1000000' });
      const [vatPercentByLine, setVatPercentByLine] = useState<Record<number, string>>({ 501: '0' });
      const [warrantyMonthsByLine, setWarrantyMonthsByLine] = useState<Record<number, string>>({ 501: '0' });
      const [warrantyAnchorByLine, setWarrantyAnchorByLine] = useState<Record<number, string>>({ 501: 'delivery' });

      return createElement(
        MemoryRouter,
        null,
        createElement(CreatePoLinePicker, {
          planCode: 'KHMH-2026-014',
          planLoading: false,
          supplierName: 'Công ty Cổ phần Thép Hòa Phát',
          supplierLines: [line1],
          visibleSupplierLines: [line1],
          productSearch: '',
          onProductSearchChange: vi.fn(),
          selectedLineIds: selectedIds,
          qtyByLine,
          onQtyChange: setQtyByLine,
          unitPriceByLine,
          onUnitPriceChange: setUnitPriceByLine,
          vatPercentByLine,
          onVatPercentChange: setVatPercentByLine,
          warrantyMonthsByLine,
          onWarrantyMonthsChange: setWarrantyMonthsByLine,
          warrantyAnchorByLine,
          onWarrantyAnchorChange: setWarrantyAnchorByLine,
          allVisibleSelected: true,
          someVisibleSelected: true,
          onToggleLine: vi.fn(),
          onToggleSelectAllVisible: vi.fn(),
        }),
      );
    }

    act(() => {
      root.render(createElement(StatefulVatPicker));
    });

    const vatInput = container.querySelector<HTMLInputElement>('input[aria-label="VAT (%) Thép góc V50"]')!;
    expect(vatInput).not.toBeNull();
    expect(vatInput.value).toBe('0');

    act(() => {
      setInputValue(vatInput, '10');
    });

    const summary = container.querySelector('[aria-label="Tổng hợp giá trị dòng hàng đã chọn"]')?.textContent?.replace(/\u00a0/g, ' ') ?? '';
    expect(summary).toContain('Tổng tiền PO: 10.000.000');
    expect(summary).toContain('Tiền VAT: 1.000.000');
    expect(summary).toContain('Tổng sau VAT: 11.000.000');
  });
});
