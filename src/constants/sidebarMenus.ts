import type { SidebarChildItem, SidebarMenuItem } from '../types';
import { CSKH_MODULE_ENABLED, CSKH_MODULE_LOCKED, CSKH_VIEW_PERMISSION } from './cskh';
import {
  LayoutDashboard, Package,
  PackagePlus, PackageMinus, Settings,
  ClipboardCheck, Users, UserCheck, UserCog,
  Layers, FolderKanban, ArrowLeftRight, Building2, BarChart3, RotateCcw, AlertTriangle,
  Target, CalendarDays, DollarSign, ShoppingCart, ShoppingBag, Star, Truck, WalletCards, Ban,
  History, PieChart, Activity, Warehouse, ShieldCheck, FolderOpen, ScrollText,
  Calculator, BookOpen, Headphones, Briefcase, MapPin, Factory, FileWarning,
} from 'lucide-react';

function toSidebarChildren(items: SidebarMenuItem[]): SidebarChildItem[] {
  return items.map(item => ({
    id: item.id,
    label: item.label,
    path: item.path,
    icon: item.icon,
    permission: item.permission,
  }));
}

/** Tắt tab / nút Báo cáo kho. Bật `true` khi dùng lại phân hệ. */
export const WMS_REPORTS_ENABLED = true;

/** Bật/tắt phân hệ Quản trị Nhân sự (HRM). Bật `true` khi dùng lại phân hệ. */
export const HRM_MODULE_ENABLED = false;

/** Thứ tự theo luồng nghiệp vụ: kho dự án → tồn → kế hoạch hàng về → nhập/xuất/chuyển/hoàn trả → kiểm kê → lỗi → báo cáo */
export const warehouseMenu: SidebarMenuItem[] = [
  {
    id: 'dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    path: '/warehouse/dashboard-warehouse',
    permission: 'wms.dashboard.view',
  },
  {
    id: 'projects',
    label: 'Kho dự án',
    icon: FolderKanban,
    path: '/warehouse/projects',
    permission: ['wms.warehouse_projects.view', 'wms.projects.view:all'],
  },
  {
    id: 'stock',
    label: 'Tồn kho',
    icon: Layers,
    path: '/warehouse/stock',
    permission: 'wms.stock.view:all',
  },
  {
    id: 'arrival-plans',
    label: 'Kế hoạch hàng về',
    icon: Truck,
    path: '/warehouse/arrival-plans',
    permission: 'purchasing.arrival_plans.view',
  },
  {
    id: 'import',
    label: 'Nhập kho',
    icon: PackagePlus,
    path: '/warehouse/import',
    permission: 'wms.imports.view:all',
  },
  {
    id: 'export',
    label: 'Xuất kho',
    icon: PackageMinus,
    path: '/warehouse/export',
    permission: 'wms.exports.view:all',
  },
  {
    id: 'transfer',
    label: 'Chuyển kho',
    icon: ArrowLeftRight,
    path: '/warehouse/transfer',
    permission: 'wms.transfers.view:all',
  },
  {
    id: 'material-return',
    label: 'Hoàn trả vật tư',
    icon: RotateCcw,
    path: '/warehouse/material-return',
    permission: 'wms.export_returns.view:all',
  },
  {
    id: 'stocktake',
    label: 'Kiểm kê kho',
    icon: ClipboardCheck,
    path: '/stocktake/list',
    permission: 'wms.stocktakes.view:all',
  },
  {
    id: 'defects',
    label: 'Hàng lỗi và Bảo hành',
    icon: AlertTriangle,
    path: '/warehouse/defects',
    permission: 'wms.defects.view:all',
  },
  ...(WMS_REPORTS_ENABLED
    ? [{
        id: 'reports',
        label: 'Báo cáo kho',
        icon: BarChart3,
        path: '/warehouse/reports',
        permission: 'wms.reports.view:all',
      } satisfies SidebarMenuItem]
    : []),
];

export const stocktakeMenu: SidebarMenuItem[] = [
  {
    id: 'stocktake',
    label: 'Kiểm kê kho',
    icon: ClipboardCheck,
    path: '/stocktake/list',
    permission: 'wms.stocktakes.view:all',
  },
];

