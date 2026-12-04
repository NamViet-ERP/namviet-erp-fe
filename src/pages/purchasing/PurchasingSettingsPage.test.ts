import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  purchasePaymentDocTypesService,
  type PurchasePaymentDocTypeDto,
} from '../../services/purchasePaymentDocTypesService';
import PurchasingSettingsPage from './PurchasingSettingsPage';

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'usr-admin', username: 'admin', role: 'admin', name: 'Quản trị hệ thống' },
    permissions: [
      'purchasing.settings.view',
      'purchasing.settings.update',
      'purchasing.pricebook.view',
      'purchasing.pricebook.update',
    ],
    refresh: vi.fn(),
  }),
}));

vi.mock('../../hooks/useMarkupSettings', () => ({
  useMarkupSettings: () => ({
    config: {
      globalMarkupPercent: 12,
      categories: [
        { category: 'Thép hình', markupPercent: 10 },
        { category: 'Cáp điện', markupPercent: 15 },
      ],
      itemOverrides: { 'VT-THEP-I300': 9 },
      updatedAt: '2026-11-20T08:00:00Z',
      updatedBy: 'Nguyễn Văn An',
    },
    isLoading: false,
    isSaving: false,
    saveConfig: vi.fn(),
  }),
}));

vi.mock('../../services/purchasePaymentDocTypesService', async () => {
  const actual = await vi.importActual<typeof import('../../services/purchasePaymentDocTypesService')>(
    '../../services/purchasePaymentDocTypesService',
  );
  return {
    ...actual,
    purchasePaymentDocTypesService: {
      ...actual.purchasePaymentDocTypesService,
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    },
  };
});

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const initialDocTypes: PurchasePaymentDocTypeDto[] = [
  {
    id: 1,
    code: 'BBGH',
    name: 'Biên bản giao hàng',
    description: 'Biên bản xác nhận giao nhận vật tư tại công trường',
    sortOrder: 10,
    isActive: true,
    isSystem: true,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 2,
    code: 'BLBH',
    name: 'Bảo lãnh bảo hành',
    description: 'Thư bảo lãnh bảo hành thiết bị của ngân hàng',
    sortOrder: 20,
    isActive: true,
    isSystem: false,
    createdAt: '2026-11-02T08:00:00Z',
    updatedAt: '2026-11-02T08:00:00Z',
  },
  {
    id: 3,
    code: 'CQ_CU',
    name: 'Chứng nhận chất lượng cũ',
    description: 'Mẫu hồ sơ kiểm định theo quy trình cũ',
    sortOrder: 30,
    isActive: false,
    isSystem: false,
    createdAt: '2026-11-03T08:00:00Z',
    updatedAt: '2026-11-03T08:00:00Z',
  },
];

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function findButton(rootEl: ParentNode, text: string): HTMLButtonElement {
  const btn = [...rootEl.querySelectorAll('button')].find(b => b.textContent?.includes(text));
  if (!btn) throw new Error(`Button containing "${text}" not found`);
  return btn;
}

