import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/apiClient';
import { purchasePriceBookService } from './purchasePriceBookService';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('purchasePriceBookService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests item detail via query parameter so codes with "/" are not split by routing', async () => {
    const code = 'BAO-KIEN-120 kg/m3-ROCKWOOL-600x50x1200';
    vi.mocked(apiClient.get).mockResolvedValueOnce({ item: { materialCode: code }, history: [] });

    await purchasePriceBookService.item(code);

    expect(apiClient.get).toHaveBeenCalledWith('/api/purchasing/price-book/item', { code });
  });

  it('preserves slash and diameter symbol in item code query parameter', async () => {
    const code = 'BAO-ONG-120 kg/m3-ROCKWOOL-Ø140x50x1000';
    vi.mocked(apiClient.get).mockResolvedValueOnce({ item: { materialCode: code }, history: [] });

    await purchasePriceBookService.item(code);

    expect(apiClient.get).toHaveBeenCalledWith('/api/purchasing/price-book/item', { code });
  });
});
