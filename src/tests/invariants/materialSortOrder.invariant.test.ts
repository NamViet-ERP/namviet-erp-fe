import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasAnyPermission } from '../../lib/permissions';
import { getQueryKeysForRealtimeChanges } from '../../lib/realtimeEntityMap';
import { getRequiredPermissionsForPath, getRouteAccess } from '../../lib/routePermissions';
import {
  sortByMaterialOrder,
  type MaterialSortOrderRule,
} from '../../lib/wms/materialSortOrder';
import { normalizeMaterialSortOrderSettings } from '../../services/materialSortOrderService';
import { queryKeys } from '../../services/queryKeys';
import {
  BOD_PERMISSIONS,
  DEPARTMENT_MANAGER_PERMISSIONS,
} from './bodAndDepartmentManagerRoles.invariant.test';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../..');

describe('Living Invariant: Global Material Prefix Sort Order & Settings UI', () => {
  it('routePermissions allow wms.categories.view:all or wms.materials.view:all on material-sort-order settings routes', () => {
    const expected = ['wms.categories.view:all', 'wms.materials.view:all'];

    for (const route of [
      '/operations/settings/material-sort-order',
      '/warehouse/settings/material-sort-order',
    ]) {
      expect(getRequiredPermissionsForPath(route)).toEqual(expected);
      const access = getRouteAccess(route);
      expect(access.kind).toBe('permissions');
      if (access.kind === 'permissions') {
        expect(hasAnyPermission(['wms.categories.view:all'], access.permissions)).toBe(true);
        expect(hasAnyPermission(['wms.materials.view:all'], access.permissions)).toBe(true);
        expect(hasAnyPermission(['wms.projects.view:all'], access.permissions)).toBe(false);
        expect(hasAnyPermission(BOD_PERMISSIONS, access.permissions)).toBe(true);
        expect(hasAnyPermission(DEPARTMENT_MANAGER_PERMISSIONS, access.permissions)).toBe(true);
      }
    }
  });

  it('App.tsx and SettingsPage.tsx wire the 4th tab Thứ tự vật tư with whitespace-nowrap', () => {
    const appSrc = fs.readFileSync(path.join(repoRoot, 'src/App.tsx'), 'utf-8');
    expect(appSrc).toContain(
      '<Route path="/operations/settings/material-sort-order" element={<Pages.SettingsPage />} />',
    );
    expect(appSrc).toContain(
      '<Route path="/warehouse/settings/material-sort-order" element={<Navigate to="/operations/settings/material-sort-order" replace />} />',
    );

    const settingsSrc = fs.readFileSync(
      path.join(repoRoot, 'src/pages/warehouse/SettingsPage.tsx'),
      'utf-8',
    );
    expect(settingsSrc).toContain('/operations/settings/material-sort-order');
    expect(settingsSrc).toContain('Thứ tự vật tư');
    expect(settingsSrc).toContain('whitespace-nowrap');
    expect(settingsSrc).toContain('<MaterialSortOrderSettingsPanel />');
  });

  it('enforces Longest-Prefix Match (BAO-ONG > BAO), drag priority (PK after TH & BAO-ONG), and natural ordering', () => {
    const rules: MaterialSortOrderRule[] = [
      { prefix: 'TH', label: 'Thép', sortOrder: 1, isActive: true },
      { prefix: 'BAO-ONG', label: 'Bông ống', sortOrder: 2, isActive: true },
      { prefix: 'BAO', label: 'Bảo ôn', sortOrder: 3, isActive: true },
      { prefix: 'PK', label: 'Phụ kiện', sortOrder: 4, isActive: true },
    ];

    const input = [
      'PK-CO90',
      'BAO-CUON-50',
      'BAO-ONG-DN100',
      'PK0212',
      'TH-10',
      'BAO-ONG-DN20',
      'TH-2',
    ];

    const sorted = sortByMaterialOrder(input, rules, code => code);

    expect(sorted).toEqual([
      'TH-2',
      'TH-10',
      'BAO-ONG-DN20',
      'BAO-ONG-DN100',
      'BAO-CUON-50',
      'PK0212',
      'PK-CO90',
    ]);
  });

  it('preserves zero mock resurrection when config is empty', () => {
    const normalizedNull = normalizeMaterialSortOrderSettings(null);
    const normalizedEmpty = normalizeMaterialSortOrderSettings({ rules: [] });

    expect(normalizedNull.rules).toEqual([]);
    expect(normalizedEmpty.rules).toEqual([]);

    const panelSrc = fs.readFileSync(
      path.join(repoRoot, 'src/pages/warehouse/MaterialSortOrderSettingsPanel.tsx'),
      'utf-8',
    );
    expect(panelSrc).not.toMatch(/SEED_|mockRules|DEFAULT_SORT_RULES/);
    expect(panelSrc).toContain('EmptyState');
  });

  it('maps WmsSetting realtime changes to materialSortOrder and material/voucher query keys', () => {
    const keys = getQueryKeysForRealtimeChanges([
      { entityType: 'WmsSetting', changeKind: 'updated' },
    ]);

    expect(keys).toContainEqual(queryKeys.materialSortOrder.all);
    expect(keys).toContainEqual(queryKeys.materials.all);
    expect(keys).toContainEqual(queryKeys.stock.matrix);
    expect(keys).toContainEqual(queryKeys.purchasePlans.all);
    expect(keys).toContainEqual(queryKeys.purchaseOrders.all);
    expect(keys).toContainEqual(queryKeys.supplierPriceBook.all);
  });

  it('SettingsPage and MaterialSortOrderSettingsPanel strictly conform to Design System tokens (zero hex/palette/rgba)', () => {
    for (const relPath of [
      'src/pages/warehouse/SettingsPage.tsx',
      'src/pages/warehouse/MaterialSortOrderSettingsPanel.tsx',
    ]) {
      const src = fs.readFileSync(path.join(repoRoot, relPath), 'utf-8');
      expect(src, `${relPath} raw hex`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(src, `${relPath} Tailwind palette`).not.toMatch(
        /\b(?:bg|text|border|ring|divide|from|to|via)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}\b/,
      );
      expect(src, `${relPath} dark:` ).not.toMatch(/\bdark:/);
      expect(src, `${relPath} rgba(`).not.toMatch(/\brgba\(/i);
      expect(src, `${relPath} arbitrary font px`).not.toMatch(/\btext-\[\d+px\]/);
      expect(src, `${relPath} primary opacity`).not.toMatch(/\[var\(--md-primary\)\]\/\d+/);
    }
  });
});
