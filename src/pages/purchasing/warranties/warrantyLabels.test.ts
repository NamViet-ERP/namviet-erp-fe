import { describe, expect, it } from 'vitest';
import {
  CLAIM_STATUS_OPTIONS,
  RESOLUTION_OPTIONS,
  WARRANTY_STATUS_OPTIONS,
  claimStatusLabel,
  formatWarrantyCountdown,
  isWarrantyExpiringSoon,
  resolutionLabel,
  statusTone,
} from './warrantyLabels';

describe('warrantyLabels Phase 1 & Phase 2 helpers', () => {
  it('exposes expiring_soon, in_progress, and resolution options', () => {
    expect(WARRANTY_STATUS_OPTIONS.some(o => o.value === 'expiring_soon')).toBe(true);
    expect(CLAIM_STATUS_OPTIONS.some(o => o.value === 'in_progress')).toBe(true);
    expect(claimStatusLabel('in_progress')).toBe('NCC đang xử lý');
    expect(statusTone('in_progress')).toBe('info');
    expect(statusTone('expiring_soon')).toBe('warn');
    expect(RESOLUTION_OPTIONS.map(o => o.value)).toEqual(['repair', 'replace', 'refund', 'reject']);
    expect(resolutionLabel('replace')).toBe('Đổi mới');
  });

  it('formats countdown from daysRemaining accurately', () => {
    expect(formatWarrantyCountdown('2027-06-01', 120, 'active')).toEqual({
      text: 'Còn 120 ngày',
      tone: 'ok',
      days: 120,
    });
    expect(formatWarrantyCountdown('2026-12-20', 16, 'active')).toEqual({
      text: 'Sắp hết hạn · còn 16 ngày',
      tone: 'warn',
      days: 16,
    });
    expect(formatWarrantyCountdown('2026-11-01', -12, 'expired')).toEqual({
      text: 'Quá hạn 12 ngày',
      tone: 'danger',
      days: -12,
    });
    expect(formatWarrantyCountdown(null, null, 'pending_anchor')).toBeNull();
    expect(formatWarrantyCountdown('2027-01-01', 10, 'void')).toBeNull();
  });

  it('detects expiring soon lots from backend flag or daysRemaining', () => {
    expect(isWarrantyExpiringSoon({ status: 'active', isExpiringSoon: true })).toBe(true);
    expect(isWarrantyExpiringSoon({ status: 'active', daysRemaining: 15 })).toBe(true);
    expect(isWarrantyExpiringSoon({ status: 'active', daysRemaining: 45 })).toBe(false);
    expect(isWarrantyExpiringSoon({ status: 'expired', daysRemaining: -5 })).toBe(false);
  });
});
