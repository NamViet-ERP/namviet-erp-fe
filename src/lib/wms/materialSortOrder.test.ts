import { describe, expect, it } from 'vitest';
import {
  compareNaturalCode,
  createMaterialSortComparator,
  normalizeSortPrefix,
  sortByMaterialOrder,
  type MaterialSortOrderRule,
} from './materialSortOrder';

describe('materialSortOrder utilities', () => {
  it('normalizeSortPrefix trims and uppercases prefixes', () => {
    expect(normalizeSortPrefix('  bao-ong  ')).toBe('BAO-ONG');
    expect(normalizeSortPrefix('th')).toBe('TH');
    expect(normalizeSortPrefix('')).toBe('');
  });

  it('compareNaturalCode sorts numeric segments naturally without losing precision on huge digits', () => {
    expect(compareNaturalCode('DN20', 'DN25')).toBeLessThan(0);
    expect(compareNaturalCode('DN25', 'DN100')).toBeLessThan(0);
    expect(compareNaturalCode('DN20', 'DN100')).toBeLessThan(0);
    expect(compareNaturalCode('TH-2', 'TH-10')).toBeLessThan(0);

    // Equal numeric values tie-break by original length ("2" < "02")
    expect(compareNaturalCode('A2B', 'A02B')).toBeLessThan(0);
    expect(compareNaturalCode('0', '000')).toBeLessThan(0);

    // Case-insensitive non-digit runs
    expect(compareNaturalCode('dn20', 'DN100')).toBeLessThan(0);
    expect(compareNaturalCode('th-10', 'TH-2')).toBeGreaterThan(0);

    // Huge digit strings (> Number.MAX_SAFE_INTEGER = 9007199254740991)
    expect(
      compareNaturalCode(
        'SN-999999999999999999999999999991',
        'SN-999999999999999999999999999992',
      ),
    ).toBeLessThan(0);
    expect(
      compareNaturalCode(
        'SN-0099999999999999999999999999999',
        'SN-10000000000000000000000000000000',
      ),
    ).toBeLessThan(0);
  });

  it('applies Longest-Prefix Match so BAO-ONG beats BAO regardless of rule order', () => {
    const rules: MaterialSortOrderRule[] = [
      { prefix: 'BAO', label: 'Bảo ôn cuộn', sortOrder: 1, isActive: true },
      { prefix: 'TH', label: 'Thép', sortOrder: 2, isActive: true },
      { prefix: 'BAO-ONG', label: 'Bông ống', sortOrder: 3, isActive: true },
    ];

    const codes = ['BAO-ONG-25', 'TH-I200', 'BAO-CUON-50', 'BAO-ONG-100'];
    const sorted = sortByMaterialOrder(codes, rules, c => c);

    // Rank 1: BAO (BAO-CUON-50), Rank 2: TH (TH-I200), Rank 3: BAO-ONG (BAO-ONG-25, BAO-ONG-100)
    expect(sorted).toEqual(['BAO-CUON-50', 'TH-I200', 'BAO-ONG-25', 'BAO-ONG-100']);
  });

  it('matches case-insensitively and handles legacy codes without hyphens (PK0212)', () => {
    const rules: MaterialSortOrderRule[] = [
      { prefix: 'th', label: 'Thép', sortOrder: 1, isActive: true },
      { prefix: 'pk', label: 'Phụ kiện', sortOrder: 2, isActive: true },
    ];

    const codes = ['PK0212', 'pk0099', 'th-dn100', 'TH-DN20', 'PK-05'];
    const sorted = sortByMaterialOrder(codes, rules, c => c);

    // Run 0 of "PK0212" is "PK" (len 2) < run 0 of "PK-05" which is "PK-" (len 3)
    expect(sorted).toEqual(['TH-DN20', 'th-dn100', 'pk0099', 'PK0212', 'PK-05']);
  });

  it('moves PK below TH and BAO-ONG when rule sortOrder changes', () => {
    const rules: MaterialSortOrderRule[] = [
      { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
      { prefix: 'BAO-ONG', label: 'Bông ống', sortOrder: 2, isActive: true },
      { prefix: 'PK', label: 'Phụ kiện', sortOrder: 3, isActive: true },
    ];

    const codes = ['PK-CO90', 'PK0212', 'BAO-ONG-100', 'BAO-ONG-20', 'TH-10', 'TH-2'];
    const sorted = sortByMaterialOrder(codes, rules, c => c);

    expect(sorted).toEqual(['TH-2', 'TH-10', 'BAO-ONG-20', 'BAO-ONG-100', 'PK0212', 'PK-CO90']);
  });

  it('ignores inactive and blank-prefix rules', () => {
    const rules: MaterialSortOrderRule[] = [
      { prefix: 'PK', label: 'Phụ kiện', sortOrder: 1, isActive: false },
      { prefix: '   ', label: 'Trống', sortOrder: 2, isActive: true },
      { prefix: 'TH', label: 'Thép', sortOrder: 3, isActive: true },
    ];

    const codes = ['PK-01', 'AA-01', 'TH-01'];
    const sorted = sortByMaterialOrder(codes, rules, c => c);

    // TH matches active rule (rank 0); AA-01 and PK-01 are unmatched -> AA-01 < PK-01
    expect(sorted).toEqual(['TH-01', 'AA-01', 'PK-01']);
  });

  it('places unmatched materials after matched rules and non-material/blank rows at bottom preserving relative order', () => {
    const rules: MaterialSortOrderRule[] = [
      { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
    ];

    const comparator = createMaterialSortComparator(rules);
    expect(comparator('DV-01', 'DV-02', true, true)).toBe(0);
    expect(comparator('ZZ-01', 'DV-01', false, true)).toBeLessThan(0);

    const rows = [
      { id: 1, code: 'DV-02', nonMaterial: true },
      { id: 2, code: 'ZZ-10', nonMaterial: false },
      { id: 3, code: '', nonMaterial: false },
      { id: 4, code: 'TH-05', nonMaterial: false },
      { id: 5, code: 'DV-01', nonMaterial: true },
      { id: 6, code: 'ZZ-2', nonMaterial: false },
      { id: 7, code: null, nonMaterial: false },
    ];

    const sorted = sortByMaterialOrder(
      rows,
      rules,
      row => row.code,
      row => row.nonMaterial,
    );

    expect(sorted.map(r => r.id)).toEqual([4, 6, 2, 1, 3, 5, 7]);
  });
});
