import { describe, expect, it } from 'vitest';
import {
  filterByPermission,
  filterDepartments,
  hasAnyPermission,
  hasPermission,
} from './permissions';
import {
  filterPermissionGroups,
  getActionBadgeInfo,
  getActionType,
  getModuleLabel,
  getResourceLabel,
  groupPermissionCatalog,
} from './permissions/groupPermissionCatalog';
import { getRequiredPermissionsForPath } from './routePermissions';

describe('permissions', () => {
  const hrPermissions = [
    'core.dashboard.view',
    'hrm.employees.view:all',
    'hrm.candidates.view:all',
  ];

  it('checks single permission membership', () => {
    expect(hasPermission(hrPermissions, 'hrm.candidates.view:all')).toBe(true);
    expect(hasPermission(hrPermissions, 'admin.users.view:all')).toBe(false);
  });

  it('checks any-of permission requirements', () => {
    expect(hasAnyPermission(hrPermissions, ['hrm.employees.view:all', 'hrm.employees.view:own'])).toBe(true);
    expect(hasAnyPermission(hrPermissions, ['admin.users.view:all', 'wms.dashboard.view'])).toBe(false);
  });

  it('filters menu items and departments by permission when using filter helpers', () => {
    const items = filterByPermission(
      [
        { id: 'a', permission: 'hrm.candidates.view:all' },
        { id: 'b', permission: 'admin.users.view:all' },
      ],
      hrPermissions,
    );
    expect(items.map(i => i.id)).toEqual(['a']);

    const mockDepartments = [
      {
        title: 'HRM',
        items: [{ permission: 'hrm.candidates.view:all' }],
      },
      {
        title: 'ADMIN',
        items: [{ permission: 'admin.users.view:all' }],
      },
    ];
    const visible = filterDepartments(mockDepartments, hrPermissions);
    expect(visible.some(d => d.title === 'HRM')).toBe(true);
    expect(visible.some(d => d.title === 'ADMIN')).toBe(false);
  });
});

