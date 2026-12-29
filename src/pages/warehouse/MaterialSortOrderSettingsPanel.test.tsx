import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../../components/ui/Toast';
import { MATERIAL_SORT_ORDER_INVALIDATION_KEYS } from '../../hooks/useMaterialSortOrder';
import { materialSortOrderService } from '../../services/materialSortOrderService';
import { queryKeys } from '../../services/queryKeys';
import MaterialSortOrderSettingsPanel from './MaterialSortOrderSettingsPanel';

const mockPermissions = new Set<string>(['wms.categories.update']);

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    permissions: [...mockPermissions],
    has: (perm: string) => mockPermissions.has(perm),
    hasAny: (reqs: string | string[]) =>
      (Array.isArray(reqs) ? reqs : [reqs]).some(r => mockPermissions.has(r)),
    hasAll: (reqs: string | string[]) =>
      (Array.isArray(reqs) ? reqs : [reqs]).every(r => mockPermissions.has(r)),
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

vi.mock('../../services/materialSortOrderService', () => ({
  materialSortOrderService: {
    get: vi.fn(),
    update: vi.fn(),
    scanPrefixes: vi.fn(),
  },
}));

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 25));
    await Promise.resolve();
  });
}

describe('MaterialSortOrderSettingsPanel', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    mockPermissions.clear();
    mockPermissions.add('wms.categories.update');

    vi.mocked(materialSortOrderService.get).mockResolvedValue({
      rules: [],
      updatedAt: null,
      updatedBy: null,
    });
    vi.mocked(materialSortOrderService.update).mockImplementation(async rules => ({
      rules: [...rules],
      updatedAt: '2026-12-29T10:00:00Z',
      updatedBy: 'Quản trị kho',
    }));
    vi.mocked(materialSortOrderService.scanPrefixes).mockResolvedValue([]);

    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  async function renderPanel() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MaterialSortOrderSettingsPanel),
        ),
      );
    });
    await flush();
  }

  it('shows clean EmptyState without mock seed rows when API returns empty rules', async () => {
    await renderPanel();

    expect(container.textContent).toContain(
      'Chưa có quy tắc ưu tiên tiền tố vật tư. Hệ thống đang sắp xếp tự nhiên theo mã (A→Z).',
    );
    expect(container.querySelectorAll('tbody tr.table-row')).toHaveLength(0);
    expect(container.textContent).toContain('Quét tiền tố từ danh mục');
  });

  it('adds normalized rules, validates duplicates, and toggles rule active state', async () => {
    await renderPanel();

    const prefixInput = container.querySelector('#material-sort-prefix-input') as HTMLInputElement;
    const labelInput = container.querySelector('#material-sort-label-input') as HTMLInputElement;

    await act(async () => {
      setInputValue(prefixInput, '  bao-ong ');
      setInputValue(labelInput, 'Bông Ống');
    });
    await act(async () => {
      prefixInput.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('BAO-ONG');
    expect(container.textContent).toContain('Bông Ống');
    expect(container.textContent).toContain('Chưa lưu thay đổi');

    // Duplicate case-insensitive prefix validation
    await act(async () => {
      setInputValue(prefixInput, 'bao-ong');
      setInputValue(labelInput, 'Trùng');
    });
    await act(async () => {
      prefixInput.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(showToast).toHaveBeenCalledWith(
      'warning',
      'Tiền tố "BAO-ONG" đã tồn tại trong danh sách.',
    );
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);

    // Toggle switch off
    const toggle = container.querySelector('button[role="switch"][aria-label="Áp dụng tiền tố BAO-ONG"]') as HTMLButtonElement;
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    await act(async () => {
      toggle.click();
    });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
  });

  it('reorders rules via ArrowUp/ArrowDown buttons and HTML5 drag-and-drop', async () => {
    vi.mocked(materialSortOrderService.get).mockResolvedValue({
      rules: [
        { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
        { prefix: 'BAO-ONG', label: 'Bông Ống', sortOrder: 2, isActive: true },
        { prefix: 'PK', label: 'Phụ kiện', sortOrder: 3, isActive: true },
      ],
      updatedAt: null,
      updatedBy: null,
    });

    await renderPanel();

    const getOrderedPrefixes = () =>
      [...container.querySelectorAll('tbody tr td:nth-child(2)')].map(td => td.textContent?.trim());

    expect(getOrderedPrefixes()).toEqual(['TH', 'BAO-ONG', 'PK']);

    // Move PK up via ArrowUp button
    const movePkUp = container.querySelector('button[aria-label="Di chuyển PK lên"]') as HTMLButtonElement;
    await act(async () => {
      movePkUp.click();
    });
    expect(getOrderedPrefixes()).toEqual(['TH', 'PK', 'BAO-ONG']);

    // Move TH down via ArrowDown button
    const moveThDown = container.querySelector('button[aria-label="Di chuyển TH xuống"]') as HTMLButtonElement;
    await act(async () => {
      moveThDown.click();
    });
    expect(getOrderedPrefixes()).toEqual(['PK', 'TH', 'BAO-ONG']);

    // Drag-and-drop row 0 (PK) onto row 2 (BAO-ONG)
    const rows = [...container.querySelectorAll('tbody tr')] as HTMLTableRowElement[];
    await act(async () => {
      rows[0].dispatchEvent(new Event('dragstart', { bubbles: true }));
    });
    await act(async () => {
      rows[2].dispatchEvent(new Event('dragover', { bubbles: true, cancelable: true }));
      rows[2].dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }));
      rows[0].dispatchEvent(new Event('dragend', { bubbles: true }));
    });

    expect(getOrderedPrefixes()).toEqual(['TH', 'BAO-ONG', 'PK']);
  });

  it('opens scan-prefixes modal, selects new prefixes, imports them, and saves to API with full query invalidation', async () => {
    vi.mocked(materialSortOrderService.get).mockResolvedValue({
      rules: [{ prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true }],
      updatedAt: null,
      updatedBy: null,
    });
    vi.mocked(materialSortOrderService.scanPrefixes).mockResolvedValue([
      {
        prefix: 'TH',
        materialCount: 42,
        sampleCodes: ['TH-I200', 'TH-H300'],
        suggestedLabel: 'Thép',
        alreadyConfigured: true,
      },
      {
        prefix: 'BAO-ONG',
        materialCount: 18,
        sampleCodes: ['BAO-ONG-20', 'BAO-ONG-100'],
        suggestedLabel: 'Bông Ống',
        alreadyConfigured: false,
      },
      {
        prefix: 'PK',
        materialCount: 30,
        sampleCodes: ['PK0212', 'PK-CO90'],
        suggestedLabel: 'Phụ kiện',
        alreadyConfigured: false,
      },
    ]);

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    await renderPanel();

    const scanBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Quét tiền tố từ danh mục'),
    ) as HTMLButtonElement;
    await act(async () => {
      scanBtn.click();
    });
    await flush();

    expect(materialSortOrderService.scanPrefixes).toHaveBeenCalledTimes(1);
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('BAO-ONG');
    expect(dialog.textContent).toContain('PK0212');
    expect(dialog.textContent).toContain('Đã có');

    // Uncheck PK so only BAO-ONG is imported
    const pkCheckbox = dialog.querySelector('input[aria-label="Chọn tiền tố PK"]') as HTMLInputElement;
    expect(pkCheckbox.checked).toBe(true);
    await act(async () => {
      pkCheckbox.click();
    });
    expect(pkCheckbox.checked).toBe(false);

    const importBtn = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Thêm các tiền tố đã chọn (1)'),
    ) as HTMLButtonElement;
    expect(importBtn).toBeDefined();

    await act(async () => {
      importBtn.click();
    });
    await flush();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain('BAO-ONG');
    expect(container.textContent).toContain('Bông Ống');

    // Save order
    const saveBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Lưu thứ tự'),
    ) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(false);

    await act(async () => {
      saveBtn.click();
    });
    await flush();

    expect(materialSortOrderService.update).toHaveBeenCalledWith([
      { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
      { prefix: 'BAO-ONG', label: 'Bông Ống', sortOrder: 2, isActive: true },
    ]);
    expect(showToast).toHaveBeenCalledWith(
      'success',
      'Đã lưu thứ tự ưu tiên vật tư toàn hệ thống.',
    );

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.materialSortOrder.all });
    for (const key of MATERIAL_SORT_ORDER_INVALIDATION_KEYS) {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: key });
    }
  });

  it('hides edit controls and renders read-only notice when user lacks update permissions', async () => {
    mockPermissions.clear();
    mockPermissions.add('wms.categories.view:all');

    vi.mocked(materialSortOrderService.get).mockResolvedValue({
      rules: [{ prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true }],
      updatedAt: null,
      updatedBy: null,
    });

    await renderPanel();

    expect(container.textContent).toContain('Chỉ xem');
    expect(container.querySelector('#material-sort-prefix-input')).toBeNull();
    expect(container.textContent).not.toContain('Lưu thứ tự');
    expect(container.textContent).not.toContain('Quét tiền tố từ danh mục');
    expect(container.querySelector('button[aria-label="Xóa TH"]')).toBeNull();
  });

  it('supports inline editing, deleting, search-filter reorder lock, and reverting changes', async () => {
    vi.mocked(materialSortOrderService.get).mockResolvedValue({
      rules: [
        { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
        { prefix: 'PK', label: 'Phụ kiện', sortOrder: 2, isActive: true },
      ],
      updatedAt: null,
      updatedBy: null,
    });

    await renderPanel();

    // Filter disables drag and Up/Down
    const searchInput = container.querySelector('input[aria-label="Tìm theo tiền tố hoặc tên phân loại"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, 'PK');
    });

    expect(container.textContent).toContain('Đang lọc — xóa từ khóa để kéo thả hoặc đổi thứ tự');
    const pkRow = container.querySelector('tbody tr') as HTMLTableRowElement;
    expect(pkRow.getAttribute('draggable')).toBe('false');
    expect((container.querySelector('button[aria-label="Di chuyển PK lên"]') as HTMLButtonElement).disabled).toBe(true);

    // Clear filter
    const clearBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Xóa lọc'),
    ) as HTMLButtonElement;
    await act(async () => {
      clearBtn.click();
    });
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);

    // Inline edit PK -> PK-VIP
    const editBtn = container.querySelector('button[aria-label="Sửa PK"]') as HTMLButtonElement;
    await act(async () => {
      editBtn.click();
    });
    const editPrefixInput = container.querySelector('input[aria-label="Sửa tiền tố PK"]') as HTMLInputElement;
    const editLabelInput = container.querySelector('input[aria-label="Sửa tên phân loại PK"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(editPrefixInput, 'pk-vip');
      setInputValue(editLabelInput, 'Phụ kiện đặc biệt');
    });
    const saveEditBtn = container.querySelector('button[aria-label="Lưu sửa PK"]') as HTMLButtonElement;
    await act(async () => {
      saveEditBtn.click();
    });

    expect(container.textContent).toContain('PK-VIP');
    expect(container.textContent).toContain('Phụ kiện đặc biệt');
    expect(container.textContent).toContain('Chưa lưu thay đổi');

    // Delete PK-VIP
    const deleteBtn = container.querySelector('button[aria-label="Xóa PK-VIP"]') as HTMLButtonElement;
    await act(async () => {
      deleteBtn.click();
    });
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);

    // Revert back to original server rules
    const revertBtn = [...container.querySelectorAll('button')].find(b =>
      b.textContent?.includes('Hoàn tác'),
    ) as HTMLButtonElement;
    await act(async () => {
      revertBtn.click();
    });
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(container.textContent).toContain('PK');
    expect(container.textContent).not.toContain('Chưa lưu thay đổi');
  });

  it('keeps mobile-safe toolbar wrapper classes so SearchBar never overlaps active count on 375px viewports', async () => {
    await renderPanel();

    const searchInput = container.querySelector(
      'input[aria-label="Tìm theo tiền tố hoặc tên phân loại"]',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();

    const searchBoxWrapper = searchInput.closest('.search-bar')?.parentElement;
    expect(searchBoxWrapper?.className).toContain('w-full');
    expect(searchBoxWrapper?.className).toContain('sm:w-96');
    expect(searchBoxWrapper?.className).toContain('max-w-full');

    const toolbarGroup = searchBoxWrapper?.parentElement;
    expect(toolbarGroup?.className).toContain('w-full');
    expect(toolbarGroup?.className).toContain('sm:flex-1');
  });
});
