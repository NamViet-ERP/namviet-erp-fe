import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { suppliersMenu } from '../../constants/sidebarMenus';
import { groupPermissionCatalog } from '../../lib/permissions/groupPermissionCatalog';
import { getRequiredPermissionsForPath } from '../../lib/routePermissions';
import { categoriesService } from '../../services/categoriesService';
import { materialSortOrderService } from '../../services/materialSortOrderService';
import { materialsService } from '../../services/materialsService';
import { materialUnitsService } from '../../services/materialUnitsService';
import {
  supplierPriceBookService,
  type SupplierPriceBookListResponseDto,
} from '../../services/supplierPriceBookService';
import { suppliersService } from '../../services/suppliersService';
import SupplierPriceCreateModal from './priceBook/SupplierPriceCreateModal';
import SupplierPriceBookPage from './SupplierPriceBookPage';

const mockPermissions = new Set<string>([
  'purchasing.supplier_price_book.view',
  'purchasing.supplier_price_book.create',
  'purchasing.supplier_price_book.approve',
]);

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    permissions: [...mockPermissions],
    has: (perm: string) => mockPermissions.has(perm),
    hasAny: (reqs: string | string[]) => (Array.isArray(reqs) ? reqs : [reqs]).some(r => mockPermissions.has(r)),
    hasAll: (reqs: string | string[]) => (Array.isArray(reqs) ? reqs : [reqs]).every(r => mockPermissions.has(r)),
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

vi.mock('../../services/supplierPriceBookService', async () => {
  const actual = await vi.importActual<typeof import('../../services/supplierPriceBookService')>(
    '../../services/supplierPriceBookService',
  );
  return {
    ...actual,
    supplierPriceBookService: {
      ...actual.supplierPriceBookService,
      list: vi.fn(),
      history: vi.fn(),
      getLatestPurchase: vi.fn(),
      update: vi.fn(),
      approve: vi.fn(),
      reject: vi.fn(),
      deactivate: vi.fn(),
      remove: vi.fn(),
      exportExcel: vi.fn(),
      getSettings: vi.fn(),
      clearAll: vi.fn(),
      uploadImage: vi.fn(),
    },
  };
});

vi.mock('../../services/materialUnitsService', () => ({
  materialUnitsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/suppliersService', () => ({
  suppliersService: {
    list: vi.fn(),
  },
  findSupplierByName: vi.fn(),
}));

vi.mock('../../services/materialsService', () => ({
  materialsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/categoriesService', () => ({
  categoriesService: {
    getTree: vi.fn(),
  },
}));

vi.mock('../../services/materialSortOrderService', () => ({
  materialSortOrderService: {
    get: vi.fn(),
  },
}));

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
    await Promise.resolve();
  });
}

function makeListResponse(overrides: Partial<SupplierPriceBookListResponseDto> = {}): SupplierPriceBookListResponseDto {
  return {
    items: [
      {
        id: 'price-1',
        materialCode: 'THEP-I200',
        materialName: 'Thép hình I200x100x5.5x8',
        supplierId: 10,
        supplierName: 'Công ty TNHH Thép Hòa Phát',
        unit: 'Cây',
        kgPerUnit: 25,
        unitPrice: 500000,
        currency: 'VND',
        vatIncluded: false,
        vatRate: null,
        minQty: 10,
        leadTimeDays: 5,
        validFrom: '2026-12-01',
        validTo: '2027-03-31',
        status: 'Active',
        source: 'Manual',
        note: null,
        rejectReason: null,
        priceDeviationReason: null,
        createdById: 'u-1',
        createdByName: 'Nguyễn Văn A',
        approvedById: 'u-2',
        approvedByName: 'Trần Thị B',
        approvedAt: '2026-12-01T10:00:00Z',
        createdAt: '2026-12-01T08:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 'price-2',
        materialCode: 'ONG-D60',
        materialName: 'Ống thép mạ kẽm D60',
        supplierId: null,
        supplierName: null,
        unit: 'Cây',
        kgPerUnit: null,
        unitPrice: 240000,
        currency: 'VND',
        vatIncluded: false,
        vatRate: null,
        minQty: null,
        leadTimeDays: null,
        validFrom: '2026-12-10',
        validTo: null,
        status: 'Pending',
        source: 'Excel',
        note: 'Báo giá tháng 12',
        rejectReason: null,
        priceDeviationReason: null,
        createdById: 'u-1',
        createdByName: 'Nguyễn Văn A',
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        createdAt: '2026-12-10T08:00:00Z',
        updatedAt: '2026-12-10T08:00:00Z',
      },
    ],
    summary: {
      total: 2,
      active: 1,
      pending: 1,
      rejected: 0,
      superseded: 0,
      expired: 0,
    },
    ...overrides,
  };
}

