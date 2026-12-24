import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stockService } from '../../services/stockService';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import ApiStockMatrixView from './ApiStockMatrixView';

vi.mock('../../services/stockService', () => ({
  stockService: {
    getMatrix: vi.fn(),
  },
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'u1', username: 'manager', role: 'Procurement_Lead' },
  }),
}));

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: vi.fn(() => true),
}));

const sampleRows = [
  {
    materialCode: 'VT-BULONG-M16',
    materialName: 'Bu lông neo M16',
    unit: 'Bộ',
    isActive: true,
    generalActualQty: 10,
    generalReservedQty: 0,
    generalAvailableQty: 10,
    weightedAverageUnitCost: 40_000,
    defectedQty: 0,
    factoryQty: 85,
    factoryLatestPrice: 42_500,
    factoryValue: 3_612_500,
    projects: [],
  },
  {
    materialCode: 'VT-CAP-CU95',
    materialName: 'Cáp đồng trần 95mm2',
    unit: 'Mét',
    isActive: true,
    generalActualQty: 200,
    generalReservedQty: 0,
    generalAvailableQty: 200,
    weightedAverageUnitCost: 185_000,
    defectedQty: 0,
    factoryQty: 0,
    factoryLatestPrice: 0,
    factoryValue: 0,
    projects: [],
  },
];

describe('ApiStockMatrixView Factory columns & filter', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    vi.mocked(useCanViewWmsPrices).mockReturnValue(true);
    vi.mocked(stockService.getMatrix).mockResolvedValue(sampleRows);

    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  async function renderView() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(ApiStockMatrixView)),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('renders Kho vật tư phụ, Đã xuất (dự án) and Giá nhập gần nhất (Kho VT phụ) columns and filters by factory stock', async () => {
    await renderView();

    expect(container.textContent).toContain('Kho vật tư phụ');
    expect(container.textContent).toContain('Đã xuất (dự án)');
    expect(container.textContent).toContain('Giá nhập gần nhất (Kho VT phụ)');
    expect(container.textContent).toContain('85');
    expect(container.textContent).toContain(formatCurrencyFull(42_500));
    expect(container.querySelectorAll('tbody tr').length).toBe(2);

    const filterSelect = container.querySelector('select[aria-label="Lọc theo dự án hoặc kho"]') as HTMLSelectElement;
    expect(filterSelect).not.toBeNull();
    expect(filterSelect.textContent).toContain('Chỉ còn tại Kho vật tư phụ');

    await act(async () => {
      filterSelect.value = 'factory';
      filterSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(container.querySelectorAll('tbody tr').length).toBe(1);
    expect(container.textContent).toContain('VT-BULONG-M16');
    expect(container.textContent).not.toContain('VT-CAP-CU95');
  });

  it('hides Giá nhập gần nhất (Kho VT phụ) when canViewPrices is false', async () => {
    vi.mocked(useCanViewWmsPrices).mockReturnValue(false);
    await renderView();

    expect(container.textContent).toContain('Kho vật tư phụ');
    expect(container.textContent).not.toContain('Giá nhập gần nhất (Kho VT phụ)');
    expect(container.textContent).not.toContain(formatCurrencyFull(42_500));
  });
});
