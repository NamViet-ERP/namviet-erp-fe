import { HRM_MODULE_ENABLED } from '../../constants/sidebarMenus';
import type { PermissionCatalogEntryApiDto } from '../../services/rolePermissionsService';
import { foldVietnameseText, matchesVietnameseSearch } from '../vietnamese';

export interface PermissionResourceGroup {
  resource: string;
  resourceLabel: string;
  sidebarPath?: string;
  description?: string;
  entries: PermissionCatalogEntryApiDto[];
}

export interface PermissionModuleGroup {
  module: string;
  moduleLabel: string;
  isHiddenMenu?: boolean;
  resources: PermissionResourceGroup[];
}

export type ActionType =
  | 'view'
  | 'create'
  | 'import'
  | 'update'
  | 'submit'
  | 'approve_l1'
  | 'approve_l2'
  | 'approve'
  | 'reject'
  | 'unapprove'
  | 'place'
  | 'pay'
  | 'export'
  | 'price'
  | 'lock'
  | 'delete'
  | 'other';

export interface ActionBadgeInfo {
  type: ActionType;
  label: string;
  tooltip: string;
  badgeClass: string;
  isSensitive: boolean;
}

const MODULE_LABELS: Record<string, string> = {
  Overview: 'Trang chủ & Cá nhân',
  Executive: 'Điều hành',
  Operations: 'Dự án',
  Purchasing: 'Mua hàng',
  Suppliers: 'Nhà cung cấp',
  SupplierPriceBook: 'Sổ giá NCC',
  Warehouse: 'Kho hàng',
  CSKH: 'CSKH - Sau bán',
  System: 'Hệ thống',
  HRM: 'Nhân sự',
  // Legacy backend module fallbacks
  Core: 'Trang chủ & Cá nhân',
  Admin: 'Hệ thống',
  WMS: 'Kho hàng',
};

const HIDDEN_MENU_MODULES = new Set(['HRM']);

interface ResourceMeta {
  label: string;
  sidebarPath?: string;
  description?: string;
}

