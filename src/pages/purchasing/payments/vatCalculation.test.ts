import { describe, expect, it } from 'vitest';
import type { PurchaseOrderLineApiDto } from '../../../types/api/purchasingApi';
import {
  computeEffectivePreVatAmount,
  computeVatLineRows,
  groupVatLinesByRate,
} from './vatCalculation';

const sampleLines: PurchaseOrderLineApiDto[] = [
  {
    id: 101,
    materialCode: 'VT-01',
    sku: 'VT-01',
    name: 'Thép hình I300',
    unit: 'Cây',
    ordered: 10,
    received: 10,
    poPrice: 10_000_000,
    estPrice: 10_000_000,
    lineAmount: 100_000_000,
    warrantyMonths: 12,
    warrantyAnchorType: 'delivery',
  },
  {
    id: 102,
    materialCode: 'VT-02',
    sku: 'VT-02',
    name: 'Ống đồng D28',
    unit: 'Mét',
    ordered: 100,
    received: 100,
    poPrice: 500_000,
    estPrice: 500_000,
    lineAmount: 50_000_000,
    warrantyMonths: 6,
    warrantyAnchorType: 'delivery',
  },
  {
    id: 103,
    materialCode: 'VT-03',
    sku: 'VT-03',
    name: 'Bulong M16',
    unit: 'Bộ',
    ordered: 500,
    received: 500,
    poPrice: 40_000,
    estPrice: 40_000,
    lineAmount: 20_000_000,
    warrantyMonths: 0,
    warrantyAnchorType: 'delivery',
  },
];

describe('vatCalculation', () => {
  it('computes stage baseAmount and inherits header VAT when no overrides exist', () => {
    const rows = computeVatLineRows({
      lines: sampleLines,
      vatScope: 'stage',
      stagePercent: 50,
      headerVatPercent: 10,
      lineVatOverrides: {},
    });

    expect(rows.map(r => r.baseAmount)).toEqual([50_000_000, 25_000_000, 10_000_000]);
    expect(rows.map(r => r.vatAmount)).toEqual([5_000_000, 2_500_000, 1_000_000]);
    expect(rows.every(r => !r.isOverridden)).toBe(true);

    const groups = groupVatLinesByRate(rows);
    expect(groups).toEqual([
      { rate: 10, count: 3, preVatAmount: 85_000_000, vatAmount: 8_500_000 },
    ]);
  });

  it('switches between stage and full_po scopes accurately', () => {
    const fullPoRows = computeVatLineRows({
      lines: sampleLines,
      vatScope: 'full_po',
      stagePercent: 50,
      headerVatPercent: 8,
      lineVatOverrides: {},
    });

    expect(fullPoRows.map(r => r.baseAmount)).toEqual([100_000_000, 50_000_000, 20_000_000]);
    expect(fullPoRows.map(r => r.vatAmount)).toEqual([8_000_000, 4_000_000, 1_600_000]);

    const fullPoPreVat = computeEffectivePreVatAmount({
      vatScope: 'full_po',
      stagePreVatAmount: 85_000_000,
      poTotalAmount: 170_000_000,
      vatLineRows: fullPoRows,
    });
    expect(fullPoPreVat).toBe(170_000_000);

    const stagePreVat = computeEffectivePreVatAmount({
      vatScope: 'stage',
      stagePreVatAmount: 85_000_000,
      poTotalAmount: 170_000_000,
      vatLineRows: fullPoRows,
    });
    expect(stagePreVat).toBe(85_000_000);
  });

  it('preserves line overrides when header VAT rate changes and groups mixed rates', () => {
    const overrides = { 102: 7, 103: 5 };
    const rowsAt10 = computeVatLineRows({
      lines: sampleLines,
      vatScope: 'full_po',
      stagePercent: 50,
      headerVatPercent: 10,
      lineVatOverrides: overrides,
    });

    expect(rowsAt10.map(r => r.vatRate)).toEqual([10, 7, 5]);
    expect(rowsAt10.map(r => r.isOverridden)).toEqual([false, true, true]);
    expect(rowsAt10.map(r => r.vatAmount)).toEqual([10_000_000, 3_500_000, 1_000_000]);

    // Header changes from 10% -> 8%: line 101 updates to 8%, lines 102 and 103 stay 7% and 5%
    const rowsAt8 = computeVatLineRows({
      lines: sampleLines,
      vatScope: 'full_po',
      stagePercent: 50,
      headerVatPercent: 8,
      lineVatOverrides: overrides,
    });

    expect(rowsAt8.map(r => r.vatRate)).toEqual([8, 7, 5]);
    expect(rowsAt8.map(r => r.vatAmount)).toEqual([8_000_000, 3_500_000, 1_000_000]);

    const groups = groupVatLinesByRate(rowsAt8);
    expect(groups).toEqual([
      { rate: 8, count: 1, preVatAmount: 100_000_000, vatAmount: 8_000_000 },
      { rate: 7, count: 1, preVatAmount: 50_000_000, vatAmount: 3_500_000 },
      { rate: 5, count: 1, preVatAmount: 20_000_000, vatAmount: 1_000_000 },
    ]);
  });

  it('uses fallbackRate when vatRate is null in PurchasePaymentVatLineDto rows', () => {
    const groupsWithFallback = groupVatLinesByRate(
      [
        { poItemId: 1, materialName: 'Thép I300', preVatAmount: 100_000_000, vatRate: null, vatAmount: 10_000_000 },
        { poItemId: 2, materialName: 'Ống đồng D28', preVatAmount: 50_000_000, vatRate: 7, vatAmount: 3_500_000 },
      ],
      10,
    );
    expect(groupsWithFallback).toEqual([
      { rate: 10, count: 1, preVatAmount: 100_000_000, vatAmount: 10_000_000 },
      { rate: 7, count: 1, preVatAmount: 50_000_000, vatAmount: 3_500_000 },
    ]);

    const groupsDefaultZero = groupVatLinesByRate(
      [{ poItemId: 1, materialName: 'Thép I300', preVatAmount: 100_000_000, vatRate: null, vatAmount: 0 }],
      null,
    );
    expect(groupsDefaultZero).toEqual([
      { rate: 0, count: 1, preVatAmount: 100_000_000, vatAmount: 0 },
    ]);
  });

  it('computes custom vatBasePercent (multi-stage merge e.g. 20% + 30% = 50%) with mixed rates', () => {
    const rows = computeVatLineRows({
      lines: sampleLines,
      vatScope: 'custom',
      stagePercent: 30,
      vatBasePercent: 50,
      headerVatPercent: 10,
      lineVatOverrides: { 102: 7 },
    });

    // 50% of [100M, 50M, 20M] = [50M, 25M, 10M]
    expect(rows.map(r => r.baseAmount)).toEqual([50_000_000, 25_000_000, 10_000_000]);
    expect(rows.map(r => r.vatAmount)).toEqual([5_000_000, 1_750_000, 1_000_000]);

    const preVat = computeEffectivePreVatAmount({
      vatScope: 'custom',
      stagePreVatAmount: 51_000_000,
      poTotalAmount: 170_000_000,
      vatBasePercent: 50,
      vatLineRows: rows,
    });
    expect(preVat).toBe(85_000_000);
  });
});
