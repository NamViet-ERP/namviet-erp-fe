import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serviceExpenseItemsService } from '../../services/serviceExpenseItemsService';
import type { ServiceExpenseItemApiDto } from '../../types/api/serviceExpenseItem';
import ServicesExpensesPage from './ServicesExpensesPage';

vi.mock('../../services/serviceExpenseItemsService', () => ({
  serviceExpenseItemsService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    toggleActive: vi.fn(),
    delete: vi.fn(),
    downloadImportTemplate: vi.fn(),
    exportExcel: vi.fn(),
    parseImportFile: vi.fn(),
    importBatch: vi.fn(),
  },
}));

vi.mock('../../hooks/useMaterialUnits', () => ({
  useMaterialUnits: () => ({
    data: [
      { id: 1, name: 'Công', description: null, isActive: true, sortOrder: 1 },
      { id: 2, name: 'Ca', description: null, isActive: true, sortOrder: 2 },
      { id: 3, name: 'Chuyến', description: null, isActive: true, sortOrder: 3 },
      { id: 4, name: 'Gói', description: null, isActive: true, sortOrder: 4 },
      { id: 5, name: 'Tháng', description: null, isActive: true, sortOrder: 5 },
    ],
    isLoading: false,
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const mockItems: ServiceExpenseItemApiDto[] = [
  {
    id: 1,
    code: 'DV-VC-01',
    name: 'Chi phí cẩu tháp, vận chuyển vật tư',
    type: 'service',
    unit: 'Chuyến',
    referencePrice: 3500000,
    description: 'Xe cẩu 25 tấn phục vụ nâng lắp silo',
    isActive: true,
    sortOrder: 1,
    createdAt: '2026-11-16T00:00:00Z',
    updatedAt: '2026-11-16T00:00:00Z',
  },
  {
    id: 2,
    code: 'CP-TK-01',
    name: 'Chi phí tiếp khách & đối tác EPC',
    type: 'expense',
    unit: 'Gói',
    referencePrice: 5000000,
    description: 'Tiếp khách định kỳ nghiệm thu mốc dự án',
    isActive: false,
    sortOrder: 2,
    createdAt: '2026-11-16T00:00:00Z',
    updatedAt: '2026-11-16T00:00:00Z',
  },
];

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  vi.mocked(serviceExpenseItemsService.list).mockResolvedValue({
    items: mockItems,
    total: mockItems.length,
    page: 1,
    pageSize: 15,
    totalPages: 1,
  });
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

async function flushQueries() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 50));
  });
}

async function renderPage() {
  await act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, null, createElement(ServicesExpensesPage)),
      ),
    );
  });
  await flushQueries();
}

