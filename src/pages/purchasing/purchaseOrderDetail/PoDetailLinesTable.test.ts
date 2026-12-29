import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchaseOrderLineApiDto } from '../../../types/api/purchasingApi';
import { PoDetailLinesTable } from './PoDetailLinesTable';

function makeLine(index: number, overrides: Partial<PurchaseOrderLineApiDto> = {}): PurchaseOrderLineApiDto {
  const padded = String(index).padStart(2, '0');
  return {
    id: 1000 + index,
    planLineId: 2000 + index,
    materialCode: `VT-THP-${padded}`,
    sku: `SKU-${padded}`,
    name: `Thép tấm chịu nhiệt ${padded}`,
    spec: 'Q345B dày 10mm',
    unit: 'Tấm',
    ordered: 2,
    received: 0,
    poPrice: 1_200_000,
    estPrice: 1_250_000,
    lineAmount: 2_400_000,
    expectedDeliveryDate: '2026-12-20',
    note: null,
    warrantyMonths: 12,
    warrantyAnchorType: 'delivery',
    ...overrides,
  };
}

describe('PoDetailLinesTable', () => {
  let container: HTMLDivElement;
  let root: Root;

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

  async function renderTable(lines: PurchaseOrderLineApiDto[], editing = false) {
    await act(async () => {
      root.render(
        createElement(PoDetailLinesTable, {
          lines,
          editing,
          editLines: {},
          onEditLinesChange: vi.fn(),
        }),
      );
    });
  }

  it('applies pur-detail__lines-table--po-editing class only when editing is true', async () => {
    await renderTable([makeLine(1)], false);
    const viewTable = container.querySelector('table');
    expect(viewTable?.classList.contains('pur-detail__lines-table--po')).toBe(true);
    expect(viewTable?.classList.contains('pur-detail__lines-table--po-editing')).toBe(false);

    await renderTable([makeLine(1)], true);
    const editTable = container.querySelector('table');
    expect(editTable?.classList.contains('pur-detail__lines-table--po')).toBe(true);
    expect(editTable?.classList.contains('pur-detail__lines-table--po-editing')).toBe(true);
  });

  it('renders EmptyState and hides Pagination when lines is empty', async () => {
    await renderTable([]);
    expect(container.textContent).toContain('Đơn hàng chưa có dòng.');
    expect(container.querySelector('.pagination-bar')).toBeNull();
  });

  it('renders Mã vật tư as the first column with fallback to sku then —', async () => {
    await renderTable([
      makeLine(1, { materialCode: 'VT-INOX-304', sku: 'SKU-IGNORED' }),
      makeLine(2, { materialCode: '   ', sku: 'SKU-FALLBACK-02' }),
      makeLine(3, { materialCode: null, sku: '' }),
    ]);

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    expect(headers[0]).toBe('Mã vật tư');
    expect(headers[1]).toBe('Tên hàng');
    expect(headers).toContain('VAT (%)');
    expect(headers).toContain('Tiền VAT');
    expect(headers).toContain('Tổng sau VAT');
    expect(headers).toHaveLength(19);

    const firstColCells = [...container.querySelectorAll('tbody tr')].map(tr =>
      tr.querySelector('td')?.textContent?.trim(),
    );
    expect(firstColCells).toEqual(['VT-INOX-304', 'SKU-FALLBACK-02', '—']);
  });

  it('paginates lines client-side with itemLabel="dòng" and resets to page 1 on page size change', async () => {
    const lines = Array.from({ length: 18 }, (_, i) => makeLine(i + 1));
    await renderTable(lines);

    expect(container.querySelector('.pagination-bar')).not.toBeNull();
    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('1–15 / 18 dòng');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(15);
    expect(container.textContent).toContain('VT-THP-01');
    expect(container.textContent).not.toContain('VT-THP-18');

    const page2Btn = container.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;
    expect(page2Btn).not.toBeNull();
    await act(async () => {
      page2Btn.click();
    });

    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('16–18 / 18 dòng');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(container.textContent).toContain('VT-THP-16');
    expect(container.textContent).toContain('VT-THP-18');
    expect(container.textContent).not.toContain('VT-THP-01');

    const sizeSelect = container.querySelector('#pagination-page-size') as HTMLSelectElement;
    expect(sizeSelect).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(sizeSelect, '25');
      sizeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(container.querySelector('.pagination-bar__count')?.textContent).toContain('1–18 / 18 dòng');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(18);
  });

  it('unifies typography across all columns without font-mono and with tabular-nums on numeric cells', async () => {
    await renderTable([makeLine(1, { kgPerUnit: 12.5, planUnitPrice: 1_250_000, vatPercent: 10 })]);

    const cells = [...container.querySelectorAll('tbody td')];
    expect(cells.length).toBe(19);
    for (const td of cells) {
      expect(td.classList.contains('font-mono')).toBe(false);
      expect(td.classList.contains('text-xs')).toBe(false);
      expect(td.classList.contains('font-medium')).toBe(false);
      expect(td.classList.contains('font-semibold')).toBe(false);
      expect(td.classList.contains('text-[var(--md-on-surface-variant)]')).toBe(false);
    }

    const codeCell = cells[0]!;
    expect(codeCell.classList.contains('tabular-nums')).toBe(true);

    const numCells = [...container.querySelectorAll('tbody td.pur-erp__td-num')];
    expect(numCells.length).toBe(12);
    for (const td of numCells) {
      expect(td.classList.contains('tabular-nums')).toBe(true);
    }

    const normalized = container.textContent?.replace(/\u00a0/g, ' ') ?? '';
    expect(normalized).toContain('10%');
    expect(normalized).toContain('240.000');
    expect(normalized).toContain('2.640.000');
  });
});