export const recruitmentMenu: SidebarMenuItem[] = [
  {
    id: 'recruitment-dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    path: '/recruitment/dashboard',
    permission: 'hrm.candidates.view:all',
  },
  {
    id: 'recruitment-plans',
    label: 'Kế hoạch & Tiến độ',
    icon: Target,
    path: '/recruitment/plans',
    permission: 'hrm.recruitment.plans.view',
  },
  {
    id: 'candidates-list',
    label: 'Quản lý ứng viên',
    icon: UserCheck,
    path: '/recruitment/candidates',
    permission: 'hrm.candidates.view:all',
  },
  {
    id: 'recruitment-calendar',
    label: 'Lịch PV',
    icon: CalendarDays,
    path: '/recruitment/calendar',
    permission: 'hrm.candidates.view:all',
  },
  {
    id: 'recruitment-costs',
    label: 'Chi phí',
    icon: DollarSign,
    path: '/recruitment/costs',
    permission: 'hrm.recruitment.costs.view',
  },
  {
    id: 'recruitment-hr-stats',
    label: 'Thống kê nhân sự',
    icon: UserCog,
    path: '/recruitment/hr-stats',
    permission: 'hrm.candidates.view:all',
  },
  {
    id: 'recruitment-reports',
    label: 'Báo cáo',
    icon: BarChart3,
    path: '/recruitment/reports',
    permission: 'hrm.recruitment.reports.view',
  },
];

export const membersMenu: SidebarMenuItem[] = [
  {
    id: 'members-list',
    label: 'Hồ sơ nhân sự',
    icon: Users,
    path: '/members/list',
    permission: 'hrm.employees.view:all',
  },
  {
    id: 'members-settings',
    label: 'Thiết lập',
    icon: Settings,
    path: '/members/settings',
    permission: ['hrm.members.settings.view', 'hrm.recruitment.positions.view'],
  },
];

/** Sidebar cấp 2 khi đang trong Thiết lập HRM (drill-in). */
export const hrmSettingsMenu: SidebarMenuItem[] = [
  {
    id: 'hrm-settings-departments',
    label: 'Phòng ban',
    icon: Building2,
    path: '/members/settings/departments',
    permission: 'hrm.members.settings.view',
  },
  {
    id: 'hrm-settings-branches',
    label: 'Chi nhánh',
    icon: MapPin,
    path: '/members/settings/branches',
    permission: 'hrm.members.settings.view',
  },
  {
    id: 'hrm-settings-recruitment',
    label: 'Tuyển dụng',
    icon: Briefcase,
    path: '/members/settings/recruitment',
    permission: 'hrm.recruitment.positions.view',
  },
];

function menuItem(items: SidebarMenuItem[], id: string): SidebarMenuItem {
  const item = items.find(i => i.id === id);
  if (!item) throw new Error(`Missing sidebar item: ${id}`);
  return item;
}

/** HRM — tổng quan → hồ sơ nhân sự → luồng tuyển dụng liền mạch → thống kê & báo cáo → thiết lập. */
export const hrmMenu: SidebarMenuItem[] = [
  menuItem(recruitmentMenu, 'recruitment-dashboard'),
  menuItem(membersMenu, 'members-list'),
  menuItem(recruitmentMenu, 'recruitment-plans'),
  menuItem(recruitmentMenu, 'candidates-list'),
  menuItem(recruitmentMenu, 'recruitment-calendar'),
  menuItem(recruitmentMenu, 'recruitment-costs'),
  menuItem(recruitmentMenu, 'recruitment-hr-stats'),
  menuItem(recruitmentMenu, 'recruitment-reports'),
  menuItem(membersMenu, 'members-settings'),
];

export const adminMenu: SidebarMenuItem[] = [
  {
    id: 'admin-users',
    label: 'Quản lý người dùng',
    icon: UserCog,
    path: '/admin/users',
    permission: 'admin.users.view:all',
  },
  {
    id: 'admin-settings',
    label: 'Thiết lập',
    icon: Settings,
    path: '/admin/settings',
    permission: 'admin.roles.view:all',
  },
  {
    id: 'admin-error-logs',
    label: 'Nhật ký lỗi',
    icon: FileWarning,
    path: '/admin/error-logs',
    permission: 'admin.users.view:all',
  },
];

/** CSKH — tổng quan và thiết lập. */
export const cskhMenu: SidebarMenuItem[] = [
  {
    id: 'cskh-dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    path: '/cskh',
    permission: CSKH_VIEW_PERMISSION,
  },
  {
    id: 'cskh-settings',
    label: 'Thiết lập',
    icon: Settings,
    path: '/cskh/settings',
    permission: CSKH_VIEW_PERMISSION,
  },
];