describe('PurchasingSettingsPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();

    vi.mocked(purchasePaymentDocTypesService.list).mockResolvedValue(initialDocTypes);
    vi.mocked(purchasePaymentDocTypesService.create).mockImplementation(async body => ({
      id: 99,
      code: body.code ?? 'BAO_LANH_TAM_UNG',
      name: body.name,
      description: body.description ?? null,
      sortOrder: body.sortOrder ?? 40,
      isActive: body.isActive ?? true,
      isSystem: false,
      createdAt: '2026-11-25T08:00:00Z',
      updatedAt: '2026-11-25T08:00:00Z',
    }));
    vi.mocked(purchasePaymentDocTypesService.update).mockImplementation(async (id, body) => ({
      id,
      code: 'BLBH',
      name: body.name,
      description: body.description ?? null,
      sortOrder: body.sortOrder ?? 20,
      isActive: body.isActive ?? true,
      isSystem: false,
      createdAt: '2026-11-02T08:00:00Z',
      updatedAt: '2026-11-25T09:00:00Z',
    }));
    vi.mocked(purchasePaymentDocTypesService.remove).mockResolvedValue(undefined);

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
    vi.unstubAllGlobals();
  });

  async function flush() {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  async function renderPage(initialEntry = '/purchasing/settings') {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [initialEntry] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/purchasing/settings',
                element: createElement(PurchasingSettingsPage),
              }),
              createElement(Route, {
                path: '/purchasing/settings/doc-types',
                element: createElement(PurchasingSettingsPage),
              }),
            ),
          ),
        ),
      );
    });
    await flush();
  }

  it('renders both tabs and switches between doc types and markup settings', async () => {
    await renderPage();

    const docTypesTab = findButton(container, 'Loại chứng từ thanh toán');
    const markupTab = findButton(container, 'Hệ số markup Sổ giá');
    expect(docTypesTab.getAttribute('aria-selected')).toBe('true');
    expect(markupTab.getAttribute('aria-selected')).toBe('false');
    expect(container.textContent).toContain('Biên bản giao hàng');
    expect(container.textContent).toContain('Bảo lãnh bảo hành');

    await act(async () => {
      markupTab.click();
    });
    await flush();

    expect(markupTab.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Markup chung mặc định');
    expect(container.textContent).toContain('12%');
    expect(container.textContent).toContain('2 nhóm');
    expect(container.textContent).toContain('1 mã');
  });

  it('filters doc types by Vietnamese search (accent-insensitive) and status pills', async () => {
    await renderPage();

    const searchInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Tìm loại chứng từ thanh toán"]',
    )!;
    expect(searchInput).toBeTruthy();

    await act(async () => {
      setInputValue(searchInput, 'bien ban');
    });
    expect(container.textContent).toContain('Biên bản giao hàng');
    expect(container.textContent).not.toContain('Bảo lãnh bảo hành');

    await act(async () => {
      setInputValue(searchInput, '');
    });

    const statusGroup = container.querySelector('[aria-label="Lọc trạng thái loại chứng từ"]')!;
    const activePill = findButton(statusGroup, 'Đang dùng');
    const inactivePill = findButton(statusGroup, 'Ngừng dùng');

    await act(async () => {
      activePill.click();
    });
    expect(container.textContent).toContain('Biên bản giao hàng');
    expect(container.textContent).toContain('Bảo lãnh bảo hành');
    expect(container.textContent).not.toContain('Chứng nhận chất lượng cũ');

    await act(async () => {
      inactivePill.click();
    });
    expect(container.textContent).toContain('Chứng nhận chất lượng cũ');
    expect(container.textContent).not.toContain('Biên bản giao hàng');
  });

  it('creates a custom doc type ("Bảo lãnh tạm ứng") with auto-suggested code', async () => {
    await renderPage();

    const addBtn = findButton(container, 'Thêm loại chứng từ');
    await act(async () => {
      addBtn.click();
    });

    const nameInput = document.body.querySelector<HTMLInputElement>('#doc-type-name')!;
    const codeInput = document.body.querySelector<HTMLInputElement>('#doc-type-code')!;
    const descInput = document.body.querySelector<HTMLTextAreaElement>('#doc-type-desc')!;
    expect(nameInput).toBeTruthy();
    expect(codeInput).toBeTruthy();

    await act(async () => {
      setInputValue(nameInput, 'Bảo lãnh tạm ứng');
      setInputValue(descInput, 'Thư bảo lãnh hoàn trả tạm ứng ngân hàng');
    });
    expect(codeInput.value).toBe('BAO_LANH_TAM_UNG');

    const submitBtn = findButton(document.body, 'Tạo loại chứng từ');
    await act(async () => {
      submitBtn.click();
    });
    await flush();

    expect(purchasePaymentDocTypesService.create).toHaveBeenCalledWith({
      code: 'BAO_LANH_TAM_UNG',
      name: 'Bảo lãnh tạm ứng',
      description: 'Thư bảo lãnh hoàn trả tạm ứng ngân hàng',
      sortOrder: 31,
      isActive: true,
    });
  });

  it('edits an existing doc type with read-only code and submits update', async () => {
    await renderPage();

    const editBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Sửa Bảo lãnh bảo hành"]')!;
    expect(editBtn).toBeTruthy();
    await act(async () => {
      editBtn.click();
    });

    const nameInput = document.body.querySelector<HTMLInputElement>('#doc-type-name')!;
    const codeInput = document.body.querySelector<HTMLInputElement>('#doc-type-code')!;
    expect(codeInput.value).toBe('BLBH');
    expect(codeInput.disabled).toBe(true);

    await act(async () => {
      setInputValue(nameInput, 'Bảo lãnh bảo hành thiết bị');
    });

    const saveBtn = findButton(document.body, 'Lưu thay đổi');
    await act(async () => {
      saveBtn.click();
    });
    await flush();

    expect(purchasePaymentDocTypesService.update).toHaveBeenCalledWith(2, {
      name: 'Bảo lãnh bảo hành thiết bị',
      description: 'Thư bảo lãnh bảo hành thiết bị của ngân hàng',
      sortOrder: 20,
      isActive: true,
    });
  });

  it('guards system doc types from deletion and confirms custom doc type removal', async () => {
    await renderPage();

    const systemDeleteBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Xóa Biên bản giao hàng"]',
    )!;
    expect(systemDeleteBtn.disabled).toBe(true);

    const customDeleteBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Xóa Bảo lãnh bảo hành"]',
    )!;
    expect(customDeleteBtn.disabled).toBe(false);

    await act(async () => {
      customDeleteBtn.click();
    });

    expect(document.body.textContent).toContain('Xóa loại chứng từ');
    expect(document.body.textContent).toContain('Bảo lãnh bảo hành');

    const confirmBtn = findButton(document.body, 'Xóa vĩnh viễn');
    await act(async () => {
      confirmBtn.click();
    });
    await flush();

    expect(purchasePaymentDocTypesService.remove).toHaveBeenCalledWith(2);
  });

  it('optimistically toggles active state immediately and rolls back on error', async () => {
    let rejectUpdate!: (err: Error) => void;
    vi.mocked(purchasePaymentDocTypesService.update).mockImplementation(
      () => new Promise<PurchasePaymentDocTypeDto>((_resolve, reject) => {
        rejectUpdate = reject;
      }),
    );

    await renderPage();

    const toggleBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Ngừng dùng Bảo lãnh bảo hành"]',
    )!;
    expect(toggleBtn).toBeTruthy();

    await act(async () => {
      toggleBtn.click();
    });
    await flush();

    // Optimistic UI: button immediately flips to "Kích hoạt" before server responds
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-label="Kích hoạt Bảo lãnh bảo hành"]'),
    ).toBeTruthy();

    await act(async () => {
      rejectUpdate(new Error('Network error'));
    });
    await flush();

    // Rolled back to "Ngừng dùng" after server error
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-label="Ngừng dùng Bảo lãnh bảo hành"]'),
    ).toBeTruthy();
  });
});