const SIDEBAR_RESOURCE_META: Record<string, Record<string, ResourceMeta>> = {
  Overview: {
    Dashboard: {
      label: 'Dashboard tổng',
      sidebarPath: 'Trang chủ → Dashboard tổng',
    },
    Profile: {
      label: 'Hồ sơ cá nhân',
      sidebarPath: 'Cá nhân → Hồ sơ cá nhân',
    },
  },
  Operations: {
    Projects: {
      label: 'Tổng quan, Danh sách dự án & Tiến độ cung ứng',
      sidebarPath: 'Dự án → Tổng quan, Danh sách dự án & Tiến độ cung ứng',
      description: 'Bao gồm Tổng quan, Danh sách dự án, Tiến độ cung ứng và Kho dự án thuộc phân hệ Dự án.',
    },
    Estimates: {
      label: 'Mua theo dự toán (Dự toán & Chào thầu)',
      sidebarPath: 'Dự án → Mua theo dự toán (Dự toán & Chào thầu)',
    },
    Materials: {
      label: 'Danh mục vật tư',
      sidebarPath: 'Dự án → Danh mục vật tư',
    },
    Services: {
      label: 'Danh mục Dịch vụ & Chi phí',
      sidebarPath: 'Dự án → Danh mục Dịch vụ & Chi phí',
    },
    OpsSettings: {
      label: 'Thiết lập (Nhóm VT, ĐVT, Xuất xứ)',
      sidebarPath: 'Dự án → Thiết lập (Nhóm VT, ĐVT, Xuất xứ)',
    },
  },
  Purchasing: {
    Dashboard: {
      label: 'Tổng quan',
      sidebarPath: 'Mua hàng → Tổng quan',
    },
    Plans: {
      label: 'Kế hoạch mua hàng & Phát sinh',
      sidebarPath: 'Mua hàng → Kế hoạch mua hàng & Phát sinh',
      description: 'Bao gồm Kế hoạch mua hàng và Mua hàng phát sinh.',
    },
    Factory: {
      label: 'Mua hàng Kho vật tư phụ',
      sidebarPath: 'Mua hàng → Mua hàng Kho vật tư phụ',
    },
    Orders: {
      label: 'Đơn hàng',
      sidebarPath: 'Mua hàng → Đơn hàng',
    },
    Contracts: {
      label: 'Hợp đồng',
      sidebarPath: 'Mua hàng → Hợp đồng',
    },
    Documents: {
      label: 'Hồ sơ mua hàng',
      sidebarPath: 'Mua hàng → Hồ sơ mua hàng',
    },
    Payments: {
      label: 'Kế hoạch & Đề nghị thanh toán',
      sidebarPath: 'Mua hàng → Kế hoạch & Đề nghị thanh toán',
      description: 'Bao gồm Kế hoạch thanh toán và Đề nghị thanh toán.',
    },
    PriceBook: {
      label: 'Lịch sử giá & Sổ giá chào thầu',
      sidebarPath: 'Mua hàng → Lịch sử giá & Điều hành → Sổ giá chào thầu',
      description: 'Bao gồm Lịch sử giá (Mua hàng) và 6 mục Sổ giá chào thầu (Điều hành): Mặt hàng, So sánh NCC, RFQ, Nhóm hàng, Giá dự toán, Mua vào - Bán ra.',
    },
    Warranties: {
      label: 'Bảo hành / Khiếu nại',
      sidebarPath: 'Mua hàng → Bảo hành / Khiếu nại',
    },
    Settings: {
      label: 'Thiết lập Mua hàng',
      sidebarPath: 'Mua hàng → Thiết lập Mua hàng',
    },
  },
  Suppliers: {
    Suppliers: {
      label: 'Toàn bộ phân hệ NCC',
      sidebarPath: 'Nhà cung cấp → Toàn bộ phân hệ NCC',
      description: 'Bao gồm Dashboard, Danh sách, Nhóm, Liên hệ, Đánh giá, Công nợ, Chi tiêu và Blacklist NCC.',
    },
    SupplierPriceBook: {
      label: 'Sổ giá NCC',
      sidebarPath: 'Nhà cung cấp → Sổ giá NCC',
    },
  },
  Warehouse: {
    Dashboard: {
      label: 'Tổng quan kho',
      sidebarPath: 'Kho hàng → Tổng quan kho',
    },
    WarehouseProjects: {
      label: 'Kho dự án',
      sidebarPath: 'Kho hàng → Kho dự án',
    },
    Stock: {
      label: 'Tồn kho',
      sidebarPath: 'Kho hàng → Tồn kho',
    },
    ArrivalPlans: {
      label: 'Kế hoạch hàng về',
      sidebarPath: 'Kho hàng → Kế hoạch hàng về',
    },
    Imports: {
      label: 'Nhập kho',
      sidebarPath: 'Kho hàng → Nhập kho',
    },
    Exports: {
      label: 'Xuất kho',
      sidebarPath: 'Kho hàng → Xuất kho',
    },
    Transfers: {
      label: 'Chuyển kho',
      sidebarPath: 'Kho hàng → Chuyển kho',
    },
    ExportReturns: {
      label: 'Hoàn trả vật tư',
      sidebarPath: 'Kho hàng → Hoàn trả vật tư',
    },
    Stocktakes: {
      label: 'Kiểm kê kho',
      sidebarPath: 'Kho hàng → Kiểm kê kho',
    },
    Defects: {
      label: 'Hàng lỗi & Bảo hành',
      sidebarPath: 'Kho hàng → Hàng lỗi & Bảo hành',
    },
    PricesReports: {
      label: 'Báo cáo kho & Đơn giá',
      sidebarPath: 'Kho hàng → Báo cáo kho & Đơn giá',
      description: 'Bao gồm Báo cáo kho và quyền xem đơn giá, thành tiền trên Kho & Mua hàng.',
    },
  },
  CSKH: {
    Dashboard: {
      label: 'Tổng quan & Thiết lập',
      sidebarPath: 'CSKH - Sau bán → Tổng quan & Thiết lập',
    },
  },
  System: {
    Users: {
      label: 'Quản lý người dùng',
      sidebarPath: 'Hệ thống → Quản lý người dùng',
    },
    Roles: {
      label: 'Thiết lập (Vai trò & Phân quyền)',
      sidebarPath: 'Hệ thống → Thiết lập (Vai trò & Phân quyền)',
    },
  },
  HRM: {
    Employees: { label: 'Hồ sơ nhân sự', sidebarPath: 'Nhân sự → Hồ sơ nhân sự' },
    Attendance: { label: 'Chấm công', sidebarPath: 'Nhân sự → Chấm công' },
    Leaves: { label: 'Nghỉ phép', sidebarPath: 'Nhân sự → Nghỉ phép' },
    Kpi: { label: 'KPI nhân sự', sidebarPath: 'Nhân sự → KPI nhân sự' },
    Candidates: { label: 'Quản lý ứng viên & Lịch PV', sidebarPath: 'Nhân sự → Quản lý ứng viên & Lịch PV' },
    Recruitment: { label: 'Kế hoạch, Chi phí & Báo cáo tuyển dụng', sidebarPath: 'Nhân sự → Kế hoạch, Chi phí & Báo cáo tuyển dụng' },
    Insurance: { label: 'Bảo hiểm', sidebarPath: 'Nhân sự → Bảo hiểm' },
    Birthdays: { label: 'Sinh nhật', sidebarPath: 'Nhân sự → Sinh nhật' },
    Settings: { label: 'Thiết lập nhân sự', sidebarPath: 'Nhân sự → Thiết lập nhân sự' },
  },
};

