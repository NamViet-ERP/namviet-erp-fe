import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { operationsMenu } from '../../constants/sidebarMenus';
import { getRouteAccess } from '../../lib/routePermissions';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../..');

function readRepoFile(relPath: string): string {
  const fullPath = path.join(repoRoot, relPath);
  expect(fs.existsSync(fullPath), `${relPath} must exist`).toBe(true);
  return fs.readFileSync(fullPath, 'utf-8');
}

describe('Living Invariant: EPC Project vs Warehouse Project Separation', () => {
  it('Operations EPC, Purchasing, and Suppliers project links never route projectCode to /warehouse/projects/', () => {
    const epcAndProcurementFiles = [
      'src/pages/operations/projects/OperationsProjectsTable.tsx',
      'src/pages/operations/OperationsProjectsPage.tsx',
      'src/pages/purchasing/PurchaseDocumentsPage.tsx',
      'src/pages/purchasing/warranties/WarrantyRegistryPanel.tsx',
      'src/pages/suppliers/SupplierPriceHistoryPage.tsx',
      'src/pages/suppliers/payables/SupplierPayablesLinesTable.tsx',
      'src/pages/suppliers/payables/SupplierPayablesUpcomingTable.tsx',
    ];

    for (const relPath of epcAndProcurementFiles) {
      const source = readRepoFile(relPath);
      expect(
        source,
        `${relPath} must not point projectCode links to /warehouse/projects/`,
      ).not.toContain('/warehouse/projects/');
      expect(
        source,
        `${relPath} must link projectCode to /operations/project-list/`,
      ).toContain('/operations/project-list/');
    }

    // OperationsDashboardBoards: only Low Stock board keeps /warehouse/projects/, while OpenPoRows & Active Projects use /operations/project-list/
    const boardsSrc = readRepoFile('src/pages/operations/dashboard/OperationsDashboardBoards.tsx');
    const warehouseMatches = boardsSrc.match(/\/warehouse\/projects\//g) ?? [];
    expect(warehouseMatches).toHaveLength(1);
    const opsProjectMatches = boardsSrc.match(/\/operations\/project-list\//g) ?? [];
    expect(opsProjectMatches).toHaveLength(2);
  });

  it('ProjectDialogs.tsx never sets EMPTY_PM_ID or overwrites PM/client fields via projectsService.update', () => {
    const dialogsSrc = readRepoFile('src/pages/warehouse/projectDetail/ProjectDialogs.tsx');

    expect(dialogsSrc).not.toContain('EMPTY_PM_ID');
    expect(dialogsSrc).not.toContain('useUpdateProject(');
    expect(dialogsSrc).not.toContain('projectsService.update(');
    expect(dialogsSrc).not.toMatch(/pmName\s*:/);
    expect(dialogsSrc).toContain('useUpdateProjectWarehouseConfig');
  });

  it('/operations/project-list/:code requires wms.projects.view:all, keeps Danh sách dự án active in sidebar, and is registered in App.tsx', () => {
    expect(getRouteAccess('/operations/project-list/DA-2026-001')).toEqual({
      kind: 'permissions',
      permissions: ['wms.projects.view:all'],
    });

    const projectListMenu = operationsMenu.find(item => item.id === 'ops-project-list');
    const supplyProgressMenu = operationsMenu.find(item => item.id === 'ops-projects');
    expect(projectListMenu?.path).toBe('/operations/project-list');
    expect(supplyProgressMenu?.path).toBe('/operations/projects');

    const detailPathname = '/operations/project-list/DA-2026-001';
    expect(detailPathname.startsWith(`${projectListMenu!.path}/`)).toBe(true);
    expect(detailPathname.startsWith(`${supplyProgressMenu!.path}/`)).toBe(false);

    const appSrc = readRepoFile('src/App.tsx');
    const lazySrc = readRepoFile('src/routes/lazyPages.ts');
    expect(appSrc).toContain('/operations/project-list/:code');
    expect(lazySrc).toContain('OperationsProjectDetailPage');
  });
});
