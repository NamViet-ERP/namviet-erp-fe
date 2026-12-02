import { describe, expect, it } from 'vitest';
import {
  foldVietnameseText,
  matchesVietnameseSearch,
  removeVietnameseTones,
} from './vietnamese';

describe('vietnamese text helpers', () => {
  it('removeVietnameseTones strips diacritics and maps đ/Đ while preserving case', () => {
    expect(removeVietnameseTones('Nguyễn Văn Đức')).toBe('Nguyen Van Duc');
    expect(removeVietnameseTones('ĐIỆN MÁY')).toBe('DIEN MAY');
    expect(removeVietnameseTones('đường ống thép')).toBe('duong ong thep');
  });

  it('foldVietnameseText normalizes nullish, whitespace, case, diacritics, and đ/Đ', () => {
    expect(foldVietnameseText(null)).toBe('');
    expect(foldVietnameseText(undefined)).toBe('');
    expect(foldVietnameseText('   ')).toBe('');
    expect(foldVietnameseText('  CÔNG TY   TNHH THÉP   THÀNH HÀ  ')).toBe(
      'cong ty tnhh thep thanh ha',
    );
    expect(foldVietnameseText('ĐIỆN MÁY')).toBe('dien may');
  });

  it('matchesVietnameseSearch matches case- and diacritic-insensitively across single and multi-word queries', () => {
    expect(matchesVietnameseSearch('', 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(true);
    expect(matchesVietnameseSearch('   ', 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(true);
    expect(matchesVietnameseSearch(null, 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(true);

    expect(matchesVietnameseSearch('thanh', 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(true);
    expect(matchesVietnameseSearch('Thanh', 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(true);
    expect(matchesVietnameseSearch('thep', 'Thép')).toBe(true);
    expect(matchesVietnameseSearch('dien', 'ĐIỆN MÁY')).toBe(true);
    expect(matchesVietnameseSearch('thép thành', 'Thép Hình Thành Công')).toBe(true);
    expect(matchesVietnameseSearch('thanh ha', 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(true);
    expect(
      matchesVietnameseSearch('VT-THEP thành', 'VT-THEP-001', 'Thép Hình Thành Công'),
    ).toBe(true);

    expect(matchesVietnameseSearch('xi mang', 'CÔNG TY TNHH THÉP THÀNH HÀ')).toBe(false);
    expect(matchesVietnameseSearch('dien', null, undefined, '')).toBe(false);
  });
});
