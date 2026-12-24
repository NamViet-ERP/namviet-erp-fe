import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PurchasePlanCreateLinesTable from './PurchasePlanCreateLinesTable';
import { buildCompanyAvailabilityMap } from '../../hooks/useCompanyAvailability';
import { emptyLine, type DraftLine } from './createPurchasePlanDraft';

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

function buildSampleLines(count: number): DraftLine[] {
  return Array.from({ length: count }, (_, idx) => {
    const num = idx + 1;
    return {
      ...emptyLine('material'),
      key: `line-${num}`,
      materialCode: `VT-${String(num).padStart(3, '0')}`,
      productName: num === 16 ? 'Thép hình H300x300 đặc biệt' : `Vật tư công trình ${num}`,
      unit: num === 18 ? 'Cuộn' : 'Cây',
      quantity: '2',
      budgetUnitPrice: '100000',
      lineNote: num === 19 ? 'Ghi chú ưu tiên giao gấp' : '',
    };
  });
}

function getRowIndices(container: HTMLElement): string[] {
  return [...container.querySelectorAll('tbody tr td:first-child')].map(
    cell => cell.textContent?.trim() ?? '',
  );
}

describe('PurchasePlanCreateLinesTable search and pagination', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  function renderTable(initialLines: DraftLine[], onAddLineSpy = vi.fn()) {
    function Harness() {
      const [lines, setLines] = useState(initialLines);
      const handleAddLine = () => {
        onAddLineSpy('material');
        setLines(prev => [
          ...prev,
          {
            ...emptyLine('material'),
            key: `line-${prev.length + 1}`,
            materialCode: `VT-${String(prev.length + 1).padStart(3, '0')}`,
            productName: `Vật tư mới ${prev.length + 1}`,
            unit: 'Cây',
            quantity: '1',
            budgetUnitPrice: '50000',
          },
        ]);
      };

      return createElement(PurchasePlanCreateLinesTable, {
        lines,
        expanded: {},
        materials: [],
        serviceItems: [],
        suppliers: [],
        linesLocked: false,
        totals: {
          budget: lines.length * 200_000,
          proposal: 0,
          purchase: 0,
          filled: lines.length,
        },
        risksByLineKey: new Map(),
        onAddLine: handleAddLine,
        onUpdateLine: vi.fn(),
        onRemoveLine: vi.fn(),
        onToggleExpand: vi.fn(),
      });
    }

    return act(async () => {
      root.render(createElement(Harness));
    });
  }

  it('paginates 20 lines with 15 per page by default, preserves original # indices, and supports page size change', async () => {
    await renderTable(buildSampleLines(20));

    expect(getRowIndices(container)).toEqual(
      Array.from({ length: 15 }, (_, i) => String(i + 1)),
    );
    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('1–15 / 20 dòng');
    expect(container.querySelector('tfoot')?.textContent).toContain('20 dòng · Tổng dự toán');

    const page2Btn = container.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;
    expect(page2Btn).not.toBeNull();
    await act(async () => {
      page2Btn.click();
    });

    expect(getRowIndices(container)).toEqual(['16', '17', '18', '19', '20']);
    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('16–20 / 20 dòng');

    const pageSizeSelect = container.querySelector('select[aria-label="Số dòng mỗi trang"]') as HTMLSelectElement;
    expect(pageSizeSelect).not.toBeNull();
    await act(async () => {
      setSelectValue(pageSizeSelect, '10');
    });

    expect(getRowIndices(container)).toEqual(
      Array.from({ length: 10 }, (_, i) => String(i + 1)),
    );
    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('1–10 / 20 dòng');
  });

  it('filters case- and accent-insensitively across code, name, unit, and note, resets to page 1, and shows empty-search state', async () => {
    await renderTable(buildSampleLines(20));

    const page2Btn = container.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;
    await act(async () => {
      page2Btn.click();
    });
    expect(getRowIndices(container)).toEqual(['16', '17', '18', '19', '20']);

    const searchInput = container.querySelector(
      'input[placeholder="Tìm dòng hàng theo mã, tên, ĐVT…"]',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();

    // Accent-insensitive name match -> row #16, resets to page 1
    await act(async () => {
      setInputValue(searchInput, 'thep hinh h300');
    });
    expect(getRowIndices(container)).toEqual(['16']);
    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('1–1 / 1 dòng');

    // Match by note -> row #19
    await act(async () => {
      setInputValue(searchInput, 'uu tien giao gap');
    });
    expect(getRowIndices(container)).toEqual(['19']);

    // Match by unit -> row #18
    await act(async () => {
      setInputValue(searchInput, 'cuon');
    });
    expect(getRowIndices(container)).toEqual(['18']);

    // Match by code -> row #03
    await act(async () => {
      setInputValue(searchInput, 'VT-003');
    });
    expect(getRowIndices(container)).toEqual(['3']);

    // No match -> empty search state with clear button
    await act(async () => {
      setInputValue(searchInput, 'khong-ton-tai-xyz');
    });
    expect(container.textContent).toContain('Không tìm thấy dòng hàng nào khớp với từ khóa.');
    const clearBtn = [...container.querySelectorAll('tbody button')].find(
      btn => btn.textContent?.includes('Xóa tìm kiếm'),
    ) as HTMLButtonElement;
    expect(clearBtn).toBeTruthy();

    await act(async () => {
      clearBtn.click();
    });
    expect(searchInput.value).toBe('');
    expect(getRowIndices(container)).toEqual(
      Array.from({ length: 15 }, (_, i) => String(i + 1)),
    );
  });

  it('clears active search and jumps to the last page when adding a new line', async () => {
    const onAddLineSpy = vi.fn();
    await renderTable(buildSampleLines(20), onAddLineSpy);

    const searchInput = container.querySelector(
      'input[placeholder="Tìm dòng hàng theo mã, tên, ĐVT…"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, 'VT-002');
    });
    expect(getRowIndices(container)).toEqual(['2']);

    const addBtn = [...container.querySelectorAll('button')].find(
      btn => btn.textContent?.trim() === 'Thêm dòng',
    ) as HTMLButtonElement;
    expect(addBtn).toBeTruthy();

    await act(async () => {
      addBtn.click();
    });

    expect(onAddLineSpy).toHaveBeenCalledWith('material');
    expect(searchInput.value).toBe('');
    expect(getRowIndices(container)).toEqual(['16', '17', '18', '19', '20', '21']);
    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('16–21 / 21 dòng');
  });

  it('displays Khả dụng Kho tồn and Khả dụng Kho VT phụ reference columns per line', async () => {
    const availabilityByCode = buildCompanyAvailabilityMap([
      { materialCode: 'VT-001', generalAvailableQty: 75, factoryAvailableQty: 14 },
    ]);

    await act(async () => {
      root.render(
        createElement(PurchasePlanCreateLinesTable, {
          lines: buildSampleLines(2),
          expanded: {},
          materials: [],
          serviceItems: [],
          suppliers: [],
          availabilityByCode,
          linesLocked: false,
          totals: {
            budget: 400_000,
            proposal: 0,
            purchase: 0,
            filled: 2,
          },
          risksByLineKey: new Map(),
          onAddLine: vi.fn(),
          onUpdateLine: vi.fn(),
          onRemoveLine: vi.fn(),
          onToggleExpand: vi.fn(),
        }),
      );
    });

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    expect(headers).toContain('Khả dụng Kho tồn');
    expect(headers).toContain('Khả dụng Kho VT phụ');

    const rows = [...container.querySelectorAll('tbody tr')];
    expect(rows[0]?.textContent).toContain('75');
    expect(rows[0]?.textContent).toContain('14');
  });
});