const RESOURCE_LABELS: Record<string, string> = {
  // Common & Admin
  Dashboard: 'Tổng quan',
  Profile: 'Hồ sơ',
  Users: 'Người dùng',
  Roles: 'Vai trò',
  Settings: 'Thiết lập',

  // HRM
  Employees: 'Nhân viên',
  Attendance: 'Chấm công',
  Leaves: 'Nghỉ phép',
  Kpi: 'KPI',
  Candidates: 'Ứng viên',
  Recruitment: 'Tuyển dụng',
  Insurance: 'Bảo hiểm',
  Birthdays: 'Sinh nhật',

  // WMS / Operations
  Projects: 'Dự án & công trình',
  WarehouseProjects: 'Kho dự án',
  Stock: 'Tồn kho',
  Imports: 'Phiếu nhập',
  Exports: 'Phiếu xuất',
  Transfers: 'Chuyển kho',
  ExportReturns: 'Hoàn trả',
  Defects: 'Hàng lỗi',
  Stocktakes: 'Kiểm kê',
  Materials: 'Vật tư',
  Services: 'Dịch vụ & Chi phí',
  Categories: 'Nhóm vật tư',
  MaterialUnits: 'Đơn vị tính',
  MaterialOrigins: 'Xuất xứ',
  OpsSettings: 'Thiết lập vật tư',
  PricesReports: 'Báo cáo kho & Đơn giá',
  Suppliers: 'Nhà cung cấp',
  SupplierPriceBook: 'Sổ giá NCC',
  Prices: 'Đơn giá & giá trị tồn',
  Reports: 'Báo cáo',

  // Purchasing
  Plans: 'Kế hoạch mua',
  Factory: 'Mua hàng Kho vật tư phụ',
  ArrivalPlans: 'Hàng về',
  Orders: 'Đơn mua hàng (PO)',
  Estimates: 'Dự toán mua',
  Rfq: 'Chào thầu',
  PriceBook: 'Sổ giá & phân tích',
  Payments: 'Thanh toán',
  Contracts: 'Hợp đồng',
  Warranties: 'Bảo hành',
  Documents: 'Chứng từ',
};

export const RESOURCE_ORDER_MAP: Record<string, string[]> = {
  Overview: ['Dashboard', 'Profile'],
  Operations: ['Projects', 'Estimates', 'Materials', 'Services', 'OpsSettings'],
  Purchasing: [
    'Dashboard',
    'Plans',
    'Factory',
    'Orders',
    'Contracts',
    'Documents',
    'Payments',
    'PriceBook',
    'Warranties',
    'Settings',
  ],
  Suppliers: ['Suppliers', 'SupplierPriceBook'],
  Warehouse: [
    'Dashboard',
    'WarehouseProjects',
    'Stock',
    'ArrivalPlans',
    'Imports',
    'Exports',
    'Transfers',
    'ExportReturns',
    'Stocktakes',
    'Defects',
    'PricesReports',
  ],
  CSKH: ['Dashboard'],
  System: ['Users', 'Roles', 'Logs'],
  HRM: [
    'Employees',
    'Attendance',
    'Leaves',
    'Kpi',
    'Candidates',
    'Recruitment',
    'Insurance',
    'Birthdays',
    'Settings',
  ],
};

