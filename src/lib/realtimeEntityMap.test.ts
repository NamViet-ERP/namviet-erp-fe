import { describe, expect, it } from 'vitest';
import { queryKeys } from '../services/queryKeys';
import { getQueryKeysForRealtimeChanges } from './realtimeEntityMap';

describe('getQueryKeysForRealtimeChanges', () => {
  it('maps Import WarehouseTransaction changes and deduplicates keys with PurchaseOrder', () => {
    const result = getQueryKeysForRealtimeChanges([
      { entityType: 'WarehouseTransaction', changeKind: 'deleted', entityKey: 'NK-0039', subType: 'import' },
      { entityType: 'WarehouseTransactionItem', changeKind: 'deleted', subType: 'Import' },
      { entityType: 'PurchaseOrder', changeKind: 'updated', entityKey: 'PO-2026-039' },
    ]);

    expect(result).toContainEqual(queryKeys.imports.all);
    expect(result).toContainEqual(queryKeys.stock.matrix);
    expect(result).toContainEqual(queryKeys.projects.all);
    expect(result).toContainEqual(queryKeys.wmsNotifications.all);
    expect(result).toContainEqual(queryKeys.wmsReports.all);
    expect(result).toContainEqual(queryKeys.warehouseDashboard.all);
    expect(result).toContainEqual(queryKeys.lowStockAlerts.all);
    expect(result).toContainEqual(queryKeys.purchaseOrders.all);
    expect(result).toContainEqual(queryKeys.purchasePlans.all);
    expect(result).toContainEqual(queryKeys.arrivalPlans.all);
    expect(result).toContainEqual(queryKeys.factoryPurchasing.all);
    expect(result).toContainEqual(queryKeys.exports.all);
    expect(result).toContainEqual(queryKeys.purchasingDashboard.all);
    expect(result).toContainEqual(queryKeys.supplierPayables.all);
    expect(result).toContainEqual(queryKeys.suppliersDashboard.all);
    expect(result).toContainEqual(queryKeys.supplierSpend.all);

    const serialized = result.map(k => JSON.stringify(k));
    expect(new Set(serialized).size).toBe(serialized.length);
  });

  it('maps Export, Transfer, ExportReturn, and fallback WarehouseTransaction subtypes', () => {
    const exp = getQueryKeysForRealtimeChanges([
      { entityType: 'WarehouseTransaction', changeKind: 'updated', subType: 'Export' },
    ]);
    expect(exp).toContainEqual(queryKeys.exports.all);
    expect(exp).toContainEqual(queryKeys.exportReturns.all);
    expect(exp).not.toContainEqual(queryKeys.imports.all);

    const tf = getQueryKeysForRealtimeChanges([
      { entityType: 'WarehouseTransactionAttachment', changeKind: 'created', subType: 'Transfer' },
    ]);
    expect(tf).toContainEqual(queryKeys.transfers.all);
    expect(tf).toContainEqual(queryKeys.stock.matrix);
    expect(tf).not.toContainEqual(queryKeys.exports.all);

    const er = getQueryKeysForRealtimeChanges([
      { entityType: 'WarehouseTransaction', changeKind: 'approved', subType: 'ExportReturn' },
    ]);
    expect(er).toContainEqual(queryKeys.exportReturns.all);
    expect(er).toContainEqual(queryKeys.exports.all);
    expect(er).toContainEqual(queryKeys.wmsReports.all);

    const fallback = getQueryKeysForRealtimeChanges([
      { entityType: 'WarehouseTransaction', changeKind: 'updated', subType: null },
    ]);
    expect(fallback).toContainEqual(queryKeys.imports.all);
    expect(fallback).toContainEqual(queryKeys.exports.all);
    expect(fallback).toContainEqual(queryKeys.transfers.all);
    expect(fallback).toContainEqual(queryKeys.exportReturns.all);
  });

  it('maps Stocktake, HR, CSKH, Material, Supplier, and WmsSetting entities', () => {
    const stocktake = getQueryKeysForRealtimeChanges([
      { entityType: 'Stocktake', changeKind: 'updated' },
      { entityType: 'StocktakeItem', changeKind: 'updated' },
    ]);
    expect(stocktake).toEqual([
      queryKeys.stocktakes.all,
      queryKeys.stock.matrix,
      queryKeys.projects.all,
      queryKeys.wmsNotifications.all,
      queryKeys.wmsReports.all,
      queryKeys.warehouseDashboard.all,
    ]);

    const hr = getQueryKeysForRealtimeChanges([
      { entityType: 'Employee', changeKind: 'created' },
      { entityType: 'Candidate', changeKind: 'updated' },
      { entityType: 'RecruitmentBudget', changeKind: 'updated' },
    ]);
    expect(hr).toContainEqual(queryKeys.employees.all);
    expect(hr).toContainEqual(queryKeys.hrStaff.all);
    expect(hr).toContainEqual(queryKeys.candidates.all);
    expect(hr).toContainEqual(queryKeys.recruitmentBudget.all);
    expect(hr).toContainEqual(queryKeys.onboardingInvites.all);

    const cskh = getQueryKeysForRealtimeChanges([
      { entityType: 'ProjectBottleneck', changeKind: 'created' },
    ]);
    expect(cskh).toEqual([queryKeys.cskh.all, queryKeys.projects.all]);

    const material = getQueryKeysForRealtimeChanges([
      { entityType: 'MaterialCategory', changeKind: 'updated' },
    ]);
    expect(material).toContainEqual(queryKeys.materials.all);
    expect(material).toContainEqual(queryKeys.categories.tree);
    expect(material).toContainEqual(queryKeys.stock.matrix);

    const supplier = getQueryKeysForRealtimeChanges([
      { entityType: 'SupplierTierEvaluation', changeKind: 'updated' },
    ]);
    expect(supplier).toContainEqual(queryKeys.suppliers.all);
    expect(supplier).toContainEqual(queryKeys.warehouseSuppliers.poCreate);

    const setting = getQueryKeysForRealtimeChanges([
      { entityType: 'WmsSetting', changeKind: 'updated' },
    ]);
    expect(setting).toEqual([
      queryKeys.supplierModuleSettings.all,
      queryKeys.purchasingInstallmentSettings.all,
      queryKeys.purchasePriceBook.markupSettings,
      queryKeys.materialSortOrder.all,
      queryKeys.materials.all,
      queryKeys.stock.matrix,
      queryKeys.stock.companyAvailability,
      queryKeys.projects.all,
      queryKeys.purchasePlans.all,
      queryKeys.purchaseOrders.all,
      queryKeys.purchaseEstimates.all,
      queryKeys.purchasePriceBook.all,
      queryKeys.supplierPriceBook.all,
      queryKeys.supplierPriceHistory.all,
      queryKeys.imports.all,
      queryKeys.exports.all,
      queryKeys.transfers.all,
      queryKeys.exportReturns.all,
      queryKeys.defects.all,
      queryKeys.stocktakes.all,
      queryKeys.wmsReports.all,
      queryKeys.arrivalPlans.all,
      queryKeys.factoryPurchasing.all,
    ]);
  });

  it('normalizes generic suffixes on Identity entities', () => {
    const identity = getQueryKeysForRealtimeChanges([
      { entityType: 'IdentityUserRole<Guid>', changeKind: 'created' },
      { entityType: 'IdentityRoleClaim<Guid>', changeKind: 'updated' },
    ]);
    expect(identity).toEqual([
      queryKeys.adminUsers.all,
      queryKeys.roles.all,
      queryKeys.rolePermissions.all,
    ]);
    expect(queryKeys.rolePermissions.all).toEqual(['rolePermissions']);
    expect(
      getQueryKeysForRealtimeChanges([{ entityType: 'IdentityRoleClaim<Guid>', changeKind: 'updated' }]),
    ).toContainEqual(['rolePermissions']);
  });

  it('returns an empty array for unknown entities (no full-cache wipe)', () => {
    expect(
      getQueryKeysForRealtimeChanges([
        { entityType: 'UnknownDiagnosticAuditTable', changeKind: 'created' },
      ]),
    ).toEqual([]);
  });
});
