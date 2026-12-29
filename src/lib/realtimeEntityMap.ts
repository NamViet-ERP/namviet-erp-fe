import type { RealtimeEntityChange } from './activityHub';
import { queryKeys } from '../services/queryKeys';

type QueryKeyPrefix = readonly unknown[];

const WAREHOUSE_TRANSACTION_ENTITIES = new Set([
  'WarehouseTransaction',
  'WarehouseTransactionItem',
  'WarehouseTransactionAttachment',
]);

const IMPORT_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.imports.all,
  queryKeys.stock.matrix,
  queryKeys.projects.all,
  queryKeys.wmsNotifications.all,
  queryKeys.wmsReports.all,
  queryKeys.warehouseDashboard.all,
  queryKeys.lowStockAlerts.all,
  queryKeys.purchaseOrders.all,
  queryKeys.purchasePlans.all,
  queryKeys.arrivalPlans.all,
  queryKeys.factoryPurchasing.all,
  queryKeys.exports.all,
];

const EXPORT_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.exports.all,
  queryKeys.stock.matrix,
  queryKeys.projects.all,
  queryKeys.wmsNotifications.all,
  queryKeys.wmsReports.all,
  queryKeys.warehouseDashboard.all,
  queryKeys.lowStockAlerts.all,
  queryKeys.exportReturns.all,
];

const TRANSFER_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.transfers.all,
  queryKeys.stock.matrix,
  queryKeys.projects.all,
  queryKeys.wmsNotifications.all,
  queryKeys.wmsReports.all,
  queryKeys.warehouseDashboard.all,
];

const EXPORT_RETURN_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.exportReturns.all,
  queryKeys.exports.all,
  queryKeys.stock.matrix,
  queryKeys.projects.all,
  queryKeys.wmsNotifications.all,
  queryKeys.wmsReports.all,
];

const WAREHOUSE_FALLBACK_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.imports.all,
  queryKeys.exports.all,
  queryKeys.transfers.all,
  queryKeys.exportReturns.all,
  queryKeys.stock.matrix,
  queryKeys.wmsNotifications.all,
  queryKeys.warehouseDashboard.all,
];

const PURCHASE_ORDER_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchaseOrders.all,
  queryKeys.purchasePlans.all,
  queryKeys.purchasingDashboard.all,
  queryKeys.imports.all,
  queryKeys.arrivalPlans.all,
  queryKeys.factoryPurchasing.all,
  queryKeys.supplierPayables.all,
  queryKeys.suppliersDashboard.all,
  queryKeys.supplierSpend.all,
  queryKeys.wmsNotifications.all,
];

const PURCHASE_PLAN_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchasePlans.all,
  queryKeys.purchasingDashboard.all,
  queryKeys.projects.all,
  queryKeys.factoryPurchasing.all,
  queryKeys.arrivalPlans.all,
];

const PURCHASE_PAYMENT_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchasePayments.all,
  queryKeys.purchasePaymentPlans.all,
  queryKeys.purchaseOrders.all,
  queryKeys.purchasingDashboard.all,
  queryKeys.supplierPayables.all,
  queryKeys.suppliersDashboard.all,
  queryKeys.supplierSpend.all,
  queryKeys.purchasingDocTypes.all,
];

const PURCHASE_DEFECT_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.defects.all,
  queryKeys.purchaseOrders.all,
  queryKeys.imports.all,
  queryKeys.stock.matrix,
  queryKeys.wmsNotifications.all,
];

const PURCHASE_ESTIMATE_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchaseEstimates.all,
  queryKeys.purchasingDashboard.all,
  queryKeys.wmsNotifications.all,
];

const PURCHASE_CONTRACT_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchaseContracts.all,
  queryKeys.purchasingDashboard.all,
];

const PURCHASE_WARRANTY_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchaseWarranties.all,
  queryKeys.purchasingDashboard.all,
];

const PURCHASE_RFQ_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchaseRfq.all,
  queryKeys.purchasePlans.all,
];

const PURCHASE_PRICE_BOOK_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.purchasePriceBook.all,
];

const SUPPLIER_PRICE_ENTRY_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.supplierPriceBook.all,
  queryKeys.supplierPriceHistory.all,
];

const SUPPLIER_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.suppliers.all,
  queryKeys.supplierGroups.all,
  queryKeys.supplierContacts.all,
  queryKeys.supplierEvaluations.all,
  queryKeys.supplierDeliveryEvaluations.all,
  queryKeys.supplierBlacklist.all,
  queryKeys.suppliersDashboard.all,
  queryKeys.warehouseSuppliers.poCreate,
];

const STOCKTAKE_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.stocktakes.all,
  queryKeys.stock.matrix,
  queryKeys.projects.all,
  queryKeys.wmsNotifications.all,
  queryKeys.wmsReports.all,
  queryKeys.warehouseDashboard.all,
];