const MODULE_ORDER = [
  'Overview',
  'Executive',
  'Operations',
  'Purchasing',
  'Suppliers',
  'Warehouse',
  'CSKH',
  'System',
  'HRM',
];

const EXACT_KEY_MAP: Record<string, { module: string; resource: string }> = {
  'core.profile.view': { module: 'Overview', resource: 'Profile' },
  'purchasing.dashboard.view': { module: 'Purchasing', resource: 'Dashboard' },
  'purchasing.suppliers.view': { module: 'Suppliers', resource: 'Suppliers' },
  'purchasing.documents.view': { module: 'Purchasing', resource: 'Documents' },
  'purchasing.arrival_plans.view': { module: 'Warehouse', resource: 'ArrivalPlans' },
  'wms.dashboard.view': { module: 'Warehouse', resource: 'Dashboard' },
  'wms.stock.view:all': { module: 'Warehouse', resource: 'Stock' },
  'wms.prices.view': { module: 'Warehouse', resource: 'PricesReports' },
};

const PREFIX_MAP: Array<{ prefix: string; module: string; resource: string }> = [
  { prefix: 'purchasing.pricebook.', module: 'Purchasing', resource: 'PriceBook' },
  { prefix: 'wms.projects.', module: 'Operations', resource: 'Projects' },
  { prefix: 'purchasing.estimates.', module: 'Operations', resource: 'Estimates' },
  { prefix: 'purchasing.rfq.', module: 'Operations', resource: 'Estimates' },
  { prefix: 'wms.materials.', module: 'Operations', resource: 'Materials' },
  { prefix: 'wms.services.', module: 'Operations', resource: 'Services' },
  { prefix: 'wms.categories.', module: 'Operations', resource: 'OpsSettings' },
  { prefix: 'wms.material_units.', module: 'Operations', resource: 'OpsSettings' },
  { prefix: 'wms.material_origins.', module: 'Operations', resource: 'OpsSettings' },
  { prefix: 'purchasing.plans.', module: 'Purchasing', resource: 'Plans' },
  { prefix: 'purchasing.factory.', module: 'Purchasing', resource: 'Factory' },
  { prefix: 'purchasing.orders.', module: 'Purchasing', resource: 'Orders' },
  { prefix: 'purchasing.contracts.', module: 'Purchasing', resource: 'Contracts' },
  { prefix: 'purchasing.documents.', module: 'Purchasing', resource: 'Documents' },
  { prefix: 'purchasing.payments.', module: 'Purchasing', resource: 'Payments' },
  { prefix: 'purchasing.warranties.', module: 'Purchasing', resource: 'Warranties' },
  { prefix: 'purchasing.settings.', module: 'Purchasing', resource: 'Settings' },
  { prefix: 'purchasing.supplier_price_book.', module: 'Suppliers', resource: 'SupplierPriceBook' },
  { prefix: 'purchasing.suppliers.', module: 'Suppliers', resource: 'Suppliers' },
  { prefix: 'wms.suppliers.', module: 'Suppliers', resource: 'Suppliers' },
  { prefix: 'wms.warehouse_projects.', module: 'Warehouse', resource: 'WarehouseProjects' },
  { prefix: 'wms.stock.', module: 'Warehouse', resource: 'Stock' },
  { prefix: 'purchasing.arrival_plans.', module: 'Warehouse', resource: 'ArrivalPlans' },
  { prefix: 'wms.imports.', module: 'Warehouse', resource: 'Imports' },
  { prefix: 'wms.exports.', module: 'Warehouse', resource: 'Exports' },
  { prefix: 'wms.transfers.', module: 'Warehouse', resource: 'Transfers' },
  { prefix: 'wms.export_returns.', module: 'Warehouse', resource: 'ExportReturns' },
  { prefix: 'wms.stocktakes.', module: 'Warehouse', resource: 'Stocktakes' },
  { prefix: 'wms.defects.', module: 'Warehouse', resource: 'Defects' },
  { prefix: 'wms.reports.', module: 'Warehouse', resource: 'PricesReports' },
  { prefix: 'wms.prices.', module: 'Warehouse', resource: 'PricesReports' },
  { prefix: 'cskh.', module: 'CSKH', resource: 'Dashboard' },
  { prefix: 'admin.users.', module: 'System', resource: 'Users' },
  { prefix: 'admin.roles.', module: 'System', resource: 'Roles' },
];

