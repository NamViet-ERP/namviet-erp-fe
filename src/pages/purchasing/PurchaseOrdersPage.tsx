import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import AdminClearCatalogAction from '../../components/shared/AdminClearCatalogAction';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import { queryKeys } from '../../services/queryKeys';
import PurchaseOrdersFilterBar from './orders/PurchaseOrdersFilterBar';
import PurchaseOrdersTable from './orders/PurchaseOrdersTable';
import { usePurchaseOrdersController } from './orders/usePurchaseOrdersController';

/** Danh sách đơn hàng PO — cột + bộ lọc theo spec. */
export default function PurchaseOrdersPage() {
  const queryClient = useQueryClient();
  const vm = usePurchaseOrdersController();

  return (
    <PageShell className="pur-erp pur-erp--plan pur-erp--po">
      <PageHeader
        eyebrow="Mua hàng"
        title="Đơn hàng"
        subtitle="PO theo KHMH — theo dõi đặt hàng, giao hàng và thanh toán"
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <AdminClearCatalogAction
              title="Dọn sạch danh sách đơn mua hàng (PO)"
              entityName="đơn hàng PO"
              unusedPolicyText="Chỉ xóa các đơn hàng nháp hoặc đã hủy chưa phát sinh nhập kho / thanh toán."
              linkedPolicyText="Các đơn hàng đã duyệt, đang giao hoặc đã nhập kho / thanh toán sẽ được giữ nguyên để bảo toàn lịch sử."
              onClear={() => purchaseOrdersService.clearAll()}
              onCleared={() => queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all })}
            />
            <Button
              type="button"
              variant="filled"
              size="sm"
              leftIcon={Plus}
              onClick={vm.navigateNewOrder}
            >
              Tạo PO
            </Button>
          </div>
        )}
      />

      <SectionCard noPadding>
        <PurchaseOrdersFilterBar
          supplierName={vm.supplierName}
          onSupplierNameChange={vm.setSupplierName}
          planCode={vm.planCode}
          onPlanCodeChange={vm.setPlanCode}
          projectCode={vm.projectCode}
          onProjectCodeChange={vm.setProjectCode}
          projects={vm.projects}
          selectedProject={vm.selectedProject}
          projectBudgetRemaining={vm.projectBudgetRemaining}
          approvalStatus={vm.approvalStatus}
          onApprovalStatusChange={vm.setApprovalStatus}
          orderPlacementStatus={vm.orderPlacementStatus}
          onOrderPlacementStatusChange={vm.setOrderPlacementStatus}
          deliveryStatus={vm.deliveryStatus}
          onDeliveryStatusChange={vm.setDeliveryStatus}
          paymentStatus={vm.paymentStatus}
          onPaymentStatusChange={vm.setPaymentStatus}
          paymentWarning={vm.paymentWarning}
          onPaymentWarningChange={vm.setPaymentWarning}
          hasActiveFilters={vm.hasActiveFilters}
          onReset={vm.resetFilters}
        />

        <PurchaseOrdersTable
          items={vm.items}
          isLoading={vm.isLoading}
          errorMessage={vm.errorMessage}
          canSubmit={vm.canSubmit}
          canApproveL1={vm.canApproveL1}
          canApproveL2={vm.canApproveL2}
          actionBusy={vm.actionBusy}
          showActionsCol={vm.showActionsCol}
          onSubmit={code => { void vm.handleSubmit(code); }}
          onApproveL1={code => { void vm.handleApproveL1(code); }}
          onApproveL2={code => { void vm.handleApproveL2(code); }}
          onOpenOrder={vm.openOrder}
          rowActions={vm.rowActions}
          pagination={vm.pagination}
        />
      </SectionCard>

      <ConfirmDialog
        isOpen={Boolean(vm.unapproveTarget)}
        onClose={() => vm.setUnapproveTarget(null)}
        onConfirm={() => { void vm.confirmUnapprove(); }}
        title={`Hủy duyệt ${vm.unapproveTarget?.code ?? ''}?`}
        message="Đơn hàng đã đặt — hủy duyệt sẽ đưa đơn về Nháp và bỏ trạng thái Đã đặt nếu chưa nhập kho/thanh toán"
        confirmLabel="Xác nhận hủy duyệt"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={vm.unapproving}
      />

      <ConfirmDialog
        isOpen={Boolean(vm.rejectCode)}
        title="Từ chối duyệt đơn hàng?"
        message={(
          <div className="space-y-2">
            <p>Từ chối {vm.rejectCode}? Cung ứng có thể chỉnh sửa và gửi duyệt lại.</p>
            <textarea
              className="form-input w-full text-sm"
              rows={3}
              placeholder="Lý do từ chối (tuỳ chọn)"
              value={vm.rejectReason}
              onChange={e => vm.setRejectReason(e.target.value)}
            />
          </div>
        )}
        confirmLabel="Từ chối"
        variant="danger"
        isLoading={vm.rejecting}
        onConfirm={() => { void vm.confirmReject(); }}
        onClose={() => { vm.setRejectCode(null); vm.setRejectReason(''); }}
      />
    </PageShell>
  );
}
