import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rolesService } from '../../services/rolesService';
import {
  rolePermissionsService,
  type PermissionCatalogEntryApiDto,
} from '../../services/rolePermissionsService';
import AdminRolePermissionsPage from './AdminRolePermissionsPage';

vi.mock('../../services/rolesService', () => ({
  rolesService: {
    listAsync: vi.fn(),
  },
}));

vi.mock('../../services/rolePermissionsService', () => ({
  rolePermissionsService: {
    getCatalog: vi.fn(),
    getRolePermissions: vi.fn(),
    updateRolePermissions: vi.fn(),
  },
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'usr-admin', username: 'admin', role: 'admin' },
    permissions: ['admin.roles.view:all', 'admin.roles.permissions.update'],
    refresh: vi.fn(),
  }),
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const mockCatalog: PermissionCatalogEntryApiDto[] = [
  { key: 'wms.materials.view:all', module: 'WMS', resource: 'Materials', label: 'Xem danh mục vật tư' },
  { key: 'wms.materials.create', module: 'WMS', resource: 'Materials', label: 'Tạo mới vật tư' },
  { key: 'purchasing.orders.view', module: 'Purchasing', resource: 'Orders', label: 'Xem đơn mua hàng' },
  { key: 'purchasing.orders.approve_l1', module: 'Purchasing', resource: 'Orders', label: 'Duyệt đơn mua hàng cấp 1' },
  { key: 'purchasing.orders.approve_l2', module: 'Purchasing', resource: 'Orders', label: 'Duyệt đơn mua hàng cấp 2' },
  { key: 'wms.suppliers.view:all', module: 'WMS', resource: 'Suppliers', label: 'Xem danh sách NCC' },
  { key: 'wms.stock.view:all', module: 'WMS', resource: 'Stock', label: 'Xem tồn kho' },
  { key: 'hrm.employees.view:all', module: 'HRM', resource: 'Employees', label: 'Xem hồ sơ nhân sự' },
];

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('AdminRolePermissionsPage characterization', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();

    vi.mocked(rolesService.listAsync).mockResolvedValue([
      { code: 'procurement_staff', label: 'Nhân viên Mua hàng', isActive: true },
    ]);
    vi.mocked(rolePermissionsService.getCatalog).mockResolvedValue(mockCatalog);
    vi.mocked(rolePermissionsService.getRolePermissions).mockResolvedValue({
      roleCode: 'procurement_staff',
      permissions: ['wms.materials.view:all'],
    });
    vi.mocked(rolePermissionsService.updateRolePermissions).mockResolvedValue({
      roleCode: 'procurement_staff',
      permissions: ['wms.materials.create', 'wms.materials.view:all'],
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

  async function renderPage(roleCode = 'procurement_staff') {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { key: roleCode, initialEntries: [`/admin/settings/roles/${roleCode}/permissions`] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/admin/settings/roles/:code/permissions',
                element: createElement(AdminRolePermissionsPage),
              }),
            ),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('displays sidebar-aligned module rail, hides technical keys by default, and supports toggling and saving permissions', async () => {
    await renderPage();

    // Role info & counts
    expect(container.textContent).toContain('Nhân viên Mua hàng');
    expect(container.textContent).toContain('1/8 quyền đang bật');
    expect(container.textContent).toContain('Dự án');
    expect(container.textContent).toContain('Mua hàng');
    expect(container.textContent).toContain('Nhà cung cấp');
    expect(container.textContent).toContain('Kho hàng');

    // procurement_staff smart-defaults to Purchasing module with clean group title and distinct approval badges
    expect(container.querySelector('#admin-role-permissions-pane-title')?.textContent).toBe('Mua hàng');
    expect(container.querySelector('.admin-role-permissions-group__title')?.textContent).toContain('Đơn hàng');
    expect(container.textContent).not.toContain('Menu:');
    expect(container.textContent).not.toContain('→');
    expect(container.textContent).toContain('Xem đơn mua hàng');
    expect(container.textContent).toContain('DUYỆT C1');
    expect(container.textContent).toContain('DUYỆT C2');

    // Technical keys hidden by default
    expect(container.querySelectorAll('.admin-role-permissions-tech-key')).toHaveLength(0);
    expect(container.textContent).not.toContain('purchasing.orders.view');

    // Reveal technical keys via "Hiện mã kỹ thuật" toggle
    const techToggle = container.querySelector('.admin-role-permissions-tech-toggle input[type="checkbox"]') as HTMLInputElement;
    expect(techToggle).not.toBeNull();
    expect(techToggle.checked).toBe(false);
    await act(async () => {
      techToggle.click();
    });
    expect(techToggle.checked).toBe(true);
    expect(container.querySelectorAll('.admin-role-permissions-tech-key').length).toBeGreaterThan(0);
    expect(container.textContent).toContain('purchasing.orders.view');

    // Search filter + cross module (also ensures group label highlight never stringifies JSX to [object Object])
    const searchInput = container.querySelector('input[aria-label="Tìm kiếm quyền"]') as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    const crossCheckbox = container.querySelector('.admin-role-permissions-search-cross-module input[type="checkbox"]') as HTMLInputElement;
    await act(async () => {
      crossCheckbox.click();
      setInputValue(searchInput, 'vật tư');
    });
    expect(container.textContent).toContain('Xem danh mục vật tư');
    expect(container.textContent).not.toContain('Xem đơn mua hàng');
    expect(container.textContent).not.toContain('[object Object]');

    // Reset filters -> switches back to smart default Purchasing, then navigate to Operations ("Dự án") rail
    const resetFiltersBtn = container.querySelector('button.admin-role-permissions-reset-filter') as HTMLButtonElement;
    await act(async () => {
      resetFiltersBtn.click();
    });
    expect(container.textContent).toContain('Xem đơn mua hàng');

    const opsRailBtn = [...container.querySelectorAll('.admin-role-permissions-rail__item')].find(
      b => b.textContent?.includes('Dự án'),
    ) as HTMLButtonElement;
    expect(opsRailBtn).toBeDefined();
    await act(async () => {
      opsRailBtn.click();
    });
    expect(container.textContent).toContain('Xem danh mục vật tư');

    // Toggle permission checkbox
    const createPermCheckbox = container.querySelector(
      'input[aria-label="Bật quyền Tạo mới vật tư"]',
    ) as HTMLInputElement;
    expect(createPermCheckbox).not.toBeNull();
    expect(createPermCheckbox.checked).toBe(false);

    await act(async () => {
      createPermCheckbox.click();
    });
    expect(createPermCheckbox.checked).toBe(true);
    expect(container.textContent).toContain('2/8 quyền đang bật · Chưa lưu');

    // Save changes
    const saveBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;
    expect(saveBtn).toBeDefined();
    expect(saveBtn.disabled).toBe(false);

    await act(async () => {
      saveBtn.click();
    });

    expect(rolePermissionsService.updateRolePermissions).toHaveBeenCalledWith(
      'procurement_staff',
      ['wms.materials.create', 'wms.materials.view:all'],
    );
    expect(container.querySelector('.erp-page-shell.erp-page-shell--detail')).not.toBeNull();
    expect(container.querySelectorAll('button.btn-primary, button.btn-outline')).toHaveLength(0);
  });

  it('selects smart default module for purchasing and hr roles', async () => {
    vi.mocked(rolesService.listAsync).mockResolvedValue([
      { code: 'purchasing', label: 'Chuyên viên Cung ứng', isActive: true },
      { code: 'hr', label: 'Nhân sự', isActive: true },
    ]);
    vi.mocked(rolePermissionsService.getRolePermissions).mockImplementation(async roleCode => ({
      roleCode,
      permissions: [],
    }));

    await renderPage('purchasing');
    expect(container.querySelector('#admin-role-permissions-pane-title')?.textContent).toBe('Mua hàng');
    expect(container.textContent).toContain('Xem đơn mua hàng');

    await renderPage('hr');
    expect(container.querySelector('#admin-role-permissions-pane-title')?.textContent).not.toBe('Nhân sự');
    expect(container.querySelector('.admin-role-permissions-rail')?.textContent).not.toContain('Nhân sự');
    expect(container.textContent).not.toContain('Xem hồ sơ nhân sự');
  });

  it('resets filters and loads new baseline synchronously when route role code changes', async () => {
    vi.mocked(rolesService.listAsync).mockResolvedValue([
      { code: 'procurement_staff', label: 'Nhân viên Mua hàng', isActive: true },
      { code: 'storekeeper', label: 'Thủ kho công trình', isActive: true },
    ]);
    vi.mocked(rolePermissionsService.getRolePermissions).mockImplementation(async roleCode => {
      if (roleCode === 'storekeeper') {
        return {
          roleCode: 'storekeeper',
          permissions: ['wms.materials.view:all', 'wms.materials.create'],
        };
      }
      return {
        roleCode: 'procurement_staff',
        permissions: ['wms.materials.view:all'],
      };
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: ['/admin/settings/roles/procurement_staff/permissions'] },
            createElement(Link, {
              to: '/admin/settings/roles/storekeeper/permissions',
              id: 'switch-role-link',
            }, 'Switch role'),
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/admin/settings/roles/:code/permissions',
                element: createElement(AdminRolePermissionsPage),
              }),
            ),
          ),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
    expect(container.textContent).toContain('1/8 quyền đang bật');

    const searchInput = container.querySelector('input[aria-label="Tìm kiếm quyền"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, 'Tạo mới');
    });
    expect(searchInput.value).toBe('Tạo mới');

    const switchLink = container.querySelector('#switch-role-link') as HTMLAnchorElement;
    await act(async () => {
      switchLink.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });

    expect(container.textContent).toContain('Thủ kho công trình');
    expect(container.textContent).toContain('2/8 quyền đang bật');
    expect(container.querySelector('#admin-role-permissions-pane-title')?.textContent).toBe('Kho hàng');
    const updatedSearch = container.querySelector('input[aria-label="Tìm kiếm quyền"]') as HTMLInputElement;
    expect(updatedSearch.value).toBe('');
  });

  it('renders lifecycle badges, w-28 action column, clean group headers, and action filter chips', async () => {
    vi.mocked(rolePermissionsService.getCatalog).mockResolvedValueOnce([
      { key: 'purchasing.plans.view', module: 'Purchasing', resource: 'Plans', label: 'Xem kế hoạch mua hàng' },
      { key: 'purchasing.plans.create', module: 'Purchasing', resource: 'Plans', label: 'Tạo kế hoạch mua hàng' },
      { key: 'purchasing.plans.import', module: 'Purchasing', resource: 'Plans', label: 'Nhập Excel kế hoạch mua hàng' },
      { key: 'purchasing.plans.remake', module: 'Purchasing', resource: 'Plans', label: 'Tạo lại kế hoạch mua hàng' },
      { key: 'purchasing.orders.view', module: 'Purchasing', resource: 'Orders', label: 'Xem đơn hàng' },
      { key: 'purchasing.orders.submit', module: 'Purchasing', resource: 'Orders', label: 'Gửi duyệt đơn hàng' },
      { key: 'purchasing.orders.approve_l1', module: 'Purchasing', resource: 'Orders', label: 'Duyệt đơn hàng cấp 1' },
      { key: 'purchasing.orders.approve_l2', module: 'Purchasing', resource: 'Orders', label: 'Duyệt đơn hàng cấp 2' },
      { key: 'purchasing.orders.reject', module: 'Purchasing', resource: 'Orders', label: 'Từ chối đơn hàng' },
      { key: 'purchasing.orders.unapprove', module: 'Purchasing', resource: 'Orders', label: 'Hủy duyệt đơn hàng' },
      { key: 'purchasing.orders.place', module: 'Purchasing', resource: 'Orders', label: 'Đặt hàng NCC' },
      { key: 'purchasing.orders.cancel', module: 'Purchasing', resource: 'Orders', label: 'Hủy đơn hàng' },
      { key: 'purchasing.payments.pay', module: 'Purchasing', resource: 'Payments', label: 'Xác nhận thanh toán' },
    ]);

    await renderPage('purchasing');

    const typeHeader = [...container.querySelectorAll('th')].find(th => th.textContent?.trim() === 'Loại');
    expect(typeHeader?.className).toContain('w-28');

    const groupTitles = [...container.querySelectorAll('.admin-role-permissions-group__title')].map(el => el.textContent?.trim());
    expect(groupTitles).toEqual([
      'Kế hoạch mua hàng & Phát sinh',
      'Đơn hàng',
      'Kế hoạch & Đề nghị thanh toán',
    ]);
    expect(container.textContent).not.toContain('Menu:');
    expect(container.textContent).not.toContain('(/purchasing');
    expect(container.textContent).not.toContain('Điều khiển ');

    const badges = [...container.querySelectorAll('.admin-perm-badge')].map(el => el.textContent?.trim());
    expect(badges).toEqual(
      expect.arrayContaining([
        'XEM',
        'TẠO',
        'TẠO LẠI',
        'NHẬP',
        'GỬI DUYỆT',
        'DUYỆT C1',
        'DUYỆT C2',
        'TỪ CHỐI',
        'HỦY DUYỆT',
        'ĐẶT HÀNG',
        'HỦY',
        'THANH TOÁN',
      ]),
    );

    const createUpdateChip = [...container.querySelectorAll('.admin-role-permissions-chip')].find(
      b => b.textContent?.trim() === 'Tạo & Sửa',
    ) as HTMLButtonElement;
    expect(createUpdateChip).toBeDefined();
    await act(async () => {
      createUpdateChip.click();
    });
    expect(container.textContent).toContain('Gửi duyệt đơn hàng');
    expect(container.textContent).toContain('Nhập Excel kế hoạch mua hàng');
    expect(container.textContent).not.toContain('Duyệt đơn hàng cấp 1');

    const approveChip = [...container.querySelectorAll('.admin-role-permissions-chip')].find(
      b => b.textContent?.trim() === 'Duyệt',
    ) as HTMLButtonElement;
    expect(approveChip).toBeDefined();
    await act(async () => {
      approveChip.click();
    });
    expect(container.textContent).toContain('Duyệt đơn hàng cấp 1');
    expect(container.textContent).toContain('Duyệt đơn hàng cấp 2');
    expect(container.textContent).toContain('Từ chối đơn hàng');
    expect(container.textContent).toContain('Hủy duyệt đơn hàng');
    expect(container.textContent).not.toContain('Gửi duyệt đơn hàng');
  });

  it('renders inline helper notes for sensitive permissions wms.prices.view and wms.warehouse_projects.operate_all', async () => {
    vi.mocked(rolePermissionsService.getCatalog).mockResolvedValueOnce([
      { key: 'wms.prices.view', module: 'WMS', resource: 'Prices', label: 'Xem đơn giá & thành tiền kho' },
      {
        key: 'wms.warehouse_projects.operate_all',
        module: 'WMS',
        resource: 'Projects',
        label: 'Thao tác trên tất cả dự án',
      },
    ]);
    vi.mocked(rolesService.listAsync).mockResolvedValueOnce([
      { code: 'storekeeper', label: 'Thủ kho công trình', isActive: true },
    ]);

    await renderPage('storekeeper');

    expect(container.textContent).toContain(
      'Lưu ý: Bật quyền này sẽ hiển thị đơn giá & thành tiền kho cho vai trò.',
    );
    expect(container.textContent).toContain(
      'Tắt quyền này để giới hạn vai trò chỉ thao tác trên dự án được phân công.',
    );
  });
});