function resolveSidebarTarget(entry: PermissionCatalogEntryApiDto): { module: string; resource: string } {
  const lowerKey = entry.key.toLowerCase();
  const exact = EXACT_KEY_MAP[lowerKey];
  if (exact) return exact;

  for (const rule of PREFIX_MAP) {
    if (lowerKey.startsWith(rule.prefix)) {
      return { module: rule.module, resource: rule.resource };
    }
  }

  if (lowerKey.startsWith('hrm.') || entry.module === 'HRM') {
    return { module: 'HRM', resource: entry.resource };
  }

  return { module: entry.module, resource: entry.resource };
}

const ACTION_ORDER: Record<ActionType, number> = {
  view: 1,
  create: 2,
  import: 3,
  update: 4,
  submit: 5,
  approve_l1: 6,
  approve_l2: 7,
  approve: 8,
  reject: 9,
  unapprove: 10,
  place: 11,
  pay: 12,
  export: 13,
  price: 14,
  lock: 15,
  delete: 16,
  other: 17,
};

export function getModuleLabel(module: string): string {
  return MODULE_LABELS[module] ?? module;
}

export function getResourceLabel(resource: string): string {
  const trimmed = resource.trim();
  if (!trimmed) return trimmed;
  if (RESOURCE_LABELS[trimmed]) return RESOURCE_LABELS[trimmed];
  if (trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed)) {
    return trimmed.charAt(0) + trimmed.slice(1).toLowerCase();
  }
  return trimmed;
}

export function getActionType(key: string): ActionType {
  const lower = key.toLowerCase();
  if (lower.includes('.prices.') || lower.includes('.pricebook.')) {
    return 'price';
  }
  if (lower.endsWith('.view') || lower.endsWith('.view:all') || lower.endsWith('.view:own')) {
    return 'view';
  }
  if (lower.endsWith('.create') || lower.endsWith('.remake')) {
    return 'create';
  }
  if (lower.endsWith('.import')) {
    return 'import';
  }
  if (lower.endsWith('.update') || lower.endsWith('.invoice')) {
    return 'update';
  }
  if (lower.endsWith('.submit')) {
    return 'submit';
  }
  if (lower.endsWith('.approve_l1')) {
    return 'approve_l1';
  }
  if (lower.endsWith('.approve_l2')) {
    return 'approve_l2';
  }
  if (lower.endsWith('.approve') || lower.endsWith('.approve_without_evidence') || lower.endsWith('.invoice_confirm')) {
    return 'approve';
  }
  if (lower.endsWith('.reject')) {
    return 'reject';
  }
  if (lower.endsWith('.unapprove')) {
    return 'unapprove';
  }
  if (lower.endsWith('.place')) {
    return 'place';
  }
  if (lower.endsWith('.pay')) {
    return 'pay';
  }
  if (lower.endsWith('.export')) {
    return 'export';
  }
  if (lower.endsWith('.lock')) {
    return 'lock';
  }
  if (lower.endsWith('.delete') || lower.endsWith('.cancel') || lower.endsWith('.cancel_pending')) {
    return 'delete';
  }
  return 'other';
}

