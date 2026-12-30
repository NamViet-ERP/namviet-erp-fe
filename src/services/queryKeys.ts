/** Centralized TanStack Query keys — keeps cache invalidation consistent. */
export const queryKeys = {
  imports: {
    all: ['imports'] as const,
    detail: (id: string) => ['imports', id] as const,
  },
  exports: {
    all: ['exports'] as const,
    detail: (id: string) => ['exports', id] as const,
  },
  transfers: {
    all: ['transfers'] as const,
    detail: (id: string) => ['transfers', id] as const,
  },
  exportReturns: {
    all: ['exportReturns'] as const,
    detail: (id: string) => ['exportReturns', id] as const,
    /** Prefix chung cho các query "returnable" — dùng khi invalidate cả nhóm. */
    returnable: ['exportReturns', 'returnable'] as const,
    returnableExports: (projectCode: string, excludeReturnId?: string) =>
      ['exportReturns', 'returnable', 'exports', projectCode, excludeReturnId ?? ''] as const,
    returnableLines: (sourceExportId: string, excludeReturnId?: string) =>
      ['exportReturns', 'returnable', 'lines', sourceExportId, excludeReturnId ?? ''] as const,
  },
  defects: {
    all: ['defects'] as const,
    detail: (id: string) => ['defects', id] as const,
    eligiblePos: ['defects', 'eligiblePos'] as const,
    poPreview: (poCode: string) => ['defects', 'poPreview', poCode] as const,
    stockPreview: (projectCode: string) => ['defects', 'stockPreview', projectCode] as const,
  },
  candidates: {
    all: ['candidates'] as const,
    detail: (id: string) => ['candidates', id] as const,
  },
  recruitmentPlans: {
    all: ['recruitmentPlans'] as const,
  },
  recruitmentDashboard: {
    all: ['recruitmentDashboard'] as const,
    kpi: ['recruitmentDashboard', 'kpi'] as const,
    trend: ['recruitmentDashboard', 'trend'] as const,
    bySource: ['recruitmentDashboard', 'bySource'] as const,
    byPosition: ['recruitmentDashboard', 'byPosition'] as const,
    costBySource: ['recruitmentDashboard', 'costBySource'] as const,
  },
  recruitmentCalendar: {
    all: ['recruitmentCalendar'] as const,
  },
  recruitmentCosts: {
    all: ['recruitmentCosts'] as const,
    summary: ['recruitmentCosts', 'summary'] as const,
  },
  recruitmentReports: {
    all: ['recruitmentReports'] as const,
    summary: ['recruitmentReports', 'summary'] as const,
  },
  recruitmentBudget: {
    all: ['recruitmentBudget'] as const,
    year: (year: number) => ['recruitmentBudget', year] as const,
  },
  employees: {
    all: ['employees'] as const,
    detail: (id: string) => ['employees', id] as const,
  },
  /** Admin identity accounts — separate from HR employees list. */
  adminUsers: {
    all: ['adminUsers'] as const,
    detail: (id: string, source: string) => ['adminUsers', 'detail', id, source] as const,
  },
  adminErrorLogs: {
    all: ['adminErrorLogs'] as const,
    list: (params: object) => ['adminErrorLogs', 'list', params] as const,
    detail: (id: number | string) => ['adminErrorLogs', 'detail', String(id)] as const,
  },
  adminMaintenance: {
    status: ['adminMaintenance', 'status'] as const,
  },
  onboardingInvites: {
    all: ['onboardingInvites'] as const,
    validate: (token: string) => ['onboardingInvites', 'validate', token] as const,
  },
  stocktakes: {
    all: ['stocktakes'] as const,
    detail: (id: string) => ['stocktakes', id] as const,
  },
  positions: {
    all: ['positions'] as const,
  },
  hrStaff: {
    all: ['hrStaff'] as const,
  },
  roles: {
    all: ['roles'] as const,
  },
  rolePermissions: {
    all: ['rolePermissions'] as const,
    catalog: ['rolePermissions', 'catalog'] as const,
    role: (code: string) => ['rolePermissions', code] as const,
  },
  stock: {
    matrix: ['stock', 'matrix'] as const,
    warehouseInventory: (warehouseId: string) => ['stock', 'warehouse', warehouseId] as const,
    companyAvailability: ['stock', 'company-availability'] as const,
  },
  categories: {
    tree: ['categories', 'tree'] as const,
  },
  materialUnits: {
    all: ['materialUnits'] as const,
  },
  materialOrigins: {
    all: ['materialOrigins'] as const,
  },
  materialRegions: {
    all: ['materialRegions'] as const,
  },
  materialBrands: {
    all: ['materialBrands'] as const,
  },
  materialSortOrder: {
    all: ['materialSortOrder'] as const,
    scan: ['materialSortOrder', 'scan'] as const,
  },
  projects: {
    all: ['projects'] as const,
    detail: (code: string) => ['projects', code] as const,
    inventory: (code: string) => ['projects', code, 'inventory'] as const,
    ledger: (code: string) => ['projects', code, 'ledger'] as const,
    costBreakdown: (code: string) => ['projects', code, 'cost-breakdown'] as const,
    constructionTasks: (projectCode?: string) =>
      ['projects', 'construction-tasks', projectCode ?? 'all'] as const,
    purchasingProgress: (projectCode?: string) =>
      ['projects', 'purchasing-progress', projectCode ?? 'all'] as const,
    personnel: ['projects', 'personnel'] as const,
  },
  materials: {
    all: ['materials'] as const,
    detail: (code: string) => ['materials', code] as const,
  },
  suppliers: {
    all: ['suppliers'] as const,
  },
  supplierGroups: {
    all: ['supplierGroups'] as const,
    members: (groupId: number) => ['supplierGroups', groupId, 'members'] as const,
    ofSupplier: (supplierId: number) => ['supplierGroups', 'ofSupplier', supplierId] as const,
  },
  supplierContacts: {
    all: ['supplierContacts'] as const,
  },
  supplierEvaluations: {
    all: ['supplierEvaluations'] as const,
    detail: (id: number) => ['supplierEvaluations', id] as const,
  },
  supplierDeliveryEvaluations: {
    all: ['supplierDeliveryEvaluations'] as const,
  },
  supplierBlacklist: {
    all: ['supplierBlacklist'] as const,
  },

  supplierModuleSettings: {
    all: ['supplierModuleSettings'] as const,
  },
  suppliersDashboard: {
    all: ['suppliersDashboard'] as const,
    detail: (params: object) => ['suppliersDashboard', params] as const,
  },
  supplierSpend: {
    all: ['supplierSpend'] as const,
  },
  supplierPayables: {
    all: ['supplierPayables'] as const,
    report: (params: object) => ['supplierPayables', 'report', params] as const,
    snapshot: (supplierId: number) => ['supplierPayables', 'snapshot', supplierId] as const,
  },
  supplierPriceHistory: {
    all: ['supplierPriceHistory'] as const,
  },
  supplierPriceBook: {
    all: ['supplierPriceBook'] as const,
    list: (params: object) => ['supplierPriceBook', 'list', params] as const,
    history: (materialCode: string, supplierId?: number | null) =>
      ['supplierPriceBook', 'history', materialCode, supplierId ?? 'all'] as const,
    suggest: (materialCode: string, supplierId?: number | null, asOfDate?: string) =>
      ['supplierPriceBook', 'suggest', materialCode, supplierId ?? 'all', asOfDate ?? 'today'] as const,
    latestPurchase: (materialCode: string, supplierId?: number | null) =>
      ['supplierPriceBook', 'latestPurchase', materialCode, supplierId ?? 'all'] as const,
    settings: ['supplierPriceBook', 'settings'] as const,
  },
  purchasePlans: {
    all: ['purchasePlans'] as const,
    detail: (code: string) => ['purchasePlans', code] as const,
    revisions: (code: string) => ['purchasePlans', code, 'revisions'] as const,
    variance: (planCode?: string, projectCode?: string) =>
      ['purchasePlans', 'variance', planCode ?? '', projectCode ?? ''] as const,
  },
  factoryPurchasing: {
    all: ['purchasing', 'factory'] as const,
    summary: ['purchasing', 'factory', 'summary'] as const,
    stock: ['purchasing', 'factory', 'stock'] as const,
    projectPlanLines: (projectCode: string, warehouseScope = 'factory') =>
      ['purchasing', 'factory', 'project-plan-lines', projectCode, warehouseScope] as const,
    projectExports: (params?: {
      projectCode?: string;
      exportPurpose?: string;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
    }) =>
      [
        'purchasing',
        'factory',
        'project-exports',
        params?.projectCode ?? '',
        params?.exportPurpose ?? '',
        params?.dateFrom ?? '',
        params?.dateTo ?? '',
        params?.search ?? '',
      ] as const,
  },
  arrivalPlans: {
    all: ['arrivalPlans'] as const,
    list: (
      daysAhead: number | null,
      params?: { projectCode?: string; lineStatus?: string; overdueLookbackDays?: number },
    ) =>
      [
        'arrivalPlans',
        daysAhead,
        params?.projectCode ?? '',
        params?.lineStatus ?? '',
        params?.overdueLookbackDays ?? '',
      ] as const,
  },
  purchaseOrders: {
    all: ['purchaseOrders'] as const,
    detail: (code: string) => ['purchaseOrders', code] as const,
    attachments: (code: string) => ['purchaseOrders', code, 'attachments'] as const,
    comments: (code: string) => ['purchaseOrders', code, 'comments'] as const,
    revisions: (code: string) => ['purchaseOrders', code, 'revisions'] as const,
  },
  purchasePayments: {
    all: ['purchasePayments'] as const,
    detail: (code: string) => ['purchasePayments', code] as const,
  },
  purchasePaymentPlans: {
    all: ['purchasePaymentPlans'] as const,
    nextStage: (poCode: string) => ['purchasePaymentPlans', 'nextStage', poCode] as const,
  },
  wmsNotifications: {
    all: ['wms-notifications'] as const,
    pending: ['wms-notifications', 'pending'] as const,
    history: (limit = 30) => ['wms-notifications', 'history', limit] as const,
  },
  purchasingDashboard: {
    all: ['purchasingDashboard'] as const,
    summary: (params: object) => ['purchasingDashboard', 'summary', params] as const,
    chart: (params: object) => ['purchasingDashboard', 'chart', params] as const,
    activity: (params: object) => ['purchasingDashboard', 'activity', params] as const,
    actors: (params: object) => ['purchasingDashboard', 'actors', params] as const,
  },
  purchaseEstimates: {
    all: ['purchasing', 'estimates'] as const,
  },
  purchaseContracts: {
    all: ['purchasing', 'contracts'] as const,
  },
  purchaseWarranties: {
    all: ['purchasing', 'warranties'] as const,
  },
  purchaseDocuments: {
    all: ['purchasing', 'documents'] as const,
  },
  purchasePriceBook: {
    all: ['purchasing', 'price-book'] as const,
    markupSettings: ['purchasing', 'markup-settings'] as const,
  },
  purchasingDocTypes: {
    all: ['purchasing', 'doc-types'] as const,
    list: (activeOnly?: boolean, search?: string) =>
      ['purchasing', 'doc-types', activeOnly ?? false, search ?? ''] as const,
  },
  purchasingInstallmentSettings: {
    all: ['purchasing', 'settings', 'installments'] as const,
  },
  purchaseRfq: {
    all: ['purchasing', 'rfq'] as const,
  },
  wmsReports: {
    all: ['wms-reports'] as const,
    movement: (dateFrom: string, dateTo: string) =>
      ['wms-reports', 'movement', dateFrom, dateTo] as const,
    stock: (projectCode: string) => ['wms-reports', 'stock', projectCode] as const,
    pending: ['wms-reports', 'pending'] as const,
    accountingSummary: (dateFrom: string, dateTo: string) =>
      ['wms-reports', 'accounting-summary', dateFrom, dateTo] as const,
    companyTotal: (dateFrom: string, dateTo: string) =>
      ['wms-reports', 'company-total', dateFrom, dateTo] as const,
    projectXntSummary: (dateFrom: string, dateTo: string, projectCode: string, sourceType: string) =>
      ['wms-reports', 'project-xnt-summary', dateFrom, dateTo, projectCode, sourceType] as const,
    projectXntDetail: (dateFrom: string, dateTo: string, projectCode: string, sourceType: string) =>
      ['wms-reports', 'project-xnt-detail', dateFrom, dateTo, projectCode, sourceType] as const,
  },
  lowStockAlerts: {
    all: ['wms-alerts', 'low-stock'] as const,
    list: (projectCode: string, limit: number) =>
      ['wms-alerts', 'low-stock', projectCode, limit] as const,
  },
  warehouseDashboard: {
    all: ['dashboard', 'warehouse'] as const,
  },
  hrDepartments: {
    all: ['hr', 'departments'] as const,
  },
  hrBranches: {
    all: ['hr', 'branches'] as const,
  },
  warehouseSuppliers: {
    poCreate: ['warehouse-suppliers', 'po-create'] as const,
  },
  cskh: {
    all: ['cskh'] as const,
    bottlenecks: (projectCode: string) => ['cskh', projectCode, 'bottlenecks'] as const,
    requests: (projectCode: string) => ['cskh', projectCode, 'requests'] as const,
    meetings: (projectCode: string) => ['cskh', projectCode, 'meetings'] as const,
    documents: (projectCode: string) => ['cskh', projectCode, 'documents'] as const,
    snapshots: (projectCode: string) => ['cskh', projectCode, 'snapshots'] as const,
    masterData: ['cskh', 'masterData'] as const,
    profiles: ['cskh', 'profiles'] as const,
  },
  serviceExpenseItems: {
    all: ['serviceExpenseItems'] as const,
    list: (params?: unknown) => ['serviceExpenseItems', 'list', params] as const,
    detail: (id: number) => ['serviceExpenseItems', 'detail', id] as const,
  },
} as const;
