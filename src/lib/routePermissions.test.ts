import { describe, expect, it } from 'vitest';
import {
  getFallbackRoute,
  getRequiredPermissionsForPath,
  getRouteAccess,
} from './routePermissions';

describe('routePermissions', () => {
  describe('getRouteAccess', () => {
    it('returns required permissions for /operations/services and subpaths', () => {
      const expectedPermissions = ['wms.services.view:all'];
      expect(getRouteAccess('/operations/services')).toEqual({
        kind: 'permissions',
        permissions: expectedPermissions,
      });
      expect(getRouteAccess('/operations/services/')).toEqual({
        kind: 'permissions',
        permissions: expectedPermissions,
      });
      expect(getRouteAccess('/operations/services?search=test')).toEqual({
        kind: 'permissions',
        permissions: expectedPermissions,
      });
    });

    it('returns BE-aligned permissions for material origins and price history routes', () => {
      const expectedOrigins = ['wms.material_origins.view:all', 'wms.materials.view:all'];
      expect(getRouteAccess('/operations/settings/material-origins')).toEqual({
        kind: 'permissions',
        permissions: expectedOrigins,
      });
      expect(getRouteAccess('/warehouse/settings/material-origins')).toEqual({
        kind: 'permissions',
        permissions: expectedOrigins,
      });
      const expectedSortOrder = ['wms.categories.view:all', 'wms.materials.view:all'];
      expect(getRouteAccess('/operations/settings/material-sort-order')).toEqual({
        kind: 'permissions',
        permissions: expectedSortOrder,
      });
      expect(getRouteAccess('/warehouse/settings/material-sort-order')).toEqual({
        kind: 'permissions',
        permissions: expectedSortOrder,
      });
      expect(getRouteAccess('/purchasing/price-history')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.pricebook.view'],
      });
      expect(getRouteAccess('/purchasing/factory')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.factory.view'],
      });
    });

    it('returns independent permissions for each /operations/price-book/:tab route and union for base routes', () => {
      const union = [
        'purchasing.pricebook.items.view',
        'purchasing.pricebook.matrix.view',
        'purchasing.rfq.view',
        'purchasing.pricebook.groups.view',
        'purchasing.pricebook.estimates.view',
        'purchasing.pricebook.margins.view',
        'purchasing.pricebook.view',
      ];
      expect(getRouteAccess('/operations/price-book/items')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.pricebook.items.view'],
      });
      expect(getRouteAccess('/operations/price-book/matrix')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.pricebook.matrix.view'],
      });
      expect(getRouteAccess('/operations/price-book/rfq')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.rfq.view'],
      });
      expect(getRouteAccess('/operations/price-book/groups')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.pricebook.groups.view'],
      });
      expect(getRouteAccess('/operations/price-book/estimates')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.pricebook.estimates.view'],
      });
      expect(getRouteAccess('/operations/price-book/margins')).toEqual({
        kind: 'permissions',
        permissions: ['purchasing.pricebook.margins.view'],
      });
      expect(getRouteAccess('/operations/price-book')).toEqual({
        kind: 'permissions',
        permissions: union,
      });
      expect(getRouteAccess('/purchasing/price-book')).toEqual({
        kind: 'permissions',
        permissions: union,
      });
    });

    it('returns correct permissions for basic operations routes', () => {
      expect(getRouteAccess('/operations/materials')).toEqual({
        kind: 'permissions',
        permissions: ['wms.materials.view:all'],
      });

      expect(getRouteAccess('/operations/dashboard')).toEqual({
        kind: 'permissions',
        permissions: ['wms.projects.view:all'],
      });
    });

    it('allows wms.warehouse_projects.view or wms.projects.view:all for /warehouse/projects and /warehouse/projects/:code', () => {
      const expected = ['wms.warehouse_projects.view', 'wms.projects.view:all'];
      expect(getRouteAccess('/warehouse/projects')).toEqual({
        kind: 'permissions',
        permissions: expected,
      });
      expect(getRouteAccess('/warehouse/projects/DA-2026-001')).toEqual({
        kind: 'permissions',
        permissions: expected,
      });
    });

    it('returns admin.users.view:all for /admin/error-logs', () => {
      expect(getRouteAccess('/admin/error-logs')).toEqual({
        kind: 'permissions',
        permissions: ['admin.users.view:all'],
      });
    });

    it('returns authenticated kind for root path', () => {
      expect(getRouteAccess('/')).toEqual({ kind: 'authenticated' });
    });

    it('returns unknown kind for unregistered routes', () => {
      expect(getRouteAccess('/unknown/route')).toEqual({ kind: 'unknown' });
      expect(getRouteAccess('/operations/non-existent-subpath')).toEqual({ kind: 'unknown' });
    });
  });

  describe('getRequiredPermissionsForPath', () => {
    it('returns permission array for /operations/services', () => {
      expect(getRequiredPermissionsForPath('/operations/services')).toEqual([
        'wms.services.view:all',
      ]);
    });

    it('returns BE-aligned permission arrays for material origins and price history', () => {
      expect(getRequiredPermissionsForPath('/operations/settings/material-origins')).toEqual([
        'wms.material_origins.view:all',
        'wms.materials.view:all',
      ]);
      expect(getRequiredPermissionsForPath('/purchasing/price-history')).toEqual([
        'purchasing.pricebook.view',
      ]);
    });

    it('returns empty array for authenticated-only routes', () => {
      expect(getRequiredPermissionsForPath('/')).toEqual([]);
    });

    it('returns null for unknown routes', () => {
      expect(getRequiredPermissionsForPath('/unknown/route')).toBeNull();
    });
  });

  describe('getFallbackRoute', () => {
    it('returns /operations/dashboard when user has wms.projects.view:all', () => {
      expect(getFallbackRoute(['wms.projects.view:all'])).toBe('/operations/dashboard');
    });

    it('returns /warehouse/dashboard-warehouse when user only has wms.dashboard.view', () => {
      expect(getFallbackRoute(['wms.dashboard.view'])).toBe('/warehouse/dashboard-warehouse');
    });

    it('returns /purchasing/dashboard when user only has purchasing.dashboard.view', () => {
      expect(getFallbackRoute(['purchasing.dashboard.view'])).toBe('/purchasing/dashboard');
    });

    it('returns /profile when user only has core.profile.view', () => {
      expect(getFallbackRoute(['core.profile.view'])).toBe('/profile');
    });

    it('returns /login when no permissions match', () => {
      expect(getFallbackRoute([])).toBe('/login');
    });

    it('returns /operations/dashboard for BOD and Department_Manager roles', () => {
      const bodPermissions = ['wms.projects.view:all', 'purchasing.plans.approve_l2', 'wms.prices.view'];
      const managerPermissions = ['wms.projects.view:all', 'purchasing.plans.approve_l1'];

      expect(getFallbackRoute(bodPermissions)).toBe('/operations/dashboard');
      expect(getFallbackRoute(managerPermissions)).toBe('/operations/dashboard');
    });
  });
});
