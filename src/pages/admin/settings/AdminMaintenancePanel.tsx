import { useState } from 'react';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { AlertTriangle, Lock, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { AdminClearConfirmModal } from '../../../components/shared/AdminClearCatalogAction';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import SectionCard from '../../../components/ui/SectionCard';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { adminMaintenanceService } from '../../../services/adminMaintenanceService';
import { categoriesService } from '../../../services/categoriesService';
import { exportsService } from '../../../services/exportsService';
import { importsService } from '../../../services/importsService';
import { materialBrandsService } from '../../../services/materialBrandsService';
import { materialOriginsService } from '../../../services/materialOriginsService';
import { materialsService } from '../../../services/materialsService';
import { materialUnitsService } from '../../../services/materialUnitsService';
import { projectsService } from '../../../services/projectsService';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import { purchasePlansService } from '../../../services/purchasePlansService';
import { purchasePriceBookService } from '../../../services/purchasePriceBookService';
import { queryKeys } from '../../../services/queryKeys';
import { serviceExpenseItemsService } from '../../../services/serviceExpenseItemsService';
import { stocktakesService } from '../../../services/stocktakesService';
import {
  supplierContactsService,
  supplierGroupsService,
} from '../../../services/supplierDirectoryService';
import { supplierPriceBookService } from '../../../services/supplierPriceBookService';
import { suppliersService } from '../../../services/suppliersService';
import { transfersService } from '../../../services/transfersService';
import type { ClearAllResultDto } from '../../../types/wms';

interface MaintenanceClearTarget {
  id: string;
  label: string;
  description: string;
  title: string;
  entityName: string;
  unusedPolicyText?: string;
  linkedPolicyText?: string;
  onClear: () => Promise<ClearAllResultDto>;
  invalidateKeys: readonly QueryKey[];
}

interface MaintenanceModuleGroup {
  id: string;
  title: string;
  subtitle: string;
  items: readonly MaintenanceClearTarget[];
}

const MAINTENANCE_GROUPS: readonly MaintenanceModuleGroup[] = [
  {
    id: 'warehouse',
    title: 'Kho hàng',
    subtitle: 'Danh mục vật tư gốc và chứng từ nhập, xuất, chuyển, kiểm kê kho.',
    items: [
      {
        id: 'materials',
        label: 'Danh mục vật tư',
        description: 'Xóa vật tư chưa phát sinh giao dịch; vật tư đã sử dụng được lưu trữ.',
        title: 'Dọn sạch toàn bộ danh mục vật tư',
        entityName: 'vật tư',
        unusedPolicyText: 'Các vật tư chưa phát sinh giao dịch sẽ được xóa hoàn toàn khỏi cơ sở dữ liệu.',
        linkedPolicyText: 'Các vật tư đã có phát sinh giao dịch sẽ được chuyển sang trạng thái lưu trữ để bảo toàn lịch sử phiếu kho.',
        onClear: () => materialsService.clearAll(),
        invalidateKeys: [queryKeys.materials.all, queryKeys.stock.matrix],
      },
      {
        id: 'categories',
        label: 'Cây danh mục vật tư',
        description: 'Dọn sạch cây 5 cấp chưa gắn vật tư.',
        title: 'Dọn sạch toàn bộ cây danh mục vật tư',
        entityName: 'danh mục vật tư',
        onClear: () => categoriesService.clearAll(),
        invalidateKeys: [queryKeys.categories.tree, queryKeys.materials.all],
      },
      {
        id: 'material-units',
        label: 'Đơn vị tính',
        description: 'Xóa các đơn vị tính chưa được sử dụng trên vật tư.',
        title: 'Dọn sạch toàn bộ danh mục đơn vị tính',
        entityName: 'đơn vị tính',
        onClear: () => materialUnitsService.clearAll(),
        invalidateKeys: [queryKeys.materialUnits.all],
      },
      {
        id: 'material-origins',
        label: 'Xuất xứ vật tư',
        description: 'Xóa danh mục quốc gia xuất xứ chưa gắn vật tư.',
        title: 'Dọn sạch toàn bộ danh mục xuất xứ',
        entityName: 'xuất xứ',
        onClear: () => materialOriginsService.clearAll(),
        invalidateKeys: [queryKeys.materialOrigins.all],
      },
      {
        id: 'material-brands',
        label: 'Nhãn hiệu / Hãng',
        description: 'Xóa danh mục nhãn hiệu / hãng sản xuất chưa gắn vật tư.',
        title: 'Dọn sạch toàn bộ danh mục nhãn hiệu / hãng',
        entityName: 'nhãn hiệu / hãng',
        onClear: () => materialBrandsService.clearAll(),
        invalidateKeys: [queryKeys.materialBrands.all],
      },
      {
        id: 'imports',
        label: 'Phiếu nhập kho',
        description: 'Xóa phiếu nhập nháp hoặc chờ duyệt chưa hoàn tất nhập kho.',
        title: 'Dọn sạch danh sách phiếu nhập kho',
        entityName: 'phiếu nhập kho',
        unusedPolicyText: 'Chỉ xóa các phiếu nhập nháp hoặc chờ duyệt chưa hoàn tất nhập kho.',
        linkedPolicyText: 'Các phiếu nhập đã duyệt hoàn tất sẽ được giữ nguyên để bảo toàn thẻ kho.',
        onClear: () => importsService.clearAll(),
        invalidateKeys: [queryKeys.imports.all, queryKeys.stock.matrix, queryKeys.projects.all],
      },
      {
        id: 'exports',
        label: 'Phiếu xuất kho',
        description: 'Xóa phiếu xuất nháp hoặc chờ duyệt chưa trừ tồn.',
        title: 'Dọn sạch danh sách phiếu xuất kho',
        entityName: 'phiếu xuất kho',
        unusedPolicyText: 'Chỉ xóa các phiếu xuất nháp hoặc chờ duyệt chưa hoàn tất trừ tồn.',
        linkedPolicyText: 'Các phiếu xuất đã duyệt hoàn tất sẽ được giữ nguyên để bảo toàn thẻ kho.',
        onClear: () => exportsService.clearAll(),
        invalidateKeys: [queryKeys.exports.all, queryKeys.stock.matrix, queryKeys.projects.all],
      },
      {
        id: 'transfers',
        label: 'Phiếu chuyển kho',
        description: 'Xóa phiếu chuyển kho nháp hoặc chờ duyệt chưa hoàn tất.',
        title: 'Dọn sạch danh sách phiếu chuyển kho',
        entityName: 'phiếu chuyển kho',
        unusedPolicyText: 'Chỉ xóa các phiếu chuyển nháp hoặc chờ duyệt chưa hoàn tất.',
        linkedPolicyText: 'Các phiếu chuyển đã duyệt hoàn tất sẽ được giữ nguyên để bảo toàn thẻ kho.',
        onClear: () => transfersService.clearAll(),
        invalidateKeys: [queryKeys.transfers.all, queryKeys.stock.matrix, queryKeys.projects.all],
      },
      {
        id: 'stocktakes',
        label: 'Phiếu kiểm kê',
        description: 'Xóa phiếu kiểm kê nháp hoặc đã hủy chưa điều chỉnh tồn kho.',
        title: 'Dọn sạch danh sách phiếu kiểm kê',
        entityName: 'phiếu kiểm kê',
        unusedPolicyText: 'Chỉ xóa các phiếu kiểm kê nháp hoặc đã hủy chưa điều chỉnh tồn kho.',
        linkedPolicyText: 'Các phiếu kiểm kê đã duyệt điều chỉnh tồn kho sẽ được giữ nguyên để bảo toàn lịch sử.',
        onClear: () => stocktakesService.clearAll(),
        invalidateKeys: [queryKeys.stocktakes.all],
      },
    ],
  },
  {
    id: 'purchasing',
    title: 'Mua hàng',
    subtitle: 'Kế hoạch mua hàng, đơn mua hàng (PO) và sổ giá chào thầu.',
    items: [
      {
        id: 'purchase-plans',
        label: 'Kế hoạch mua hàng (KHMH)',
        description: 'Xóa KHMH nháp, chờ duyệt hoặc đã hủy chưa gắn PO.',
        title: 'Dọn sạch danh sách kế hoạch mua hàng',
        entityName: 'kế hoạch mua hàng',
        unusedPolicyText: 'Chỉ xóa các phiếu nháp, chờ duyệt hoặc đã hủy chưa gắn đơn mua hàng (PO).',
        linkedPolicyText: 'Các phiếu đã duyệt hoặc đã gắn PO sẽ được giữ nguyên để bảo toàn lịch sử hệ thống.',
        onClear: () => purchasePlansService.clearAll(),
        invalidateKeys: [queryKeys.purchasePlans.all, queryKeys.factoryPurchasing.all],
      },
      {
        id: 'purchase-orders',
        label: 'Đơn mua hàng (PO)',
        description: 'Xóa PO nháp hoặc đã hủy chưa phát sinh nhập kho / thanh toán.',
        title: 'Dọn sạch danh sách đơn mua hàng (PO)',
        entityName: 'đơn hàng PO',
        unusedPolicyText: 'Chỉ xóa các đơn hàng nháp hoặc đã hủy chưa phát sinh nhập kho / thanh toán.',
        linkedPolicyText: 'Các đơn hàng đã duyệt, đang giao hoặc đã nhập kho / thanh toán sẽ được giữ nguyên để bảo toàn lịch sử.',
        onClear: () => purchaseOrdersService.clearAll(),
        invalidateKeys: [queryKeys.purchaseOrders.all, queryKeys.factoryPurchasing.all],
      },
      {
        id: 'purchase-price-book',
        label: 'Sổ giá chào thầu',
        description: 'Dọn sạch dữ liệu sổ giá chào thầu chưa khóa.',
        title: 'Dọn sạch toàn bộ Sổ giá chào thầu',
        entityName: 'dữ liệu sổ giá chào thầu',
        onClear: () => purchasePriceBookService.clearAll(),
        invalidateKeys: [queryKeys.purchasePriceBook.all],
      },
    ],
  },
  {
    id: 'suppliers',
    title: 'Nhà cung cấp',
    subtitle: 'Hồ sơ nhà cung cấp, phân nhóm, liên hệ và sổ giá NCC.',
    items: [
      {
        id: 'suppliers',
        label: 'Danh sách nhà cung cấp',
        description: 'Xóa nhà cung cấp chưa phát sinh đơn hàng hoặc chứng từ.',
        title: 'Dọn sạch toàn bộ danh sách nhà cung cấp',
        entityName: 'nhà cung cấp',
        onClear: () => suppliersService.clearAll(),
        invalidateKeys: [queryKeys.suppliers.all],
      },
      {
        id: 'supplier-groups',
        label: 'Nhóm nhà cung cấp',
        description: 'Xóa nhóm và mô tả phân loại NCC chưa liên kết.',
        title: 'Dọn sạch toàn bộ nhóm nhà cung cấp',
        entityName: 'nhóm nhà cung cấp',
        onClear: () => supplierGroupsService.clearAll(),
        invalidateKeys: [queryKeys.supplierGroups.all],
      },
      {
        id: 'supplier-contacts',
        label: 'Liên hệ nhà cung cấp',
        description: 'Xóa danh sách người liên hệ của nhà cung cấp.',
        title: 'Dọn sạch toàn bộ danh sách liên hệ NCC',
        entityName: 'liên hệ NCC',
        onClear: () => supplierContactsService.clearAll(),
        invalidateKeys: [queryKeys.supplierContacts.all],
      },
      {
        id: 'supplier-price-book',
        label: 'Sổ giá nhà cung cấp',
        description: 'Xóa bản ghi đơn giá NCC theo chính sách an toàn.',
        title: 'Dọn sạch toàn bộ Sổ giá NCC',
        entityName: 'đơn giá nhà cung cấp',
        onClear: () => supplierPriceBookService.clearAll(),
        invalidateKeys: [queryKeys.supplierPriceBook.all],
      },
    ],
  },
  {
    id: 'projects',
    title: 'Dự án',
    subtitle: 'Danh sách dự án EPC và danh mục dịch vụ / chi phí.',
    items: [
      {
        id: 'projects',
        label: 'Danh sách dự án',
        description: 'Xóa dự án chưa phát sinh tồn kho, KHMH hoặc chứng từ.',
        title: 'Dọn sạch toàn bộ danh sách dự án',
        entityName: 'dự án',
        onClear: () => projectsService.clearAll(),
        invalidateKeys: [queryKeys.projects.all],
      },
      {
        id: 'service-expense-items',
        label: 'Danh mục Dịch vụ & Chi phí',
        description: 'Xóa các mã dịch vụ & chi phí chưa gắn KHMH hoặc PO.',
        title: 'Dọn sạch toàn bộ danh mục Dịch vụ & Chi phí',
        entityName: 'dịch vụ / chi phí',
        onClear: () => serviceExpenseItemsService.clearAll(),
        invalidateKeys: [queryKeys.serviceExpenseItems.all],
      },
    ],
  },
];

export default function AdminMaintenancePanel() {
  const queryClient = useQueryClient();
  const [activeTarget, setActiveTarget] = useState<MaintenanceClearTarget | null>(null);

  const statusQuery = useQuery({
    queryKey: queryKeys.adminMaintenance.status,
    queryFn: () => adminMaintenanceService.getStatus(),
    retry: false,
  });

  const envAllowsClear = import.meta.env.VITE_ENABLE_ADMIN_CLEAR !== 'false';
  const isClearEnabled =
    statusQuery.isSuccess && statusQuery.data?.enableClearAll === true && envAllowsClear;

  if (statusQuery.isLoading) {
    return (
      <SectionCard>
        <div className="py-8 text-center text-sm text-[var(--md-on-surface-variant)]">
          Đang kiểm tra trạng thái bảo trì dữ liệu…
        </div>
      </SectionCard>
    );
  }

  if (!isClearEnabled) {
    const errorNotice = statusQuery.isError
      ? getApiErrorMessage(statusQuery.error, 'Không thể xác minh trạng thái bảo trì từ máy chủ.')
      : null;

    return (
      <SectionCard>
        <EmptyState
          icon={Lock}
          message="Chức năng dọn dữ liệu đang bị khóa trên môi trường Production (AdminMaintenance:EnableClearAll = false)."
          action={
            <div className="flex flex-col items-center gap-3">
              <p className="max-w-lg text-center text-xs text-[var(--md-on-surface-variant)]">
                {errorNotice
                  ? `${errorNotice} Để đảm bảo an toàn dữ liệu, toàn bộ nút dọn sạch đã được khóa mặc định.`
                  : 'Chỉ cho phép sử dụng trên môi trường thử nghiệm/staging khi cấu hình AdminMaintenance:EnableClearAll = true và VITE_ENABLE_ADMIN_CLEAR không đặt false.'}
              </p>
              {statusQuery.isError && (
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  leftIcon={RefreshCw}
                  onClick={() => { void statusQuery.refetch(); }}
                >
                  Thử kiểm tra lại
                </Button>
              )}
            </div>
          }
        />
      </SectionCard>
    );
  }

  return (
    <div className="space-y-4">
      <div
        role="alert"
        className="flex items-start gap-3 rounded-lg border border-[var(--tint-warning-border)] bg-[var(--md-warning-container)] px-4 py-3 text-sm text-[var(--md-on-warning-container)]"
      >
        <ShieldAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
        <div className="space-y-1">
          <div className="font-semibold">
            Khu vực bảo trì dữ liệu (AdminMaintenance:EnableClearAll = true)
          </div>
          <p className="text-xs leading-relaxed">
            Mỗi thao tác dọn sạch yêu cầu xác nhận 2 bước và nhập chính xác{' '}
            <code className="font-mono font-bold">XOA HET</code>. Dữ liệu đã phát sinh giao dịch
            hoặc liên kết chứng từ sẽ được giữ nguyên / lưu trữ theo chính sách toàn vẹn của hệ thống.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {MAINTENANCE_GROUPS.map(group => (
          <SectionCard
            key={group.id}
            title={group.title}
            subtitle={group.subtitle}
          >
            <div className="space-y-2.5">
              {group.items.map(item => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
                      <AlertTriangle size={14} className="shrink-0 text-[var(--md-error)]" aria-hidden />
                      <span>{item.label}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                      {item.description}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    leftIcon={Trash2}
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => setActiveTarget(item)}
                  >
                    Dọn sạch
                  </Button>
                </div>
              ))}
            </div>
          </SectionCard>
        ))}
      </div>

      {activeTarget ? (
        <AdminClearConfirmModal
          isOpen
          onClose={() => setActiveTarget(null)}
          title={activeTarget.title}
          entityName={activeTarget.entityName}
          unusedPolicyText={activeTarget.unusedPolicyText}
          linkedPolicyText={activeTarget.linkedPolicyText}
          onClear={activeTarget.onClear}
          onCleared={async () => {
            await Promise.all(
              activeTarget.invalidateKeys.map(queryKey =>
                queryClient.invalidateQueries({ queryKey }),
              ),
            );
          }}
        />
      ) : null}
    </div>
  );
}