export function getActionBadgeInfo(key: string, label?: string): ActionBadgeInfo {
  const lower = key.toLowerCase();
  const type = getActionType(key);
  const isSensitive = lower === 'wms.prices.view' || lower.includes('.prices.');

  switch (type) {
    case 'price':
      return {
        type,
        label: 'GIÁ',
        tooltip: isSensitive
          ? 'Quyền nhạy cảm: Cho phép xem đơn giá và giá trị tồn'
          : 'Quyền liên quan đến giá & phân tích',
        badgeClass: 'admin-perm-badge admin-perm-badge--price',
        isSensitive,
      };
    case 'view':
      return {
        type,
        label: 'XEM',
        tooltip: 'Quyền xem dữ liệu',
        badgeClass: 'admin-perm-badge admin-perm-badge--view',
        isSensitive: false,
      };
    case 'create': {
      const isRemake = lower.endsWith('.remake');
      return {
        type,
        label: isRemake ? 'TẠO LẠI' : 'TẠO',
        tooltip: isRemake ? 'Quyền tạo lại phiếu' : 'Quyền tạo mới',
        badgeClass: 'admin-perm-badge admin-perm-badge--create',
        isSensitive: false,
      };
    }
    case 'import':
      return {
        type,
        label: 'NHẬP',
        tooltip: 'Quyền nhập file dữ liệu',
        badgeClass: 'admin-perm-badge admin-perm-badge--import',
        isSensitive: false,
      };
    case 'update': {
      const isInvoice = lower.endsWith('.invoice');
      return {
        type,
        label: isInvoice ? 'SỐ HÓA ĐƠN' : 'SỬA',
        tooltip: isInvoice
          ? 'Quyền nhập và chỉnh sửa số hóa đơn GTGT trên phiếu nhập đã duyệt'
          : 'Quyền chỉnh sửa',
        badgeClass: 'admin-perm-badge admin-perm-badge--update',
        isSensitive: false,
      };
    }
    case 'submit':
      return {
        type,
        label: 'GỬI DUYỆT',
        tooltip: 'Quyền gửi phiếu lên cấp trên phê duyệt',
        badgeClass: 'admin-perm-badge admin-perm-badge--submit',
        isSensitive: false,
      };
    case 'approve_l1':
      return {
        type,
        label: 'DUYỆT C1',
        tooltip: 'Quyền phê duyệt cấp 1',
        badgeClass: 'admin-perm-badge admin-perm-badge--approve-l1',
        isSensitive: false,
      };
    case 'approve_l2':
      return {
        type,
        label: 'DUYỆT C2',
        tooltip: 'Quyền phê duyệt cấp 2',
        badgeClass: 'admin-perm-badge admin-perm-badge--approve-l2',
        isSensitive: false,
      };
    case 'approve': {
      const isInvoiceConfirm = lower.endsWith('.invoice_confirm');
      return {
        type,
        label: isInvoiceConfirm ? 'XÁC NHẬN HĐ' : 'DUYỆT',
        tooltip: isInvoiceConfirm
          ? 'Quyền xác nhận đã xuất hóa đơn hoặc đánh dấu chưa xuất hóa đơn'
          : 'Quyền phê duyệt / thẩm định',
        badgeClass: 'admin-perm-badge admin-perm-badge--approve',
        isSensitive: false,
      };
    }
    case 'reject':
      return {
        type,
        label: 'TỪ CHỐI',
        tooltip: 'Quyền từ chối phiếu chờ duyệt',
        badgeClass: 'admin-perm-badge admin-perm-badge--reject',
        isSensitive: false,
      };
    case 'unapprove':
      return {
        type,
        label: 'HỦY DUYỆT',
        tooltip: 'Quyền hủy duyệt để mở lại phiếu đã duyệt',
        badgeClass: 'admin-perm-badge admin-perm-badge--unapprove',
        isSensitive: false,
      };
    case 'place':
      return {
        type,
        label: 'ĐẶT HÀNG',
        tooltip: 'Quyền xác nhận đặt hàng với nhà cung cấp',
        badgeClass: 'admin-perm-badge admin-perm-badge--place',
        isSensitive: false,
      };
    case 'pay':
      return {
        type,
        label: 'THANH TOÁN',
        tooltip: 'Quyền xác nhận đã thanh toán',
        badgeClass: 'admin-perm-badge admin-perm-badge--pay',
        isSensitive: false,
      };
    case 'export':
      return {
        type,
        label: 'XUẤT',
        tooltip: 'Quyền xuất file / báo cáo',
        badgeClass: 'admin-perm-badge admin-perm-badge--export',
        isSensitive: false,
      };
    case 'lock':
      return {
        type,
        label: 'KHÓA',
        tooltip: 'Quyền khóa / mở khóa tài khoản',
        badgeClass: 'admin-perm-badge admin-perm-badge--lock',
        isSensitive: false,
      };
    case 'delete': {
      const isCancel = lower.endsWith('.cancel') || lower.endsWith('.cancel_pending');
      return {
        type,
        label: isCancel ? 'HỦY' : 'XÓA',
        tooltip: isCancel ? 'Quyền hủy phiếu' : 'Quyền xóa dữ liệu',
        badgeClass: 'admin-perm-badge admin-perm-badge--delete',
        isSensitive: false,
      };
    }
    default:
      return {
        type,
        label: 'KHÁC',
        tooltip: label || 'Thao tác khác',
        badgeClass: 'admin-perm-badge admin-perm-badge--other',
        isSensitive: false,
      };
  }
}

