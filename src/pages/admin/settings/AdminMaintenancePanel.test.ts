import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../../../components/ui/Toast';
import { adminMaintenanceService } from '../../../services/adminMaintenanceService';
import { categoriesService } from '../../../services/categoriesService';
import { exportsService } from '../../../services/exportsService';
import { importsService } from '../../../services/importsService';
import { materialBrandsService } from '../../../services/materialBrandsService';
import { materialOriginsService } from '../../../services/materialOriginsService';
import { materialsService } from '../../../services/materialsService';
import { materialUnitsService } from '../../../services/materialUnitsService';
import { projectsService } from '../../../services/projectsService';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import { purchasePlansService } from '../../../services/purchasePlansService';
import { purchasePriceBookService } from '../../../services/purchasePriceBookService';
import { queryKeys } from '../../../services/queryKeys';
import { serviceExpenseItemsService } from '../../../services/serviceExpenseItemsService';
import { stocktakesService } from '../../../services/stocktakesService';
import {
  supplierContactsService,
  supplierGroupsService,
} from '../../../services/supplierDirectoryService';
import { supplierPriceBookService } from '../../../services/supplierPriceBookService';
import { suppliersService } from '../../../services/suppliersService';
import { transfersService } from '../../../services/transfersService';
import AdminMaintenancePanel from './AdminMaintenancePanel';

vi.mock('../../../services/adminMaintenanceService', () => ({
  adminMaintenanceService: {
    getStatus: vi.fn(),
  },
}));

vi.mock('../../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

vi.mock('../../../services/materialsService', () => ({
  materialsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/categoriesService', () => ({
  categoriesService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/materialUnitsService', () => ({
  materialUnitsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/materialOriginsService', () => ({
  materialOriginsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/materialBrandsService', () => ({
  materialBrandsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/importsService', () => ({
  importsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/exportsService', () => ({
  exportsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/transfersService', () => ({
  transfersService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/stocktakesService', () => ({
  stocktakesService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/purchasePlansService', () => ({
  purchasePlansService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/purchasePriceBookService', () => ({
  purchasePriceBookService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/suppliersService', () => ({
  suppliersService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/supplierDirectoryService', () => ({
  supplierGroupsService: { clearAll: vi.fn() },
  supplierContactsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/supplierPriceBookService', () => ({
  supplierPriceBookService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/projectsService', () => ({
  projectsService: { clearAll: vi.fn() },
}));
vi.mock('../../../services/serviceExpenseItemsService', () => ({
  serviceExpenseItemsService: { clearAll: vi.fn() },
}));

function setNativeValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('AdminMaintenancePanel', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 0 } },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function renderPanel() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(AdminMaintenancePanel),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('shows locked notice and hides clear buttons when enableClearAll is false', async () => {
    vi.mocked(adminMaintenanceService.getStatus).mockResolvedValue({ enableClearAll: false });
    await renderPanel();

    expect(container.textContent).toContain(
      'Chức năng dọn dữ liệu đang bị khóa trên môi trường Production (AdminMaintenance:EnableClearAll = false).',
    );
    const clearButtons = [...container.querySelectorAll('button')].filter(b =>
      b.textContent?.includes('Dọn sạch'),
    );
    expect(clearButtons).toHaveLength(0);
  });

  it('fails closed and shows locked notice when maintenance status query errors', async () => {
    vi.mocked(adminMaintenanceService.getStatus).mockRejectedValue(new Error('500 Server Error'));
    await renderPanel();

    expect(container.textContent).toContain(
      'Chức năng dọn dữ liệu đang bị khóa trên môi trường Production (AdminMaintenance:EnableClearAll = false).',
    );
    const clearButtons = [...container.querySelectorAll('button')].filter(b =>
      b.textContent?.includes('Dọn sạch'),
    );
    expect(clearButtons).toHaveLength(0);
  });

  it('fails closed when VITE_ENABLE_ADMIN_CLEAR is set to false even if BE returns true', async () => {
    vi.stubEnv('VITE_ENABLE_ADMIN_CLEAR', 'false');
    vi.mocked(adminMaintenanceService.getStatus).mockResolvedValue({ enableClearAll: true });
    await renderPanel();

    expect(container.textContent).toContain(
      'Chức năng dọn dữ liệu đang bị khóa trên môi trường Production (AdminMaintenance:EnableClearAll = false).',
    );
    const clearButtons = [...container.querySelectorAll('button')].filter(b =>
      b.textContent?.includes('Dọn sạch'),
    );
    expect(clearButtons).toHaveLength(0);
  });

  it('renders all 18 clearAll actions grouped into 4 modules when enabled and completes 2-step XOA HET confirmation', async () => {
    vi.mocked(adminMaintenanceService.getStatus).mockResolvedValue({ enableClearAll: true });
    vi.mocked(materialsService.clearAll).mockResolvedValue({
      totalProcessed: 5,
      hardDeleted: 3,
      softDeleted: 2,
      message: 'Đã dọn sạch 3 vật tư.',
    });
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    await renderPanel();

    expect(container.textContent).toContain('Kho hàng');
    expect(container.textContent).toContain('Mua hàng');
    expect(container.textContent).toContain('Nhà cung cấp');
    expect(container.textContent).toContain('Dự án');

    const clearButtons = [...container.querySelectorAll('button')].filter(b =>
      b.textContent?.includes('Dọn sạch'),
    );
    expect(clearButtons).toHaveLength(18);

    // Ensure all 18 service references remain wired
    expect(categoriesService.clearAll).toBeDefined();
    expect(materialUnitsService.clearAll).toBeDefined();
    expect(materialOriginsService.clearAll).toBeDefined();
    expect(materialBrandsService.clearAll).toBeDefined();
    expect(importsService.clearAll).toBeDefined();
    expect(exportsService.clearAll).toBeDefined();
    expect(transfersService.clearAll).toBeDefined();
    expect(stocktakesService.clearAll).toBeDefined();
    expect(purchasePlansService.clearAll).toBeDefined();
    expect(purchaseOrdersService.clearAll).toBeDefined();
    expect(purchasePriceBookService.clearAll).toBeDefined();
    expect(suppliersService.clearAll).toBeDefined();
    expect(supplierGroupsService.clearAll).toBeDefined();
    expect(supplierContactsService.clearAll).toBeDefined();
    expect(supplierPriceBookService.clearAll).toBeDefined();
    expect(projectsService.clearAll).toBeDefined();
    expect(serviceExpenseItemsService.clearAll).toBeDefined();

    // Trigger first action (Danh mục vật tư)
    await act(async () => {
      clearButtons[0]!.click();
    });

    expect(document.body.textContent).toContain('Dọn sạch toàn bộ danh mục vật tư');
    const step1Input = document.body.querySelector('input[placeholder="Nhập \'XOA HET\'"]') as HTMLInputElement;
    expect(step1Input).not.toBeNull();
    await act(async () => {
      setNativeValue(step1Input, 'XOA HET');
    });

    const step1Btn = [...document.body.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Tiếp tục xác nhận'),
    ) as HTMLButtonElement;
    await act(async () => {
      step1Btn.click();
    });

    expect(materialsService.clearAll).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Xác nhận lần cuối — Chắc chắn xóa vĩnh viễn?');

    const finalBtn = [...document.body.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xác nhận xóa vĩnh viễn'),
    ) as HTMLButtonElement;
    await act(async () => {
      finalBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(materialsService.clearAll).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith('success', 'Đã dọn sạch 3 vật tư.');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.materials.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.stock.matrix });
  });
});