describe('routePermissions', () => {
  it('maps pilot routes to permission keys', () => {
    expect(getRequiredPermissionsForPath('/warehouse/dashboard')).toEqual(['wms.projects.view:all']);
    expect(getRequiredPermissionsForPath('/warehouse/import')).toEqual(['wms.imports.view:all']);
    expect(getRequiredPermissionsForPath('/members/new')).toEqual(['hrm.employees.create']);
    expect(getRequiredPermissionsForPath('/members/settings')).toEqual([
      'hrm.members.settings.view',
      'hrm.recruitment.positions.view',
    ]);
    expect(getRequiredPermissionsForPath('/members/settings/departments')).toEqual([
      'hrm.members.settings.view',
    ]);
    expect(getRequiredPermissionsForPath('/members/settings/branches')).toEqual([
      'hrm.members.settings.view',
    ]);
    expect(getRequiredPermissionsForPath('/members/settings/recruitment')).toEqual([
      'hrm.recruitment.positions.view',
    ]);
    expect(getRequiredPermissionsForPath('/admin/settings/roles/admin/permissions')).toEqual(['admin.roles.view:all']);
    expect(getRequiredPermissionsForPath('/unknown')).toBeNull();
    expect(getRequiredPermissionsForPath('/')).toEqual([]);
    expect(getRequiredPermissionsForPath('/stocktake/settings')).toEqual(['wms.stocktakes.view:all']);
    expect(getRequiredPermissionsForPath('/purchasing/settings')).toEqual([
      'purchasing.settings.view',
      'purchasing.settings.update',
    ]);
    expect(getRequiredPermissionsForPath('/purchasing/settings/doc-types')).toEqual([
      'purchasing.settings.view',
      'purchasing.settings.update',
    ]);
  });

  it('maps material return route to export return permission', () => {
    expect(getRequiredPermissionsForPath('/warehouse/material-return')).toEqual([
      'wms.export_returns.view:all',
    ]);
    expect(getRequiredPermissionsForPath('/warehouse/defects')).toEqual([
      'wms.defects.view:all',
    ]);
  });

  it('maps warehouse arrival plans route', () => {
    expect(getRequiredPermissionsForPath('/warehouse/arrival-plans')).toEqual([
      'purchasing.arrival_plans.view',
    ]);
  });

  it('maps purchasing routes to permission keys', () => {
    expect(getRequiredPermissionsForPath('/purchasing/dashboard')).toEqual(['purchasing.dashboard.view']);
    expect(getRequiredPermissionsForPath('/purchasing/plans')).toEqual(['purchasing.plans.view']);
    expect(getRequiredPermissionsForPath('/purchasing/plans/KH-001')).toEqual(['purchasing.plans.view']);
    expect(getRequiredPermissionsForPath('/purchasing/orders')).toEqual(['purchasing.orders.view']);
    expect(getRequiredPermissionsForPath('/purchasing/orders/new')).toEqual([
      'purchasing.orders.create',
      'purchasing.orders.view',
    ]);
    expect(getRequiredPermissionsForPath('/purchasing/orders/PO-001')).toEqual(['purchasing.orders.view']);
    expect(getRequiredPermissionsForPath('/purchasing/estimate-procurement')).toEqual([
      'purchasing.estimates.view',
      'purchasing.rfq.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/estimate-procurement')).toEqual([
      'purchasing.estimates.view',
      'purchasing.rfq.view',
    ]);
    expect(getRequiredPermissionsForPath('/purchasing/estimate-procurement/abc')).toEqual([
      'purchasing.estimates.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/estimate-procurement/abc')).toEqual([
      'purchasing.estimates.view',
    ]);
    const priceBookUnion = [
      'purchasing.pricebook.items.view',
      'purchasing.pricebook.matrix.view',
      'purchasing.rfq.view',
      'purchasing.pricebook.groups.view',
      'purchasing.pricebook.estimates.view',
      'purchasing.pricebook.margins.view',
      'purchasing.pricebook.view',
    ];
    expect(getRequiredPermissionsForPath('/purchasing/price-book')).toEqual(priceBookUnion);
    expect(getRequiredPermissionsForPath('/operations/price-book')).toEqual(priceBookUnion);
    expect(getRequiredPermissionsForPath('/operations/price-book/items')).toEqual([
      'purchasing.pricebook.items.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/price-book/matrix')).toEqual([
      'purchasing.pricebook.matrix.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/price-book/rfq')).toEqual([
      'purchasing.rfq.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/price-book/groups')).toEqual([
      'purchasing.pricebook.groups.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/price-book/estimates')).toEqual([
      'purchasing.pricebook.estimates.view',
    ]);
    expect(getRequiredPermissionsForPath('/operations/price-book/margins')).toEqual([
      'purchasing.pricebook.margins.view',
    ]);
    expect(getRequiredPermissionsForPath('/purchasing/price-history')).toEqual([
      'purchasing.pricebook.view',
    ]);
    expect(getRequiredPermissionsForPath('/purchasing/payments')).toEqual(['purchasing.payments.view']);
    expect(getRequiredPermissionsForPath('/purchasing/payments/new')).toEqual([
      'purchasing.payments.create',
      'purchasing.payments.view',
    ]);
    expect(getRequiredPermissionsForPath('/purchasing/payments/DNTT-0001')).toEqual(['purchasing.payments.view']);
  });
});