describe('SupplierPriceBookPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    mockPermissions.clear();
    mockPermissions.add('purchasing.supplier_price_book.view');
    mockPermissions.add('purchasing.supplier_price_book.create');
    mockPermissions.add('purchasing.supplier_price_book.approve');

    vi.mocked(suppliersService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 500, totalPages: 1 });
    vi.mocked(materialsService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 500, totalPages: 1 });
    vi.mocked(materialUnitsService.list).mockResolvedValue([
      { id: 1, name: 'Cây', isActive: true, sortOrder: 1 } as never,
      { id: 2, name: 'Kg', isActive: true, sortOrder: 2 } as never,
    ]);
    vi.mocked(categoriesService.getTree).mockResolvedValue([]);
    vi.mocked(materialSortOrderService.get).mockResolvedValue({
      rules: [],
      updatedAt: null,
      updatedBy: null,
    });
    vi.mocked(supplierPriceBookService.history).mockResolvedValue([]);
    vi.mocked(supplierPriceBookService.list).mockResolvedValue(makeListResponse());
    vi.mocked(supplierPriceBookService.getLatestPurchase).mockResolvedValue({
      found: false,
      unitPrice: null,
      supplierId: null,
      supplierName: null,
      unit: null,
      kgPerUnit: null,
      purchaseDate: null,
      referenceCode: null,
      sourceKind: null,
    });
    vi.mocked(supplierPriceBookService.approve).mockResolvedValue(makeListResponse().items[1]);
    vi.mocked(supplierPriceBookService.deactivate).mockResolvedValue(makeListResponse().items[0]);
    vi.mocked(supplierPriceBookService.update).mockResolvedValue(makeListResponse().items[0]);
    vi.mocked(supplierPriceBookService.exportExcel).mockResolvedValue(true);
    vi.mocked(supplierPriceBookService.getSettings).mockResolvedValue({
      deviationThresholdPercent: 30,
      expiringSoonDays: 15,
      requireDeviationReason: true,
      blockExpiredOnPo: false,
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  function renderPage(initialPath = '/suppliers/price-book') {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            { initialEntries: [initialPath] },
            createElement(SupplierPriceBookPage),
          ),
        ),
      );
    });
  }

  it('renders KPI strip, table rows with /kg conversion, Ghi chú column, and Tham chiếu chung fallback', async () => {
    await renderPage();
    await flush();

    const text = container.textContent ?? '';
    expect(text).toContain('Sổ giá Nhà cung cấp');
    expect(text).toContain('Đang hiệu lực');
    expect(text).toContain('Chờ duyệt');
    expect(text).toContain('THEP-I200');
    expect(text).toContain('Công ty TNHH Thép Hòa Phát');
    expect(text).toContain('20.000 đ/kg');
    expect(text).toContain('ONG-D60');
    expect(text).toContain('Tham chiếu chung');
    expect(text).toContain('Báo giá tháng 12');

    const headers = [...container.querySelectorAll('thead th')].map(th => th.textContent?.trim());
    expect(headers).toContain('Ghi chú');
    expect(headers).toContain('Tác vụ');
    expect(headers).not.toContain('Nguồn');
    expect(headers).not.toContain('Thao tác');
  });

  it('renders clean EmptyState when API returns empty array', async () => {
    vi.mocked(supplierPriceBookService.list).mockResolvedValueOnce(
      makeListResponse({
        items: [],
        summary: { total: 0, active: 0, pending: 0, rejected: 0, superseded: 0, expired: 0 },
      }),
    );

    await renderPage();
    await flush();

    expect(container.textContent).toContain('Chưa có dữ liệu Sổ giá Nhà cung cấp.');
  });

  it('hides create/import/approve actions when user only has view permission', async () => {
    mockPermissions.delete('purchasing.supplier_price_book.create');
    mockPermissions.delete('purchasing.supplier_price_book.approve');

    await renderPage();
    await flush();

    const buttonLabels = [...container.querySelectorAll('button')].map(b => b.textContent?.trim() ?? '');
    expect(buttonLabels.some(l => l.includes('Thêm giá NCC'))).toBe(false);
    expect(buttonLabels.some(l => l === 'Import Excel')).toBe(false);
    expect(buttonLabels.some(l => l === 'Duyệt')).toBe(false);
    expect(buttonLabels.some(l => l === 'Từ chối')).toBe(false);
    expect(buttonLabels.some(l => l === 'Sửa')).toBe(false);
    expect(buttonLabels.some(l => l === 'Ngừng hiệu lực')).toBe(false);
    expect(buttonLabels.some(l => l === 'Xuất Excel')).toBe(true);
  });

  it('calls exportExcel when clicking Xuất Excel', async () => {
    await renderPage();
    await flush();

    const exportBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Xuất Excel',
    );
    expect(exportBtn).toBeDefined();

    await act(async () => {
      exportBtn!.click();
    });
    await flush();

    expect(supplierPriceBookService.exportExcel).toHaveBeenCalledTimes(1);
  });

  it('shows Sắp hết hạn badge on Active row within expiringSoonDays and supports deactivate confirmation via Tác vụ dropdown', async () => {
    const today = new Date();
    const in5Days = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5);
    const yyyy = in5Days.getFullYear();
    const mm = String(in5Days.getMonth() + 1).padStart(2, '0');
    const dd = String(in5Days.getDate()).padStart(2, '0');
    const soonDate = `${yyyy}-${mm}-${dd}`;

    const resp = makeListResponse();
    resp.items[0].validTo = soonDate;
    vi.mocked(supplierPriceBookService.list).mockResolvedValueOnce(resp);

    await renderPage();
    await flush();

    expect(container.textContent).toContain('Sắp hết hạn');

    const actionTriggers = [...container.querySelectorAll('button.nv-dropdown__trigger')];
    expect(actionTriggers.length).toBe(2);

    await act(async () => {
      (actionTriggers[0] as HTMLButtonElement).click();
    });
    await flush();

    const deactivateMenuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      b => b.textContent?.trim() === 'Ngừng hiệu lực',
    ) as HTMLButtonElement | undefined;
    expect(deactivateMenuItem).toBeDefined();

    await act(async () => {
      deactivateMenuItem!.click();
    });
    await flush();

    expect(document.body.textContent).toContain('Ngừng hiệu lực đơn giá?');

    const confirmBtn = [...document.body.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Ngừng hiệu lực',
    );
    expect(confirmBtn).toBeDefined();

    await act(async () => {
      confirmBtn!.click();
    });
    await flush();

    expect(supplierPriceBookService.deactivate).toHaveBeenCalledWith('price-1');
  });

  it('opens edit modal on Active row via Tác vụ dropdown with unitPrice read-only and saves changes', async () => {
    await renderPage();
    await flush();

    const actionTriggers = [...container.querySelectorAll('button.nv-dropdown__trigger')];
    expect(actionTriggers.length).toBe(2);

    await act(async () => {
      (actionTriggers[0] as HTMLButtonElement).click();
    });
    await flush();

    const editMenuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      b => b.textContent?.trim() === 'Sửa',
    ) as HTMLButtonElement | undefined;
    expect(editMenuItem).toBeDefined();

    await act(async () => {
      editMenuItem!.click();
    });
    await flush();

    expect(document.body.textContent).toContain('Cập nhật đơn giá NCC (Đang hiệu lực)');
    expect(document.body.textContent).toContain('Đơn giá đang hiệu lực không thể sửa trực tiếp');
    expect(document.body.textContent).not.toContain('Số lượng tối thiểu (MOQ)');
    expect(document.body.textContent).not.toContain('Thời gian giao hàng');

    const saveBtn = [...document.body.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Lưu thay đổi',
    );
    expect(saveBtn).toBeDefined();

    const form = document.body.querySelector('#supplier-price-create-form') as HTMLFormElement | null;
    expect(form).not.toBeNull();
    await act(async () => {
      form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(supplierPriceBookService.update).toHaveBeenCalledWith('price-1', expect.objectContaining({
      supplierId: 10,
      unit: 'Cây',
      kgPerUnit: 25,
      unitPrice: 500000,
      currency: 'VND',
      validFrom: '2026-12-01',
      validTo: '2027-03-31',
      imageUrl: null,
    }));
  });

  it('calls approve endpoint when clicking Duyệt on a Pending row via Tác vụ dropdown', async () => {
    await renderPage();
    await flush();

    const actionTriggers = [...container.querySelectorAll('button.nv-dropdown__trigger')];
    // Row 0 is ONG-D60 (Tham chiếu chung sorts after Thép Hòa Phát in by-supplier) -> Row 1 is Pending
    await act(async () => {
      (actionTriggers[1] as HTMLButtonElement).click();
    });
    await flush();

    const approveMenuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      b => b.textContent?.trim() === 'Duyệt',
    ) as HTMLButtonElement | undefined;
    expect(approveMenuItem).toBeDefined();

    await act(async () => {
      approveMenuItem!.click();
    });
    await flush();

    expect(supplierPriceBookService.approve).toHaveBeenCalledWith('price-2');
  });

  it('opens Detail & History modal when clicking a table row', async () => {
    await renderPage();
    await flush();

    const rows = [...container.querySelectorAll('tbody tr')];
    expect(rows.length).toBe(2);

    await act(async () => {
      (rows[0] as HTMLTableRowElement).click();
    });
    await flush();

    expect(document.body.textContent).toContain('Chi tiết đơn giá · THEP-I200');
    expect(document.body.textContent).toContain('Nguồn');
    expect(document.body.textContent).toContain('Nhập tay');
    expect(document.body.textContent).toContain('Lịch sử thay đổi giá');
  });

  it('configures routePermissions, sidebarMenus, and groupPermissionCatalog for supplier_price_book', () => {
    expect(getRequiredPermissionsForPath('/suppliers/price-book')).toEqual([
      'purchasing.supplier_price_book.view',
    ]);
    expect(suppliersMenu.some(item => item.path === '/suppliers/price-book')).toBe(true);

    const grouped = groupPermissionCatalog([
      {
        key: 'purchasing.supplier_price_book.view',
        module: 'Purchasing',
        resource: 'SupplierPriceBook',
        label: 'Xem Sổ giá NCC',
      },
      {
        key: 'purchasing.supplier_price_book.create',
        module: 'Purchasing',
        resource: 'SupplierPriceBook',
        label: 'Tạo/Import Sổ giá NCC',
      },
      {
        key: 'purchasing.supplier_price_book.approve',
        module: 'Purchasing',
        resource: 'SupplierPriceBook',
        label: 'Duyệt Sổ giá NCC',
      },
    ]);

    const suppliersGroup = grouped.find(g => g.module === 'Suppliers');
    expect(suppliersGroup).toBeDefined();
    expect(suppliersGroup?.resources.some(r => r.resource === 'SupplierPriceBook')).toBe(true);
  });

  it('auto-fills unitPrice, kgPerUnit, and supplier from latest purchase suggestion in create mode', async () => {
    vi.mocked(supplierPriceBookService.getLatestPurchase).mockResolvedValue({
      found: true,
      unitPrice: 515000,
      supplierId: 10,
      supplierName: 'Công ty TNHH Thép Hòa Phát',
      unit: 'Cây',
      kgPerUnit: 25,
      purchaseDate: '2026-12-05',
      referenceCode: 'PO-2026-088',
      sourceKind: 'PurchaseOrder',
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(SupplierPriceCreateModal, {
            isOpen: true,
            onClose: vi.fn(),
            canApprove: true,
            materials: [
              {
                id: 1,
                materialCode: 'THEP-I200',
                materialName: 'Thép hình I200',
                unit: 'Cây',
                categoryId: 1,
                categoryName: 'Thép',
                isActive: true,
              } as never,
            ],
            suppliers: [
              {
                id: 10,
                supplierCode: 'NCC-HP',
                supplierName: 'Công ty TNHH Thép Hòa Phát',
                isActive: true,
              } as never,
            ],
          }),
        ),
      );
    });
    await flush();

    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 500,
      height: 400,
      top: 0,
      left: 0,
      right: 500,
      bottom: 400,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Select material via MaterialAutocomplete input
    const matInput = document.body.querySelector('input[placeholder="Tìm mã hoặc tên vật tư…"]') as HTMLInputElement | null;
    expect(matInput).not.toBeNull();

    await act(async () => {
      matInput!.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(matInput, 'THEP-I200');
      matInput!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    const optionBtn = [...document.body.querySelectorAll('[role="option"]')].find(
      b => b.textContent?.includes('THEP-I200'),
    );
    expect(optionBtn).toBeDefined();

    await act(async () => {
      optionBtn!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await flush();

    expect(supplierPriceBookService.getLatestPurchase).toHaveBeenCalledWith('THEP-I200', null);

    const banner = document.body.querySelector('[data-testid="latest-purchase-suggestion-banner"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Đã gợi ý theo lần mua gần nhất:');
    expect(banner?.textContent).toContain('515.000 đ');

    const priceInput = document.body.querySelector('input[aria-label="Đơn giá chưa VAT"]') as HTMLInputElement | null;
    expect(priceInput?.value).toContain('515');

    const supplierInput = document.body.querySelector('input[placeholder="Chọn NCC hoặc để trống…"]') as HTMLInputElement | null;
    expect(supplierInput?.value).toBe('Công ty TNHH Thép Hòa Phát');
    rectSpy.mockRestore();
  });

  it('does not overwrite existing unitPrice and allows applying suggestion via button', async () => {
    vi.mocked(supplierPriceBookService.getLatestPurchase).mockResolvedValue({
      found: true,
      unitPrice: 515000,
      supplierId: 10,
      supplierName: 'Công ty TNHH Thép Hòa Phát',
      unit: 'Cây',
      kgPerUnit: 25,
      purchaseDate: null,
      referenceCode: null,
      sourceKind: null,
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(SupplierPriceCreateModal, {
            isOpen: true,
            onClose: vi.fn(),
            canApprove: true,
            materials: [
              {
                id: 1,
                materialCode: 'THEP-I200',
                materialName: 'Thép hình I200',
                unit: 'Cây',
                categoryId: 1,
                categoryName: 'Thép',
                isActive: true,
              } as never,
            ],
            suppliers: [
              {
                id: 10,
                supplierCode: 'NCC-HP',
                supplierName: 'Công ty TNHH Thép Hòa Phát',
                isActive: true,
              } as never,
            ],
          }),
        ),
      );
    });
    await flush();

    // User types a unitPrice first before picking material
    const priceInput = document.body.querySelector('input[aria-label="Đơn giá chưa VAT"]') as HTMLInputElement | null;
    expect(priceInput).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(priceInput, '480000');
      priceInput!.dispatchEvent(new Event('input', { bubbles: true }));
      priceInput!.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();

    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 500,
      height: 400,
      top: 0,
      left: 0,
      right: 500,
      bottom: 400,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Now pick material
    const matInput = document.body.querySelector('input[placeholder="Tìm mã hoặc tên vật tư…"]') as HTMLInputElement | null;
    expect(matInput).not.toBeNull();
    await act(async () => {
      matInput!.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(matInput, 'THEP-I200');
      matInput!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    const optionBtn = [...document.body.querySelectorAll('[role="option"]')].find(
      b => b.textContent?.includes('THEP-I200'),
    );
    expect(optionBtn).toBeDefined();
    await act(async () => {
      optionBtn!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await flush();

    // Existing price is preserved
    expect(priceInput?.value).toContain('480');
    const applyBtn = [...document.body.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Áp dụng gợi ý',
    );
    expect(applyBtn).toBeDefined();

    await act(async () => {
      applyBtn!.click();
    });
    await flush();

    expect(priceInput?.value).toContain('515');
    rectSpy.mockRestore();
  });

  it('sorts supplier price entries by global material prefix rules and natural code order', async () => {
    vi.mocked(materialSortOrderService.get).mockResolvedValueOnce({
      rules: [
        { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
        { prefix: 'BAO-ONG', label: 'Bông ống', sortOrder: 2, isActive: true },
        { prefix: 'PK', label: 'Phụ kiện', sortOrder: 3, isActive: true },
      ],
      updatedAt: null,
      updatedBy: null,
    });

    const base = makeListResponse().items[0];
    vi.mocked(supplierPriceBookService.list).mockResolvedValueOnce(
      makeListResponse({
        items: [
          { ...base, id: 'p-pk', materialCode: 'PK0212', materialName: 'Co hàn', supplierName: 'NCC A' },
          { ...base, id: 'p-dn100', materialCode: 'BAO-ONG-DN100', materialName: 'Bông ống DN100', supplierName: 'NCC A' },
          { ...base, id: 'p-dn20', materialCode: 'BAO-ONG-DN20', materialName: 'Bông ống DN20', supplierName: 'NCC A' },
          { ...base, id: 'p-th', materialCode: 'TH-I200', materialName: 'Thép I200', supplierName: 'NCC A' },
        ],
      }),
    );

    await renderPage();
    await flush();

    const byMaterialTab = [...container.querySelectorAll('[role="tab"]')].find(t =>
      t.textContent?.includes('Theo Vật tư'),
    ) as HTMLButtonElement | undefined;
    expect(byMaterialTab).toBeDefined();

    await act(async () => {
      byMaterialTab!.click();
    });
    await flush();

    const renderedCodes = [...container.querySelectorAll('tbody tr td:first-child .font-mono')].map(
      el => el.textContent?.trim(),
    );
    expect(renderedCodes).toEqual(['TH-I200', 'BAO-ONG-DN20', 'BAO-ONG-DN100', 'PK0212']);
  });
});
