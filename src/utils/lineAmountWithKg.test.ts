import { describe, expect, it } from 'vitest';
import { computePoLineAmount } from '../pages/purchasing/purchaseOrderDetail/poDetailHelpers';
import { poDraftsToItems } from '../pages/warehouse/import/importCreatePoDrafts';
import { importLineTotal } from '../pages/warehouse/import/importUtils';
import type { PoImportLinePreviewApiDto } from '../types/api/poImportApi';
import { computeLineAmountWithKg, formatKgPerUnit } from './lineAmountWithKg';

describe('computeLineAmountWithKg', () => {
  it('thép: SL 2 × 2434 kg × 26313 = 128.091.684', () => {
    expect(computeLineAmountWithKg(2, 26313, 2434)).toBe(128091684);
  });

  it('hàng thường: SL × đơn giá khi không có kgPerUnit', () => {
    expect(computeLineAmountWithKg(5, 120000)).toBe(600000);
    expect(computeLineAmountWithKg(5, 120000, null)).toBe(600000);
    expect(computeLineAmountWithKg(5, 120000, 0)).toBe(600000);
  });

  it('computePoLineAmount dùng chung hàm canonical', () => {
    expect(computePoLineAmount(2, 26313, 2434)).toBe(128091684);
  });

  it('importLineTotal áp dụng khối lượng', () => {
    expect(
      importLineTotal({ materialCode: 'T01', qty: '2', unitPrice: '26313', kgPerUnit: 2434 }),
    ).toBe(128091684);
  });
});

describe('formatKgPerUnit', () => {
  it('vi-VN, tối đa 4 số lẻ, — khi trống', () => {
    expect(formatKgPerUnit(2434)).toBe('2.434');
    expect(formatKgPerUnit(1.23456)).toBe('1,2346');
    expect(formatKgPerUnit(null)).toBe('—');
    expect(formatKgPerUnit(undefined)).toBe('—');
  });
});

describe('poDraftsToItems', () => {
  it('giữ kgPerUnit từ dòng PO preview', () => {
    const lines = [
      {
        poItemId: 11,
        materialCode: 'THEP-D10',
        name: 'Thép cuộn D10',
        unit: 'cuộn',
        unitPrice: 26313,
        kgPerUnit: 2434,
      },
      { poItemId: 12, materialCode: 'XM-PCB40', name: 'Xi măng PCB40', unit: 'bao', unitPrice: 95000 },
    ] as unknown as PoImportLinePreviewApiDto[];
    const items = poDraftsToItems(lines, {
      11: { selected: true, qty: '2' },
      12: { selected: true, qty: '10' },
    });
    expect(items[0].kgPerUnit).toBe(2434);
    expect(items[1].kgPerUnit ?? null).toBeNull();
    expect(importLineTotal(items[0])).toBe(128091684);
    expect(importLineTotal(items[1])).toBe(950000);
  });
});