describe('ServicesExpensesPage Standard Layout & Actions', () => {
  it('renders SectionCard with Mayzer navy header and unified toolbar', async () => {
    await renderPage();

    expect(container.querySelector('.erp-page-shell--list')).not.toBeNull();
    expect(container.querySelector('.page-container')).toBeNull();

    // Check board head
    const boardHead = container.querySelector('.mat-catalog-board__head');
    expect(boardHead).not.toBeNull();
    expect(boardHead?.textContent).toContain('Danh sách dịch vụ & chi phí dự án');

    // Check toolbar
    const toolbar = container.querySelector('.mat-catalog__toolbar');
    expect(toolbar).not.toBeNull();

    // Check SearchBar inside toolbar
    const searchInput = toolbar?.querySelector('input[type="search"], input[type="text"]');
    expect(searchInput).not.toBeNull();

    // Check segmented pill switcher
    const pillSwitcher = toolbar?.querySelector('[role="group"][aria-label="Lọc theo phân loại"]');
    expect(pillSwitcher).not.toBeNull();
    expect(pillSwitcher?.textContent).toContain('Tất cả');
    expect(pillSwitcher?.textContent).toContain('Dịch vụ');
    expect(pillSwitcher?.textContent).toContain('Chi phí ngoài');

    // Check status button
    const statusBtn = toolbar?.querySelector('button.mat-catalog__status');
    expect(statusBtn).not.toBeNull();
    expect(statusBtn?.textContent).toContain('Chỉ đang dùng');

    // Check table class and wrapping
    const tableWrap = container.querySelector('.wms-inventory-table-wrap');
    expect(tableWrap).not.toBeNull();
    const table = tableWrap?.querySelector('table.wms-inventory-table.mat-catalog-table');
    expect(table).not.toBeNull();

    // Check items rendered
    expect(container.textContent).toContain('DV-VC-01');
    expect(container.textContent).toContain('CP-TK-01');
  });

  it('toggles showInactive when clicking status button', async () => {
    await renderPage();

    const statusBtn = container.querySelector('button.mat-catalog__status') as HTMLButtonElement;
    expect(statusBtn).not.toBeNull();
    expect(statusBtn.textContent).toContain('Chỉ đang dùng');

    // Click to toggle
    await act(async () => {
      statusBtn.click();
    });
    await flushQueries();

    expect(statusBtn.textContent).toContain('Hiện cả ngừng SD');
    expect(statusBtn.classList.contains('is-on')).toBe(true);

    // Filter reset button should now appear
    const resetBtn = container.querySelector('button[title="Đặt lại bộ lọc"]');
    expect(resetBtn).not.toBeNull();
    expect(resetBtn?.textContent).toContain('Xóa lọc');
  });

  it('renders "Nhập Excel" and "Thêm dịch vụ / chi phí" on the header', async () => {
    await renderPage();

    const buttons = Array.from(container.querySelectorAll('button'));
    const importBtn = buttons.find(b => b.textContent?.includes('Nhập Excel'));
    const addBtn = buttons.find(b => b.textContent?.includes('Thêm dịch vụ / chi phí'));

    expect(importBtn).toBeDefined();
    expect(addBtn).toBeDefined();
  });

  it('opens create modal with MaterialUnitSelect from system settings and no chip buttons', async () => {
    await renderPage();

    const buttons = Array.from(container.querySelectorAll('button'));
    const addBtn = buttons.find(b => b.textContent?.includes('Thêm dịch vụ / chi phí'));
    expect(addBtn).toBeDefined();

    await act(async () => {
      addBtn?.click();
    });
    await flushQueries();

    // Modal title
    expect(document.body.textContent).toContain('Thêm dịch vụ / chi phí mới');

    // Unit select should exist with options from mocked useMaterialUnits
    const unitTrigger = document.body.querySelector('button[aria-label="Đơn vị tính"]') as HTMLButtonElement | null;
    expect(unitTrigger).not.toBeNull();

    await act(async () => {
      unitTrigger?.click();
    });
    await flushQueries();

    const unitMenu = document.body.querySelector('.hrm-select__menu[role="listbox"]');
    expect(unitMenu).not.toBeNull();

    const options = Array.from(unitMenu?.querySelectorAll('[role="option"]') ?? []).map(
      o => o.textContent?.trim() ?? '',
    );
    expect(options).toContain('Công');
    expect(options).toContain('Ca');
    expect(options).toContain('Chuyến');
    expect(options).toContain('Gói');
    expect(options).toContain('Tháng');

    // Verify there are no hardcoded chip buttons
    const chipBtns = Array.from(document.body.querySelectorAll('button')).filter(
      b => b.className.includes('text-[10px]') && ['Công', 'Ca', 'Chuyến', 'Gói'].includes(b.textContent?.trim() ?? ''),
    );
    expect(chipBtns).toHaveLength(0);
  });

  it('opens ServiceExpenseImportModal when clicking "Nhập Excel"', async () => {
    await renderPage();

    const buttons = Array.from(container.querySelectorAll('button'));
    const importBtn = buttons.find(b => b.textContent?.includes('Nhập Excel'));
    expect(importBtn).toBeDefined();

    await act(async () => {
      importBtn?.click();
    });
    await flushQueries();

    // Modal title & template download button
    expect(document.body.textContent).toContain('Nhập danh mục dịch vụ & chi phí từ file Excel');
    expect(document.body.textContent).toContain('Tải file mẫu Excel (.xlsx)');
    expect(document.body.textContent).toContain('Kéo thả file Excel (.xlsx, .xls) hoặc CSV vào đây');
  });

  it('renders empty state and filtered empty state with tonal "Thêm mới ngay" button', async () => {
    vi.mocked(serviceExpenseItemsService.list).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    expect(container.textContent).toContain('Chưa có dịch vụ hoặc chi phí nào trong danh mục.');
    const addNowBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Thêm mới ngay'),
    );
    expect(addNowBtn).toBeDefined();
    expect(addNowBtn?.className).toContain('btn-tonal');

    // Switch type filter to trigger filtered empty copy
    const expenseFilterBtn = Array.from(
      container.querySelectorAll('[role="group"][aria-label="Lọc theo phân loại"] button'),
    ).find(b => b.textContent?.includes('Chi phí ngoài')) as HTMLButtonElement;
    expect(expenseFilterBtn).toBeDefined();

    await act(async () => {
      expenseFilterBtn.click();
    });
    await flushQueries();

    expect(container.textContent).toContain('Không tìm thấy mục phù hợp với bộ lọc hiện tại.');

    // Reset filters restores unfiltered copy
    const resetBtn = container.querySelector('button[title="Đặt lại bộ lọc"]') as HTMLButtonElement;
    expect(resetBtn).not.toBeNull();
    await act(async () => {
      resetBtn.click();
    });
    await flushQueries();

    expect(container.textContent).toContain('Chưa có dịch vụ hoặc chi phí nào trong danh mục.');
  });

  it('renders error state with tonal "Thử lại" button that triggers refetch', async () => {
    vi.mocked(serviceExpenseItemsService.list).mockRejectedValueOnce(new Error('Mất kết nối máy chủ'));

    await renderPage();

    expect(container.textContent).toContain('Không thể tải danh mục dịch vụ & chi phí.');
    const retryBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Thử lại'),
    );
    expect(retryBtn).toBeDefined();
    expect(retryBtn?.className).toContain('btn-tonal');

    vi.mocked(serviceExpenseItemsService.list).mockResolvedValueOnce({
      items: mockItems,
      total: mockItems.length,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await act(async () => {
      retryBtn?.click();
    });
    await flushQueries();

    expect(container.textContent).toContain('DV-VC-01');
  });

  it('supports editing, toggling active status, and deleting via decomposed modal and dialog', async () => {
    vi.mocked(serviceExpenseItemsService.update).mockResolvedValue({
      ...mockItems[0],
      name: 'Chi phí cẩu tháp 50 tấn công trường Cầu Rạch Miễu 2',
    });
    vi.mocked(serviceExpenseItemsService.toggleActive).mockResolvedValue({
      ...mockItems[0],
      isActive: false,
    });
    vi.mocked(serviceExpenseItemsService.delete).mockResolvedValue(undefined);

    await renderPage();

    // Edit row 1
    const editBtn = container.querySelector('button[aria-label="Sửa DV-VC-01"]') as HTMLButtonElement;
    expect(editBtn).not.toBeNull();
    expect(editBtn.className).toContain('btn-icon');

    await act(async () => {
      editBtn.click();
    });
    await flushQueries();

    expect(document.body.textContent).toContain('Sửa dịch vụ / chi phí: DV-VC-01');
    const saveBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Lưu thay đổi'),
    );
    expect(saveBtn).toBeDefined();
    expect(saveBtn?.className).toContain('btn-filled');

    await act(async () => {
      saveBtn?.click();
    });
    await flushQueries();

    expect(serviceExpenseItemsService.update).toHaveBeenCalledWith(1, expect.objectContaining({
      code: 'DV-VC-01',
      type: 'service',
      unit: 'Chuyến',
    }));

    // Toggle active status on row 1
    const toggleSwitch = container.querySelector('button[role="switch"]') as HTMLButtonElement;
    expect(toggleSwitch).not.toBeNull();
    await act(async () => {
      toggleSwitch.click();
    });
    await flushQueries();
    expect(serviceExpenseItemsService.toggleActive).toHaveBeenCalledWith(1);

    // Delete row 1
    const deleteBtn = container.querySelector('button[aria-label="Xóa DV-VC-01"]') as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();
    await act(async () => {
      deleteBtn.click();
    });
    await flushQueries();

    expect(document.body.textContent).toContain('Xác nhận xóa');
    const confirmDeleteBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xóa mục này'),
    );
    expect(confirmDeleteBtn).toBeDefined();

    await act(async () => {
      confirmDeleteBtn?.click();
    });
    await flushQueries();

    expect(serviceExpenseItemsService.delete).toHaveBeenCalledWith(1);
  });
});

function setSearchInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('ServicesExpensesPage Export Excel', () => {
  it('renders Xuất Excel button before Nhập Excel and exports with default and active filters', async () => {
    const { showToast } = await import('../../components/ui/Toast');
    vi.mocked(serviceExpenseItemsService.exportExcel).mockResolvedValue(true);

    await renderPage();

    const buttons = [...container.querySelectorAll('button')];
    const exportIdx = buttons.findIndex(btn => btn.textContent?.includes('Xuất Excel'));
    const importIdx = buttons.findIndex(btn => btn.textContent?.includes('Nhập Excel'));
    expect(exportIdx).toBeGreaterThanOrEqual(0);
    expect(importIdx).toBeGreaterThan(exportIdx);

    const exportBtn = buttons[exportIdx] as HTMLButtonElement;
    expect(exportBtn.disabled).toBe(false);

    await act(async () => {
      exportBtn.click();
    });

    expect(serviceExpenseItemsService.exportExcel).toHaveBeenCalledWith({
      search: undefined,
      type: undefined,
      isActive: true,
    });
    expect(showToast).toHaveBeenCalledWith('success', 'Đã xuất file Excel danh mục dịch vụ & chi phí');

    // Update search, type filter, and showInactive status filter
    const searchInput = container.querySelector('.mat-catalog__toolbar input[type="search"]') as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    await act(async () => {
      setSearchInputValue(searchInput, '  cẩu tháp  ');
    });

    const expenseFilterBtn = Array.from(
      container.querySelectorAll('[role="group"][aria-label="Lọc theo phân loại"] button'),
    ).find(b => b.textContent?.includes('Chi phí ngoài')) as HTMLButtonElement;
    expect(expenseFilterBtn).toBeDefined();
    await act(async () => {
      expenseFilterBtn.click();
    });

    const statusBtn = container.querySelector('button.mat-catalog__status') as HTMLButtonElement;
    expect(statusBtn).not.toBeNull();
    await act(async () => {
      statusBtn.click();
    });
    await flushQueries();

    await act(async () => {
      exportBtn.click();
    });

    expect(serviceExpenseItemsService.exportExcel).toHaveBeenLastCalledWith({
      search: 'cẩu tháp',
      type: 'expense',
      isActive: undefined,
    });
  });

  it('does not show success toast when exportExcel returns false', async () => {
    const { showToast } = await import('../../components/ui/Toast');
    vi.mocked(serviceExpenseItemsService.exportExcel).mockResolvedValueOnce(false);

    await renderPage();

    const exportBtn = [...container.querySelectorAll('button')].find(btn =>
      btn.textContent?.includes('Xuất Excel'),
    ) as HTMLButtonElement;
    expect(exportBtn).toBeDefined();

    await act(async () => {
      exportBtn.click();
    });

    expect(serviceExpenseItemsService.exportExcel).toHaveBeenCalledTimes(1);
    expect(showToast).not.toHaveBeenCalledWith('success', 'Đã xuất file Excel danh mục dịch vụ & chi phí');
  });

  it('shows error toast when exportExcel rejects', async () => {
    const { showToast } = await import('../../components/ui/Toast');
    vi.mocked(serviceExpenseItemsService.exportExcel).mockRejectedValueOnce(new Error('Network down'));

    await renderPage();

    const exportBtn = [...container.querySelectorAll('button')].find(btn =>
      btn.textContent?.includes('Xuất Excel'),
    ) as HTMLButtonElement;
    expect(exportBtn).toBeDefined();

    await act(async () => {
      exportBtn.click();
    });

    expect(showToast).toHaveBeenCalledWith('error', expect.any(String));
  });
});