const PROJECT_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.projects.all,
  queryKeys.stock.matrix,
  queryKeys.warehouseDashboard.all,
  queryKeys.wmsReports.all,
  queryKeys.lowStockAlerts.all,
  queryKeys.cskh.all,
];

const CSKH_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.cskh.all,
  queryKeys.projects.all,
];

const MATERIAL_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.materials.all,
  queryKeys.categories.tree,
  queryKeys.materialUnits.all,
  queryKeys.materialOrigins.all,
  queryKeys.materialRegions.all,
  queryKeys.materialBrands.all,
  queryKeys.stock.matrix,
];

const SERVICE_EXPENSE_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.serviceExpenseItems.all,
];

const WMS_SETTING_KEYS: readonly QueryKeyPrefix[] = [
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
];

const HR_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.employees.all,
  queryKeys.hrStaff.all,
  queryKeys.hrDepartments.all,
  queryKeys.hrBranches.all,
  queryKeys.positions.all,
  queryKeys.candidates.all,
  queryKeys.recruitmentPlans.all,
  queryKeys.recruitmentDashboard.all,
  queryKeys.recruitmentCalendar.all,
  queryKeys.recruitmentCosts.all,
  queryKeys.recruitmentReports.all,
  queryKeys.recruitmentBudget.all,
  queryKeys.onboardingInvites.all,
];

const IDENTITY_KEYS: readonly QueryKeyPrefix[] = [
  queryKeys.adminUsers.all,
  queryKeys.roles.all,
  queryKeys.rolePermissions.all,
];

const ENTITY_TO_QUERY_KEYS: Record<string, readonly QueryKeyPrefix[]> = {
  PurchaseOrder: PURCHASE_ORDER_KEYS,
  PurchaseOrderItem: PURCHASE_ORDER_KEYS,
  PurchaseOrderAttachment: PURCHASE_ORDER_KEYS,
  PurchaseOrderComment: PURCHASE_ORDER_KEYS,
  PurchaseOrderInstallment: PURCHASE_ORDER_KEYS,
  PurchaseOrderInstallmentDocument: PURCHASE_ORDER_KEYS,
  PurchaseOrderRevision: PURCHASE_ORDER_KEYS,

  PurchasePlan: PURCHASE_PLAN_KEYS,
  PurchasePlanLine: PURCHASE_PLAN_KEYS,
  PurchasePlanLineQuote: PURCHASE_PLAN_KEYS,
  PurchasePlanRevision: PURCHASE_PLAN_KEYS,

  PurchasePayment: PURCHASE_PAYMENT_KEYS,
  PurchasePaymentDocType: PURCHASE_PAYMENT_KEYS,

  PurchaseDefect: PURCHASE_DEFECT_KEYS,
  PurchaseDefectItem: PURCHASE_DEFECT_KEYS,
  PurchaseDefectAttachment: PURCHASE_DEFECT_KEYS,

  PurchaseEstimate: PURCHASE_ESTIMATE_KEYS,
  PurchaseEstimateVersion: PURCHASE_ESTIMATE_KEYS,
  PurchaseEstimateLine: PURCHASE_ESTIMATE_KEYS,
  PurchaseEstimateProposal: PURCHASE_ESTIMATE_KEYS,
  PurchaseEstimateApproval: PURCHASE_ESTIMATE_KEYS,

  PurchaseContract: PURCHASE_CONTRACT_KEYS,

  PurchaseWarranty: PURCHASE_WARRANTY_KEYS,
  PurchaseWarrantyClaim: PURCHASE_WARRANTY_KEYS,
  PurchaseWarrantyClaimAttachment: PURCHASE_WARRANTY_KEYS,

  PurchaseRfqQuote: PURCHASE_RFQ_KEYS,

  PurchaseSellPrice: PURCHASE_PRICE_BOOK_KEYS,
  PurchaseItemEstimatePrice: PURCHASE_PRICE_BOOK_KEYS,

  SupplierPriceEntry: SUPPLIER_PRICE_ENTRY_KEYS,

  Supplier: SUPPLIER_KEYS,
  SupplierGroup: SUPPLIER_KEYS,
  SupplierGroupMember: SUPPLIER_KEYS,
  SupplierContact: SUPPLIER_KEYS,
  SupplierAttachment: SUPPLIER_KEYS,
  SupplierEvaluation: SUPPLIER_KEYS,
  SupplierDeliveryEvaluation: SUPPLIER_KEYS,
  SupplierTierEvaluation: SUPPLIER_KEYS,

  Stocktake: STOCKTAKE_KEYS,
  StocktakeItem: STOCKTAKE_KEYS,

  Project: PROJECT_KEYS,
  ProjectWarehouseKeeper: PROJECT_KEYS,
  ProjectConstructionTask: PROJECT_KEYS,
  ProjectGanttSnapshot: PROJECT_KEYS,
  ProjectGanttSnapshotItem: PROJECT_KEYS,
  ProjectInventory: PROJECT_KEYS,
  ProjectMaterialLoan: PROJECT_KEYS,
  ProjectBom: PROJECT_KEYS,
  ConsumableQuota: PROJECT_KEYS,
  WmsWarehouse: PROJECT_KEYS,
  WarehouseInventory: PROJECT_KEYS,
  InventoryReservation: PROJECT_KEYS,

  ProjectDocument: CSKH_KEYS,
  ProjectBottleneck: CSKH_KEYS,
  ProjectRequest: CSKH_KEYS,
  ProjectMeeting: CSKH_KEYS,
  ProjectMeetingAction: CSKH_KEYS,

  Material: MATERIAL_KEYS,
  MaterialCategory: MATERIAL_KEYS,
  MaterialUnit: MATERIAL_KEYS,
  MaterialOrigin: MATERIAL_KEYS,
  MaterialRegion: MATERIAL_KEYS,
  MaterialBrand: MATERIAL_KEYS,
  ProductBarcode: MATERIAL_KEYS,
  Conversion: MATERIAL_KEYS,
  ConversionItem: MATERIAL_KEYS,

  ServiceExpenseCategory: SERVICE_EXPENSE_KEYS,
  ServiceExpenseItem: SERVICE_EXPENSE_KEYS,

  WmsSetting: WMS_SETTING_KEYS,

  Employee: HR_KEYS,
  LaborContract: HR_KEYS,
  Appointment: HR_KEYS,
  HrTransfer: HR_KEYS,
  Branch: HR_KEYS,
  Department: HR_KEYS,
  Position: HR_KEYS,
  RecruitmentPosition: HR_KEYS,
  RecruitmentPlan: HR_KEYS,
  Candidate: HR_KEYS,
  CandidateStage: HR_KEYS,
  Onboard: HR_KEYS,
  RecruitmentCost: HR_KEYS,
  RecruitmentBudget: HR_KEYS,
  EmployeeOnboardingInvite: HR_KEYS,
  LeaveType: HR_KEYS,
  LeaveRequest: HR_KEYS,
  LeaveBalance: HR_KEYS,
  Attendance: HR_KEYS,
  AttendanceSummary: HR_KEYS,
  SocialInsuranceRecord: HR_KEYS,
  SocialInsuranceTask: HR_KEYS,
  Reward: HR_KEYS,
  KpiDefinition: HR_KEYS,
  KpiRecord: HR_KEYS,
  AdminRequest: HR_KEYS,
  Notification: HR_KEYS,

  ApplicationUser: IDENTITY_KEYS,
  ApplicationRole: IDENTITY_KEYS,
  IdentityUserRole: IDENTITY_KEYS,
  IdentityRoleClaim: IDENTITY_KEYS,
};