export function sortEntriesByAction(
  entries: PermissionCatalogEntryApiDto[],
): PermissionCatalogEntryApiDto[] {
  return [...entries].sort((a, b) => {
    const typeA = getActionType(a.key);
    const typeB = getActionType(b.key);
    const orderA = ACTION_ORDER[typeA] ?? 99;
    const orderB = ACTION_ORDER[typeB] ?? 99;
    if (orderA !== orderB) return orderA - orderB;
    return a.key.localeCompare(b.key);
  });
}

export function groupPermissionCatalog(
  catalog: PermissionCatalogEntryApiDto[],
): PermissionModuleGroup[] {
  const byModule = new Map<string, Map<string, PermissionCatalogEntryApiDto[]>>();

  for (const entry of catalog) {
    const target = resolveSidebarTarget(entry);
    if (!HRM_MODULE_ENABLED && target.module === 'HRM') continue;
    if (!byModule.has(target.module)) byModule.set(target.module, new Map());
    const byResource = byModule.get(target.module)!;
    if (!byResource.has(target.resource)) byResource.set(target.resource, []);
    byResource.get(target.resource)!.push(entry);
  }

  return [...byModule.entries()]
    .sort(([a], [b]) => {
      const hiddenA = HIDDEN_MENU_MODULES.has(a);
      const hiddenB = HIDDEN_MENU_MODULES.has(b);
      if (hiddenA !== hiddenB) return hiddenA ? 1 : -1;

      const ai = MODULE_ORDER.indexOf(a);
      const bi = MODULE_ORDER.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    })
    .map(([module, resourcesMap]) => {
      const resourceOrder = RESOURCE_ORDER_MAP[module];
      const moduleResourceMeta = SIDEBAR_RESOURCE_META[module];
      return {
        module,
        moduleLabel: getModuleLabel(module),
        ...(HIDDEN_MENU_MODULES.has(module) ? { isHiddenMenu: true } : {}),
        resources: [...resourcesMap.entries()]
          .sort(([a], [b]) => {
            if (resourceOrder) {
              const ai = resourceOrder.indexOf(a);
              const bi = resourceOrder.indexOf(b);
              if (ai !== -1 && bi !== -1) return ai - bi;
              if (ai !== -1) return -1;
              if (bi !== -1) return 1;
            }
            return a.localeCompare(b);
          })
          .map(([resource, entries]) => {
            const meta = moduleResourceMeta?.[resource];
            return {
              resource,
              resourceLabel: meta?.label ?? getResourceLabel(resource),
              ...(meta?.sidebarPath ? { sidebarPath: meta.sidebarPath } : {}),
              ...(meta?.description ? { description: meta.description } : {}),
              entries: sortEntriesByAction(entries),
            };
          }),
      };
    });
}

const ROLE_MODULE_PREFERENCES: Array<{ pattern: RegExp; module: string }> = [
  { pattern: /(?:^|[^a-z0-9])hr(?:$|[^a-z0-9])|hrm|recruit|nhansu/, module: 'HRM' },
  { pattern: /warehouse|storekeeper|keeper|stock|kho/, module: 'Warehouse' },
  { pattern: /purchasing|procurement|buyer|supply|mua_hang|cung_ung/, module: 'Purchasing' },
  { pattern: /project|operation|(?:^|[^a-z0-9])(?:ops|pm)(?:$|[^a-z0-9])|engineer|du_an/, module: 'Operations' },
  { pattern: /supplier|vendor|(?:^|[^a-z0-9])ncc(?:$|[^a-z0-9])/, module: 'Suppliers' },
  { pattern: /exec|director|(?:^|[^a-z0-9])bod(?:$|[^a-z0-9])|giam_doc/, module: 'Executive' },
  { pattern: /admin|system|quantri/, module: 'System' },
];