describe('groupPermissionCatalog', () => {
  it('groups catalog entries by sidebar-aligned module and resource order', () => {
    const groups = groupPermissionCatalog([
      { key: 'core.profile.view', module: 'Core', resource: 'Profile', label: 'Xem hồ sơ' },
      { key: 'purchasing.pricebook.view', module: 'Purchasing', resource: 'PriceBook', label: 'Xem sổ giá' },
      { key: 'wms.projects.view:all', module: 'WMS', resource: 'Projects', label: 'Xem dự án' },
      { key: 'wms.services.view:all', module: 'WMS', resource: 'Services', label: 'Xem dịch vụ' },
      { key: 'purchasing.plans.view', module: 'Purchasing', resource: 'Plans', label: 'Xem kế hoạch mua' },
      { key: 'purchasing.factory.view', module: 'Purchasing', resource: 'Factory', label: 'Xem mua hàng nhà máy' },
      { key: 'wms.suppliers.view:all', module: 'WMS', resource: 'Suppliers', label: 'Xem NCC' },
      { key: 'wms.stock.view:all', module: 'WMS', resource: 'Stock', label: 'Xem tồn kho' },
      { key: 'cskh.dashboard.view', module: 'CSKH', resource: 'Dashboard', label: 'Xem CSKH' },
      { key: 'admin.users.view:all', module: 'Admin', resource: 'Users', label: 'Xem user' },
      { key: 'hrm.employees.view:all', module: 'HRM', resource: 'Employees', label: 'Xem NV' },
    ]);
    expect(groups.map(g => g.module)).toEqual([
      'Overview',
      'Operations',
      'Purchasing',
      'Suppliers',
      'Warehouse',
      'CSKH',
      'System',
    ]);
    expect(groups.map(g => g.moduleLabel)).toEqual([
      'Trang chủ & Cá nhân',
      'Dự án',
      'Mua hàng',
      'Nhà cung cấp',
      'Kho hàng',
      'CSKH - Sau bán',
      'Hệ thống',
    ]);
    expect(groups[0]?.resources[0]?.resourceLabel).toBe('Cá nhân → Hồ sơ cá nhân');
    expect(groups[0]?.resources[0]?.entries).toHaveLength(1);
    expect(groups.find(g => g.module === 'Operations')?.resources.map(r => r.resource)).toEqual([
      'Projects',
      'Services',
    ]);
    expect(groups.find(g => g.module === 'Purchasing')?.resources.map(r => r.resource)).toEqual([
      'Plans',
      'Factory',
      'PriceBook',
    ]);
  });

  it('maps cross-domain keys to their sidebar module accurately', () => {
    const groups = groupPermissionCatalog([
      { key: 'wms.projects.view:all', module: 'WMS', resource: 'Projects', label: 'Xem dự án' },
      { key: 'wms.materials.create', module: 'WMS', resource: 'Materials', label: 'Tạo vật tư' },
      { key: 'wms.suppliers.update', module: 'WMS', resource: 'Suppliers', label: 'Sửa NCC' },
      { key: 'purchasing.suppliers.view', module: 'Purchasing', resource: 'Suppliers', label: 'Xem NCC mua hàng' },
      { key: 'purchasing.arrival_plans.view', module: 'Purchasing', resource: 'ArrivalPlans', label: 'Xem kế hoạch hàng về' },
      { key: 'purchasing.settings.update', module: 'Purchasing', resource: 'Settings', label: 'Cập nhật thiết lập mua hàng' },
    ]);

    const byModule = new Map(groups.map(g => [g.module, g]));

    expect(byModule.get('Operations')?.moduleLabel).toBe('Dự án');
    expect(
      byModule.get('Operations')?.resources.flatMap(r => r.entries.map(e => e.key)),
    ).toEqual(['wms.projects.view:all', 'wms.materials.create']);

    expect(byModule.get('Suppliers')?.moduleLabel).toBe('Nhà cung cấp');
    expect(
      byModule.get('Suppliers')?.resources.flatMap(r => r.entries.map(e => e.key)),
    ).toEqual(['purchasing.suppliers.view', 'wms.suppliers.update']);

    expect(byModule.get('Warehouse')?.moduleLabel).toBe('Kho hàng');
    expect(
      byModule.get('Warehouse')?.resources.flatMap(r => r.entries.map(e => e.key)),
    ).toEqual(['purchasing.arrival_plans.view']);

    expect(byModule.get('Purchasing')?.moduleLabel).toBe('Mua hàng');
    expect(
      byModule.get('Purchasing')?.resources.flatMap(r => r.entries.map(e => e.key)),
    ).toEqual(['purchasing.settings.update']);
  });

  it('filters by Vietnamese module and resource labels', () => {
    const groups = groupPermissionCatalog([
      { key: 'wms.stock.view:all', module: 'WMS', resource: 'Stock', label: 'Xem tồn kho' },
      { key: 'admin.users.view:all', module: 'Admin', resource: 'Users', label: 'Xem user' },
    ]);
    expect(filterPermissionGroups(groups, 'kho').map(g => g.module)).toEqual(['Warehouse']);
    expect(filterPermissionGroups(groups, 'tồn').map(g => g.module)).toEqual(['Warehouse']);
    expect(filterPermissionGroups(groups, 'hệ thống').map(g => g.module)).toEqual(['System']);
  });

  it('groups wms.warehouse_projects.update under Warehouse -> WarehouseProjects with action type update', () => {
    const groups = groupPermissionCatalog([
      {
        key: 'wms.warehouse_projects.update',
        module: 'WMS',
        resource: 'WarehouseProjects',
        label: 'Cập nhật cấu hình kho dự án',
      },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.module).toBe('Warehouse');
    expect(groups[0]?.moduleLabel).toBe('Kho hàng');
    expect(groups[0]?.resources[0]?.resource).toBe('WarehouseProjects');
    expect(groups[0]?.resources[0]?.resourceLabel).toBe('Kho hàng → Kho dự án');
    expect(groups[0]?.resources[0]?.entries.map(e => e.key)).toEqual(['wms.warehouse_projects.update']);
    expect(getActionType('wms.warehouse_projects.update')).toBe('update');
  });
});

describe('permission catalog labels', () => {
  it('maps known modules and resources to Vietnamese', () => {
    expect(getModuleLabel('Purchasing')).toBe('Mua hàng');
    expect(getModuleLabel('Operations')).toBe('Dự án');
    expect(getModuleLabel('Suppliers')).toBe('Nhà cung cấp');
    expect(getModuleLabel('Warehouse')).toBe('Kho hàng');
    expect(getResourceLabel('Employees')).toBe('Nhân viên');
    expect(getResourceLabel('UNKNOWN_ALLCAPS')).toBe('Unknown_allcaps');
  });

  it('orders Warehouse resources by sidebar workflow priority and splits Projects to Operations', () => {
    const wmsCatalog = [
      { key: 'wms.exports.view:all', module: 'WMS', resource: 'Exports', label: 'Xem phiếu xuất' },
      { key: 'wms.stock.view:all', module: 'WMS', resource: 'Stock', label: 'Xem tồn kho' },
      { key: 'wms.warehouse_projects.view', module: 'WMS', resource: 'WarehouseProjects', label: 'Xem kho dự án' },
      { key: 'wms.dashboard.view', module: 'WMS', resource: 'Dashboard', label: 'Xem tổng quan kho' },
      { key: 'wms.projects.view:all', module: 'WMS', resource: 'Projects', label: 'Xem dự án' },
      { key: 'wms.imports.view:all', module: 'WMS', resource: 'Imports', label: 'Xem phiếu nhập' },
      { key: 'wms.prices.view', module: 'WMS', resource: 'Prices', label: 'Xem đơn giá' },
    ];
    const grouped = groupPermissionCatalog(wmsCatalog);
    expect(grouped.map(g => g.module)).toEqual(['Operations', 'Warehouse']);
    expect(grouped[0]!.resources.map(r => r.resource)).toEqual(['Projects']);
    const warehouseResources = grouped[1]!.resources;
    expect(warehouseResources.map(r => r.resource)).toEqual([
      'Dashboard',
      'WarehouseProjects',
      'Stock',
      'Imports',
      'Exports',
      'PricesReports',
    ]);
    expect(warehouseResources[1]?.resourceLabel).toBe('Kho hàng → Kho dự án');
    expect(warehouseResources[1]?.entries.map(e => e.key)).toEqual(['wms.warehouse_projects.view']);
  });

  it('classifies permission action types accurately', () => {
    expect(getActionType('core.dashboard.view')).toBe('view');
    expect(getActionType('wms.projects.view:all')).toBe('view');
    expect(getActionType('hrm.employees.view:own')).toBe('view');
    expect(getActionType('wms.materials.create')).toBe('create');
    expect(getActionType('wms.materials.update')).toBe('update');
    expect(getActionType('wms.materials.delete')).toBe('delete');
    expect(getActionType('wms.imports.cancel_pending')).toBe('delete');
    expect(getActionType('wms.imports.approve')).toBe('approve');
    expect(getActionType('wms.imports.approve_without_evidence')).toBe('approve');
    expect(getActionType('wms.exports.approve_without_evidence')).toBe('approve');
    expect(getActionType('purchasing.plans.approve_l1')).toBe('approve');
    expect(getActionType('purchasing.plans.approve_l2')).toBe('approve');
    expect(getActionType('purchasing.plans.reject')).toBe('approve');
    expect(getActionType('purchasing.plans.submit')).toBe('approve');
    expect(getActionType('wms.reports.export')).toBe('export');
    expect(getActionType('purchasing.plans.import')).toBe('export');
    expect(getActionType('wms.prices.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.items.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.matrix.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.groups.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.estimates.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.margins.view')).toBe('price');
    expect(getActionType('purchasing.pricebook.update')).toBe('price');
    expect(getActionType('admin.users.lock')).toBe('lock');
  });

  it('provides action badge info and flags sensitive permissions', () => {
    const priceBadge = getActionBadgeInfo('wms.prices.view', 'Xem đơn giá');
    expect(priceBadge.label).toBe('GIÁ');
    expect(priceBadge.isSensitive).toBe(true);

    const viewBadge = getActionBadgeInfo('wms.stock.view:all', 'Xem tồn kho');
    expect(viewBadge.label).toBe('XEM');
    expect(viewBadge.isSensitive).toBe(false);

    const createBadge = getActionBadgeInfo('wms.materials.create', 'Tạo vật tư');
    expect(createBadge.label).toBe('TẠO');

    const approveBadge = getActionBadgeInfo('wms.imports.approve', 'Duyệt phiếu nhập');
    expect(approveBadge.label).toBe('DUYỆT');

    expect(getActionType('wms.imports.unapprove')).toBe('approve');
    expect(getActionType('wms.exports.unapprove')).toBe('approve');
    expect(getActionBadgeInfo('wms.imports.unapprove', 'Hủy duyệt nhập thực tế (nhập kho)').label).toBe('DUYỆT');

    const cancelPendingBadge = getActionBadgeInfo('wms.imports.cancel_pending', 'Hủy phiếu nhập kho dự kiến');
    expect(cancelPendingBadge.label).toBe('XÓA');
  });

  it('filters permissions by status and action type options', () => {
    const catalog = [
      { key: 'wms.projects.view:all', module: 'WMS', resource: 'Projects', label: 'Xem dự án' },
      { key: 'wms.projects.create', module: 'WMS', resource: 'Projects', label: 'Tạo dự án' },
      { key: 'wms.prices.view', module: 'WMS', resource: 'Prices', label: 'Xem đơn giá' },
      { key: 'wms.imports.approve', module: 'WMS', resource: 'Imports', label: 'Duyệt nhập' },
    ];
    const grouped = groupPermissionCatalog(catalog);
    const selected = new Set(['wms.projects.view:all']);

    // Filter by granted status
    const grantedOnly = filterPermissionGroups(grouped, {
      status: 'granted',
      selectedKeys: selected,
    });
    expect(grantedOnly[0]!.resources[0]!.entries.map(e => e.key)).toEqual(['wms.projects.view:all']);

    // Filter by ungranted status
    const ungrantedOnly = filterPermissionGroups(grouped, {
      status: 'ungranted',
      selectedKeys: selected,
    });
    const ungrantedKeys = ungrantedOnly[0]!.resources.flatMap(r => r.entries.map(e => e.key));
    expect(ungrantedKeys).not.toContain('wms.projects.view:all');
    expect(ungrantedKeys).toContain('wms.projects.create');

    // Filter by action type: approve
    const approveOnly = filterPermissionGroups(grouped, {
      actionFilter: 'approve',
    });
    expect(approveOnly[0]!.resources[0]!.entries[0]!.key).toBe('wms.imports.approve');

    // Filter by action type: price_report
    const priceOnly = filterPermissionGroups(grouped, {
      actionFilter: 'price_report',
    });
    expect(priceOnly[0]!.resources[0]!.entries[0]!.key).toBe('wms.prices.view');
  });
  });