/** Mua hàng — theo luồng: Tổng quan → Kế hoạch → Phát sinh → Kho vật tư phụ → Đơn hàng → Hợp đồng → Hồ sơ → Kế hoạch thanh toán → Đề nghị thanh toán → Lịch sử giá → Bảo hành → Thiết lập. */
export const purchasingMenu: SidebarMenuItem[] = [
  {
    id: 'pur-dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    path: '/purchasing/dashboard',
    permission: 'purchasing.dashboard.view',
  },
  {
    id: 'pur-plan',
    label: 'Kế hoạch mua hàng',
    icon: Target,
    path: '/purchasing/plans',
    permission: 'purchasing.plans.view',
  },
  {
    id: 'pur-adhoc',
    label: 'Mua hàng phát sinh',
    icon: ShoppingBag,
    path: '/purchasing/adhoc',
    permission: 'purchasing.plans.view',
  },
  {
    id: 'pur-factory',
    label: 'Mua hàng Kho vật tư phụ',
    icon: Factory,
    path: '/purchasing/factory',
    permission: 'purchasing.factory.view',
  },
  {
    id: 'pur-orders',
    label: 'Đơn hàng',
    icon: ShoppingCart,
    path: '/purchasing/orders',
    permission: 'purchasing.orders.view',
  },
  {
    id: 'pur-contracts',
    label: 'Hợp đồng',
    icon: ScrollText,
    path: '/purchasing/contracts',
    permission: 'purchasing.contracts.view',
  },
  {
    id: 'pur-documents',
    label: 'Hồ sơ mua hàng',
    icon: FolderOpen,
    path: '/purchasing/documents',
    permission: 'purchasing.documents.view',
  },
  {
    id: 'pur-payment-plans',
    label: 'Kế hoạch thanh toán',
    icon: WalletCards,
    path: '/purchasing/payment-plans',
    permission: 'purchasing.payments.view',
  },
  {
    id: 'pur-payments',
    label: 'Đề nghị thanh toán',
    icon: DollarSign,
    path: '/purchasing/payments',
    permission: 'purchasing.payments.view',
  },
  {
    id: 'pur-price-history',
    label: 'Lịch sử giá',
    icon: History,
    path: '/purchasing/price-history',
    permission: ['purchasing.pricebook.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'pur-warranties',
    label: 'Bảo hành / Khiếu nại',
    icon: ShieldCheck,
    path: '/purchasing/warranties',
    permission: 'purchasing.warranties.view',
  },
  {
    id: 'pur-settings',
    label: 'Thiết lập',
    icon: Settings,
    path: '/purchasing/settings',
    permission: ['purchasing.settings.view', 'purchasing.settings.update'],
  },
];

/** Nhà cung cấp — theo chu trình SRM: Dashboard → Nhà cung cấp → Nhóm NCC → Liên hệ NCC → Đánh giá → Công nợ → Chi tiêu → Blacklist. */
export const suppliersMenu: SidebarMenuItem[] = [
  {
    id: 'sup-dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    path: '/suppliers/dashboard',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-directory',
    label: 'Nhà cung cấp',
    icon: Building2,
    path: '/suppliers/list',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-groups',
    label: 'Nhóm nhà cung cấp',
    icon: Layers,
    path: '/suppliers/groups',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-contacts',
    label: 'Liên hệ NCC',
    icon: Users,
    path: '/suppliers/contacts',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-evaluate',
    label: 'Đánh giá NCC',
    icon: Star,
    path: '/suppliers/evaluations',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-debt',
    label: 'Công nợ NCC',
    icon: WalletCards,
    path: '/suppliers/debt',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-spend',
    label: 'Chi tiêu theo NCC',
    icon: PieChart,
    path: '/suppliers/spend',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-price-book',
    label: 'Sổ giá NCC',
    icon: BookOpen,
    path: '/suppliers/price-book',
    permission: 'purchasing.supplier_price_book.view',
  },
  {
    id: 'sup-blacklist',
    label: 'Danh sách blacklist',
    icon: Ban,
    path: '/suppliers/blacklist',
    permission: ['purchasing.suppliers.view', 'wms.suppliers.view:all'],
  },
  {
    id: 'sup-settings',
    label: 'Thiết lập',
    icon: Settings,
    path: '/suppliers/settings',
    permission: 'purchasing.supplier_price_book.view',
  },
];

/** Trung tâm Điều hành — Điều hành 360°, 6 phân hệ Sổ giá chào thầu & Phân tích. */
export const executiveMenu: SidebarMenuItem[] = [
  {
    id: 'exec-360',
    label: 'Điều hành 360°',
    icon: Activity,
    path: '/operations/executive-360',
    permission: 'wms.projects.view:all',
  },
  {
    id: 'exec-price-book-items',
    label: 'Sổ giá theo mặt hàng',
    icon: BookOpen,
    path: '/operations/price-book/items',
    permission: 'purchasing.pricebook.items.view',
  },
  {
    id: 'exec-price-book-matrix',
    label: 'So sánh giá NCC',
    icon: ArrowLeftRight,
    path: '/operations/price-book/matrix',
    permission: 'purchasing.pricebook.matrix.view',
  },
  {
    id: 'exec-price-book-rfq',
    label: 'Giá chào thầu (RFQ)',
    icon: ScrollText,
    path: '/operations/price-book/rfq',
    permission: 'purchasing.rfq.view',
  },
  {
    id: 'exec-price-book-groups',
    label: 'Phân tích nhóm hàng',
    icon: PieChart,
    path: '/operations/price-book/groups',
    permission: 'purchasing.pricebook.groups.view',
  },
  {
    id: 'exec-price-book-estimates',
    label: 'Giá dự toán & Chênh lệch',
    icon: Calculator,
    path: '/operations/price-book/estimates',
    permission: 'purchasing.pricebook.estimates.view',
  },
  {
    id: 'exec-price-book-margins',
    label: 'Mua vào - Bán ra',
    icon: BarChart3,
    path: '/operations/price-book/margins',
    permission: 'purchasing.pricebook.margins.view',
  },
];

/** SLC — Tổng quan, Danh sách dự án, Tiến độ cung ứng, Mua theo dự toán, Danh mục vật tư, Thiết lập. */
export const operationsMenu: SidebarMenuItem[] = [
  {
    id: 'ops-dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    path: '/operations/dashboard',
    permission: 'wms.projects.view:all',
  },
  {
    id: 'ops-project-list',
    label: 'Danh sách dự án',
    icon: FolderKanban,
    path: '/operations/project-list',
    permission: 'wms.projects.view:all',
  },
  {
    id: 'ops-projects',
    label: 'Tiến độ cung ứng',
    icon: FolderKanban,
    path: '/operations/projects',
    permission: 'wms.projects.view:all',
  },
  {
    id: 'ops-estimate-procurement',
    label: 'Mua theo dự toán',
    icon: Calculator,
    path: '/operations/estimate-procurement',
    permission: ['purchasing.estimates.view', 'purchasing.rfq.view'],
  },
  {
    id: 'ops-materials',
    label: 'Danh mục vật tư',
    icon: Package,
    path: '/operations/materials',
    permission: 'wms.materials.view:all',
  },
  {
    id: 'ops-services',
    label: 'Danh mục Dịch vụ & Chi phí',
    icon: Briefcase,
    path: '/operations/services',
    permission: 'wms.services.view:all',
  },
  {
    id: 'ops-settings',
    label: 'Thiết lập',
    icon: Settings,
    path: '/operations/settings',
    permission: [
      'wms.categories.view:all',
      'wms.material_units.view:all',
      'wms.material_origins.view:all',
    ],
  },
];

/**
 * Sidebar thống nhất — mọi phân hệ dạng accordion (mục lớn → mục nhỏ).
 * Portal card `/dashboard` đã tắt; điều hướng chỉ qua menu này.
 */
export const unifiedSidebarMenu: SidebarMenuItem[] = [
  {
    id: 'mod-executive',
    label: 'Điều hành',
    icon: Activity,
    path: '/operations/executive-360',
    permission: [
      'admin.users.view:all',
      'purchasing.pricebook.view',
      'purchasing.pricebook.items.view',
      'purchasing.pricebook.matrix.view',
      'purchasing.rfq.view',
      'purchasing.pricebook.groups.view',
      'purchasing.pricebook.estimates.view',
      'purchasing.pricebook.margins.view',
      'wms.projects.view:all',
    ],
    children: toSidebarChildren(executiveMenu),
  },
  {
    id: 'mod-operations',
    label: 'Dự án',
    icon: Activity,
    path: '/operations/dashboard',
    children: toSidebarChildren(operationsMenu),
  },
  {
    id: 'mod-purchasing',
    label: 'Mua hàng',
    icon: ShoppingCart,
    path: '/purchasing/dashboard',
    children: toSidebarChildren(purchasingMenu),
  },
  {
    id: 'mod-suppliers',
    label: 'Nhà cung cấp',
    icon: Building2,
    path: '/suppliers/dashboard',
    children: toSidebarChildren(suppliersMenu),
  },
  {
    id: 'mod-warehouse',
    label: 'Kho hàng',
    icon: Warehouse,
    path: '/warehouse/dashboard-warehouse',
    children: toSidebarChildren(warehouseMenu),
  },
  ...(CSKH_MODULE_ENABLED
    ? [{
        id: 'mod-cskh',
        label: 'CSKH - Sau bán',
        icon: Headphones,
        path: '/cskh',
        badge: CSKH_MODULE_LOCKED ? 'Nâng cấp' : undefined,
        children: CSKH_MODULE_LOCKED ? undefined : toSidebarChildren(cskhMenu),
      } satisfies SidebarMenuItem]
    : []),
  ...(HRM_MODULE_ENABLED
    ? [{
        id: 'mod-hrm',
        label: 'HRM',
        icon: Users,
        path: '/recruitment/dashboard',
        children: toSidebarChildren(hrmMenu),
      } satisfies SidebarMenuItem]
    : []),
  {
    id: 'mod-admin',
    label: 'Hệ thống',
    icon: ShieldCheck,
    path: '/admin/users',
    children: toSidebarChildren(adminMenu),
  },
];
