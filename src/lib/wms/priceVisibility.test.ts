import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../constants/systemUsers', () => ({
  getSessionUser: vi.fn(),
}));

import { getSessionUser } from '../../constants/systemUsers';
import { canViewWmsPrices } from './priceVisibility';

describe('canViewWmsPrices', () => {
  beforeEach(() => {
    vi.mocked(getSessionUser).mockReturnValue(undefined);
  });

  it('allows admin', () => {
    expect(canViewWmsPrices(['wms.prices.view'], 'admin')).toBe(true);
    expect(canViewWmsPrices([], 'admin')).toBe(true);
  });

  it('obeys wms.prices.view dynamically for storekeeper and warehouse_keeper', () => {
    expect(canViewWmsPrices(['wms.prices.view'], 'storekeeper')).toBe(true);
    expect(canViewWmsPrices([], 'storekeeper')).toBe(false);
    expect(canViewWmsPrices(['wms.prices.view'], 'warehouse_keeper')).toBe(true);
    expect(canViewWmsPrices([], 'warehouse_keeper')).toBe(false);
  });

  it('obeys wms.prices.view for standard and custom roles', () => {
    expect(canViewWmsPrices(['wms.prices.view'], 'procurement')).toBe(true);
    expect(canViewWmsPrices([], 'procurement')).toBe(false);
    expect(canViewWmsPrices(['wms.prices.view'], 'custom_cost_auditor')).toBe(true);
    expect(canViewWmsPrices(['wms.stock.view:all'], 'custom_cost_auditor')).toBe(false);
  });
});
