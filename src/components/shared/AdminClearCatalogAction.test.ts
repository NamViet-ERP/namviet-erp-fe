import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminClearCatalogAction from './AdminClearCatalogAction';
import { useSession } from '../../auth/AuthProvider';
import { showToast } from '../ui/Toast';

vi.mock('../../auth/AuthProvider', () => ({
  useSession: vi.fn(),
}));

vi.mock('../ui/Toast', () => ({
  showToast: vi.fn(),
}));

function setNativeValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

describe('AdminClearCatalogAction', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders nothing for non-admin user', async () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: 'u-staff',
        username: 'staff',
        name: 'Nhân viên',
        initials: 'NV',
        role: 'warehouse',
        roleLabel: 'Thủ kho',
        email: 'staff@namviet.vn',
        createdAt: '2026-01-01',
      },
      permissions: [],
      refresh: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(AdminClearCatalogAction, {
          title: 'Dọn sạch danh sách dự án',
          entityName: 'dự án',
          onClear: vi.fn(),
          onCleared: vi.fn(),
        }),
      );
    });

    expect(container.innerHTML).toBe('');
  });

  it('renders Quản trị menu, disables item when totalCount === 0, and requires 2-step confirmation (XOA HET -> final confirm)', async () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: 'u-admin',
        username: 'admin',
        name: 'Admin',
        initials: 'AD',
        role: 'admin',
        roleLabel: 'Quản trị viên',
        email: 'admin@namviet.vn',
        createdAt: '2026-01-01',
      },
      permissions: [],
      refresh: vi.fn(),
    });

    const onClear = vi.fn().mockResolvedValueOnce({
      totalProcessed: 12,
      hardDeletedCount: 10,
      softDeletedCount: 2,
      message: 'Đã dọn sạch 10 dự án, giữ lại 2 dự án đã phát sinh giao dịch.',
    });
    const onCleared = vi.fn().mockResolvedValueOnce(undefined);

    // 1. When totalCount === 0, menuitem is disabled and shows (Danh mục trống)
    await act(async () => {
      root.render(
        createElement(AdminClearCatalogAction, {
          title: 'Dọn sạch toàn bộ danh sách dự án',
          entityName: 'dự án',
          totalCount: 0,
          onClear,
          onCleared,
        }),
      );
    });

    const emptyMenuTrigger = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Quản trị'),
    )!;
    expect(emptyMenuTrigger).toBeDefined();
    expect(emptyMenuTrigger.getAttribute('aria-haspopup')).toBe('menu');

    await act(async () => {
      emptyMenuTrigger.click();
    });

    const disabledItem = container.querySelector('[role="menuitem"]') as HTMLButtonElement;
    expect(disabledItem).not.toBeNull();
    expect(disabledItem.disabled).toBe(true);
    expect(disabledItem.textContent).toContain('Dọn sạch danh mục');
    expect(disabledItem.textContent).toContain('(Danh mục trống)');

    // 2. When totalCount > 0, clicking menuitem opens Step 1 modal
    await act(async () => {
      root.render(
        createElement(AdminClearCatalogAction, {
          title: 'Dọn sạch toàn bộ danh sách dự án',
          entityName: 'dự án',
          totalCount: 12,
          onClear,
          onCleared,
        }),
      );
    });

    const menuItem = container.querySelector('[role="menuitem"]') as HTMLButtonElement;
    expect(menuItem.disabled).toBe(false);

    await act(async () => {
      menuItem.click();
    });

    expect(document.body.textContent).toContain('Dọn sạch toàn bộ danh sách dự án');
    const step1Btn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Tiếp tục xác nhận'),
    )!;
    expect(step1Btn).toBeDefined();
    expect(step1Btn.disabled).toBe(true);

    const input = document.body.querySelector('input[placeholder="Nhập \'XOA HET\'"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    await act(async () => {
      setNativeValue(input, 'xoa het');
    });
    expect(step1Btn.disabled).toBe(true);

    await act(async () => {
      setNativeValue(input, 'XOA HET');
    });
    expect(step1Btn.disabled).toBe(false);

    // Clicking Step 1 button transitions to Step 2 WITHOUT calling onClear yet
    await act(async () => {
      step1Btn.click();
    });
    expect(onClear).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Xác nhận lần cuối — Chắc chắn xóa vĩnh viễn?');

    const finalConfirmBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xác nhận xóa vĩnh viễn'),
    )!;
    expect(finalConfirmBtn).toBeDefined();

    await act(async () => {
      finalConfirmBtn.click();
    });
    await flush();

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onCleared).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(
      'success',
      'Đã dọn sạch 10 dự án, giữ lại 2 dự án đã phát sinh giao dịch.',
    );
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });
});