function normalizeEntityType(raw: string): string {
  const trimmed = raw.trim();
  const ltIndex = trimmed.indexOf('<');
  const withoutGeneric = ltIndex >= 0 ? trimmed.slice(0, ltIndex) : trimmed;
  const tickIndex = withoutGeneric.indexOf('`');
  return (tickIndex >= 0 ? withoutGeneric.slice(0, tickIndex) : withoutGeneric).trim();
}

function resolveWarehouseTransactionKeys(subType?: string | null): readonly QueryKeyPrefix[] {
  const normalized = (subType ?? '').trim().toLowerCase();
  if (normalized === 'import') return IMPORT_KEYS;
  if (normalized === 'export') return EXPORT_KEYS;
  if (normalized === 'transfer') return TRANSFER_KEYS;
  if (normalized === 'exportreturn') return EXPORT_RETURN_KEYS;
  return WAREHOUSE_FALLBACK_KEYS;
}

function resolveEntityKeys(change: RealtimeEntityChange): readonly QueryKeyPrefix[] {
  const entityType = normalizeEntityType(change.entityType ?? '');
  if (!entityType) return [];
  if (WAREHOUSE_TRANSACTION_ENTITIES.has(entityType)) {
    return resolveWarehouseTransactionKeys(change.subType);
  }
  return ENTITY_TO_QUERY_KEYS[entityType] ?? [];
}

/**
 * Maps backend `data.changed` entity changes to deduplicated TanStack Query key prefixes.
 * Unknown entity types yield nothing (never wipes the entire cache).
 */
export function getQueryKeysForRealtimeChanges(
  changes: RealtimeEntityChange[],
): readonly QueryKeyPrefix[] {
  const deduped = new Map<string, QueryKeyPrefix>();

  for (const change of changes) {
    const keys = resolveEntityKeys(change);
    for (const key of keys) {
      const signature = JSON.stringify(key);
      if (!deduped.has(signature)) {
        deduped.set(signature, key);
      }
    }
  }

  return [...deduped.values()];
}