export function pickInitialPermissionModule(
  roleCode: string,
  groups: PermissionModuleGroup[],
  selected: Set<string>,
): string | null {
  if (groups.length === 0) return null;

  const normalizedRole = roleCode.trim().toLowerCase();
  if (normalizedRole) {
    for (const { pattern, module } of ROLE_MODULE_PREFERENCES) {
      if (pattern.test(normalizedRole) && groups.some(g => g.module === module)) {
        return module;
      }
    }
  }

  const firstWithGranted = groups.find(group =>
    group.resources.some(resource => resource.entries.some(entry => selected.has(entry.key))),
  );
  if (firstWithGranted) return firstWithGranted.module;

  return groups[0]?.module ?? null;
}

export interface FilterPermissionOptions {
  search?: string;
  status?: 'all' | 'granted' | 'ungranted';
  selectedKeys?: Set<string>;
  actionFilter?: 'all' | 'view' | 'create_update' | 'approve' | 'price_report';
}

export function filterPermissionGroups(
  groups: PermissionModuleGroup[],
  searchOrOptions: string | FilterPermissionOptions,
): PermissionModuleGroup[] {
  const options: FilterPermissionOptions =
    typeof searchOrOptions === 'string'
      ? { search: searchOrOptions, status: 'all', actionFilter: 'all' }
      : {
          search: searchOrOptions.search ?? '',
          status: searchOrOptions.status ?? 'all',
          selectedKeys: searchOrOptions.selectedKeys,
          actionFilter: searchOrOptions.actionFilter ?? 'all',
        };

  const term = foldVietnameseText(options.search);
  const status = options.status ?? 'all';
  const selectedKeys = options.selectedKeys;
  const actionFilter = options.actionFilter ?? 'all';

  const hasSearch = term.length > 0;
  const hasStatusFilter = status !== 'all' && selectedKeys !== undefined;
  const hasActionFilter = actionFilter !== 'all';

  if (!hasSearch && !hasStatusFilter && !hasActionFilter) {
    return groups;
  }

  const matchesStatus = (key: string) => {
    if (!hasStatusFilter || !selectedKeys) return true;
    const isGranted = selectedKeys.has(key);
    return status === 'granted' ? isGranted : !isGranted;
  };

  const matchesAction = (key: string, resource: string) => {
    if (!hasActionFilter) return true;
    const type = getActionType(key);
    if (actionFilter === 'view') return type === 'view';
    if (actionFilter === 'create_update') {
      return type === 'create' || type === 'update' || type === 'import' || type === 'submit';
    }
    if (actionFilter === 'approve') {
      return (
        type === 'approve' ||
        type === 'approve_l1' ||
        type === 'approve_l2' ||
        type === 'reject' ||
        type === 'unapprove'
      );
    }
    if (actionFilter === 'price_report') {
      return (
        type === 'price' ||
        resource === 'Reports' ||
        resource === 'Prices' ||
        resource === 'PriceBook' ||
        key.includes('.reports.') ||
        key.includes('.prices.') ||
        key.includes('.pricebook.')
      );
    }
    return true;
  };

  const matchesSearch = (
    entry: PermissionCatalogEntryApiDto,
    resource: PermissionResourceGroup,
  ) => {
    if (!hasSearch) return true;
    return matchesVietnameseSearch(
      term,
      entry.key,
      entry.label,
      entry.resource,
      resource.resourceLabel,
      resource.sidebarPath ?? '',
      resource.description ?? '',
    );
  };

  return groups
    .map(group => {
      const moduleMatchesSearch =
        hasSearch &&
        matchesVietnameseSearch(term, group.module, group.moduleLabel);

      return {
        ...group,
        resources: group.resources
          .map(resource => ({
            ...resource,
            entries: resource.entries.filter(entry => {
              if (!matchesStatus(entry.key)) return false;
              if (!matchesAction(entry.key, resource.resource)) return false;
              if (moduleMatchesSearch) return true;
              return matchesSearch(entry, resource);
            }),
          }))
          .filter(resource => resource.entries.length > 0),
      };
    })
    .filter(group => group.resources.length > 0);
}
