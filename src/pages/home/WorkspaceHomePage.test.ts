import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WorkspaceHomePage from './WorkspaceHomePage';
import { useSession } from '../../auth/AuthProvider';
import { unifiedSidebarMenu } from '../../constants/sidebarMenus';
import type { PermissionKey } from '../../lib/permissions';

const allMenuPermissions: PermissionKey[] = Array.from(
  new Set(
    unifiedSidebarMenu.flatMap(mod => [
      ...(Array.isArray(mod.permission) ? mod.permission : mod.permission ? [mod.permission] : []),
      ...(mod.children ?? []).flatMap(c =>
        Array.isArray(c.permission) ? c.permission : c.permission ? [c.permission] : [],
      ),
    ]),
  ),
);

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../auth/AuthProvider', () => ({
  useSession: vi.fn(),
}));

function setNativeValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('WorkspaceHomePage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    window.localStorage.clear();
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

  it('renders renamed module groups for full-permission user and navigates on item click', async () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: 'u-1',
        username: 'admin',
        name: 'Nguyễn Văn A',
        initials: 'NA',
        role: 'admin',
        roleLabel: 'Quản trị viên',
        email: 'admin@namviet.vn',
        createdAt: '2026-01-01',
      },
      permissions: allMenuPermissions,
      refresh: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(WorkspaceHomePage)),
      );
    });

    expect(document.body.textContent).toContain('Xin chào, Nguyễn Văn A');

    const headings = Array.from(document.querySelectorAll('h2')).map(h => h.textContent?.trim());
    expect(headings).toHaveLength(7);
    expect(headings).toEqual(
      expect.arrayContaining([
        'Điều hành',
        'Dự án',
        'Mua hàng',
        'Nhà cung cấp',
        'Kho hàng',
        'CSKH - Sau bán',
        'Hệ thống',
      ]),
    );

    const importBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Nhập kho',
    );
    expect(importBtn).toBeDefined();
    await act(async () => {
      importBtn!.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith('/warehouse/import');
  });

  it('filters out items and hides empty groups the user has no permission for', async () => {
    const limitedPerms: PermissionKey[] = ['wms.stock.view:all', 'wms.imports.view:all'];
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: 'u-2',
        username: 'thukho',
        name: 'Trần Thủ Kho',
        initials: 'TK',
        role: 'warehouse',
        roleLabel: 'Thủ kho',
        email: 'kho@namviet.vn',
        createdAt: '2026-01-01',
      },
      permissions: limitedPerms,
      refresh: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(WorkspaceHomePage)),
      );
    });

    const headings = Array.from(document.querySelectorAll('h2')).map(h => h.textContent?.trim());
    expect(headings).toEqual(['Kho hàng']);
    expect(document.body.textContent).toContain('Tồn kho');
    expect(document.body.textContent).toContain('Nhập kho');
    expect(document.body.textContent).not.toContain('Xuất kho');
    expect(document.body.textContent).not.toContain('Quản lý Tài khoản');
  });

  it('supports diacritic-insensitive quick search and shows empty state with clear button when no match', async () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: 'u-1',
        username: 'admin',
        name: 'Admin',
        initials: 'AD',
        role: 'admin',
        roleLabel: 'Quản trị',
        email: 'admin@namviet.vn',
        createdAt: '2026-01-01',
      },
      permissions: allMenuPermissions,
      refresh: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(WorkspaceHomePage)),
      );
    });

    const searchInput = document.querySelector(
      'input[placeholder="Tìm nhanh chức năng..."]',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();

    await act(async () => {
      setNativeValue(searchInput, 'nhap kho');
    });

    expect(document.body.textContent).toContain('Nhập kho');
    expect(document.body.textContent).not.toContain('Quản lý Tài khoản');

    await act(async () => {
      setNativeValue(searchInput, 'khong ton tai xyz');
    });

    expect(document.body.textContent).toContain('Không tìm thấy chức năng nào khớp với');
    const clearFilterBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xóa bộ lọc'),
    );
    expect(clearFilterBtn).toBeDefined();

    await act(async () => {
      clearFilterBtn!.click();
    });

    expect(searchInput.value).toBe('');
    expect(document.body.textContent).toContain('Điều hành');
  });

  it('focuses search on "/" key, navigates on Enter for single match, and records recent shortcuts in localStorage', async () => {
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: 'u-1',
        username: 'admin',
        name: 'Admin',
        initials: 'AD',
        role: 'admin',
        roleLabel: 'Quản trị',
        email: 'admin@namviet.vn',
        createdAt: '2026-01-01',
      },
      permissions: allMenuPermissions,
      refresh: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(WorkspaceHomePage)),
      );
    });

    expect(document.body.textContent).not.toContain('Truy cập gần đây');

    const searchInput = document.querySelector(
      'input[aria-label="Tìm nhanh chức năng"]',
    ) as HTMLInputElement;
    expect(document.activeElement).not.toBe(searchInput);

    const slashEvent = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
    await act(async () => {
      window.dispatchEvent(slashEvent);
    });
    expect(slashEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(searchInput);
    expect(searchInput.value).toBe('');

    await act(async () => {
      setNativeValue(searchInput, 'Kiem ke kho');
    });

    await act(async () => {
      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    expect(mockNavigate).toHaveBeenCalledWith('/stocktake/list');
    expect(JSON.parse(window.localStorage.getItem('mayzer_workspace_recent_ids') || '[]')).toEqual([
      'stocktake',
    ]);

    await act(async () => {
      setNativeValue(searchInput, '');
    });

    expect(document.body.textContent).toContain('Truy cập gần đây');
    const recentStrip = document.querySelector('[aria-label="Truy cập gần đây"]');
    expect(recentStrip?.textContent).toContain('Kiểm kê kho');
  });
});
