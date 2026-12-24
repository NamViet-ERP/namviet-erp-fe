import { AlertTriangle } from 'lucide-react';
import { useCompanyAvailability } from '../../hooks/useCompanyAvailability';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../lib/wms/stockTerminology';
import CreatePurchasePlanModal from '../../components/purchasing/CreatePurchasePlanModal';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import EntityCodeLink from '../../components/ui/EntityCodeLink';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import TableShell from '../../components/ui/TableShell';
import { getApiErrorMessage } from '../../lib/apiClient';
import { PlanRevisionModal } from './plans/PlanRevisionModal';
import { PlanRevisionsBar } from './plans/PlanRevisionsBar';
import PurchasePlanDetailActions from './plans/PurchasePlanDetailActions';
import PurchasePlanDetailLinesTable from './plans/PurchasePlanDetailLinesTable';
import {
  PurchasePlanRevisionsCard,
  PurchasePlanVersionStrip,
} from './plans/PurchasePlanRevisionsPanel';
import RelatedPurchaseOrdersCard from './plans/RelatedPurchaseOrdersCard';
import { usePurchasePlanDetailController } from './plans/usePurchasePlanDetailController';

function formatPlanTitle(code?: string): string {
  const trimmed = code?.trim();
  if (!trimmed) return 'Chi tiết KHMH';
  return /^khmh([\s_-]|$)/i.test(trimmed) ? trimmed : `KHMH ${trimmed}`;
}

/** Chi tiết KHMH — header kiểu HR + meta/tổng tiền căn chỉnh + bảng dòng. */
export default function PurchasePlanDetailPage() {
  const vm = usePurchasePlanDetailController();
  const { availabilityByCode } = useCompanyAvailability(Boolean(vm.plan));
  const baseBreadcrumbs = [
    { label: 'Mua hàng', to: '/purchasing/dashboard' },
    {
      label: vm.isFactory
        ? (vm.isAdhoc ? 'Phát sinh Kho VT phụ' : 'KHMH Kho VT phụ')
        : (vm.isAdhoc ? 'Mua hàng phát sinh' : 'Kế hoạch mua hàng'),
      to: vm.listPath,
    },
  ];

  if (vm.isError) {
    return (
      <PageShell variant="detail" className="w-full pur-detail">
        <PageHeader
          variant="detail"
          onBack={vm.back}
          breadcrumbs={[...baseBreadcrumbs, { label: vm.code || 'Chi tiết' }]}
          title={formatPlanTitle(vm.code)}
        />
        <EmptyState
          message={getApiErrorMessage(vm.error, 'Không tải được chi tiết KHMH.')}
          action={(
            <Button type="button" variant="filled" size="sm" onClick={() => { void vm.refetch(); }}>
              Thử lại
            </Button>
          )}
        />
      </PageShell>
    );
  }

  if (vm.isLoading || !vm.plan) {
    return (
      <PageShell variant="detail" className="w-full pur-detail">
        <PageHeader
          variant="detail"
          onBack={vm.back}
          breadcrumbs={[...baseBreadcrumbs, { label: vm.code || 'Chi tiết' }]}
          title={formatPlanTitle(vm.code)}
        />
        <section className="pur-detail__card">
          <TableShell loading skeletonRows={6} colSpan={4} tableClassName="pur-erp__table" />
        </section>
      </PageShell>
    );
  }

  const { plan } = vm;
  const projectSubtitle = vm.isFactory
    ? FACTORY_WAREHOUSE_FULL_LABEL
    : (plan.projectName || plan.projectCode || undefined);
  const hasLegacyRevisions = Boolean(
    (plan.revisions && plan.revisions.length > 0)
    || plan.supersedesPlanCode
    || plan.supersededByPlanCode
    || (plan.revisionNumber ?? 1) > 1,
  );
  const hasInPlaceRevisions = Boolean(
    vm.inPlaceRevisions.length > 0 || (plan.currentRevisionNumber ?? 1) > 1,
  );
  const hasRevisionHistory = hasLegacyRevisions || hasInPlaceRevisions;

  return (
    <PageShell variant="detail" className="w-full pur-detail">
      <PageHeader
        variant="detail"
        onBack={vm.back}
        breadcrumbs={[...baseBreadcrumbs, { label: plan.code }]}
        title={formatPlanTitle(plan.code)}
        subtitle={projectSubtitle}
        actions={(
          <PurchasePlanDetailActions
            status={plan.status}
            kind={plan.kind ?? (vm.isAdhoc ? 'adhoc' : 'plan')}
            revisionNumber={plan.revisionNumber}
            currentRevisionNumber={plan.currentRevisionNumber}
            supersededByPlanCode={plan.supersededByPlanCode}
            isLatestRevision={plan.isLatestRevision}
            actionBusy={vm.actionBusy}
            revisionBusy={vm.createRevisionPending}
            activeOpenRevision={vm.activeOpenRevision}
            canSubmit={vm.canSubmit}
            canApproveL1={vm.canApproveL1}
            canApproveL2={vm.canApproveL2}
            canReject={vm.canReject}
            canRemake={vm.canRemake}
            canRevise={vm.canUpdate}
            isAdmin={vm.isAdmin}
            isUsed={plan.isUsed}
            onEdit={() => vm.setEditOpen(true)}
            onSubmit={vm.submitPlan}
            onApproveL1={vm.approveL1}
            onApproveL2={vm.approveL2}
            onOpenReject={() => { vm.setRejectReason(''); vm.setRejectOpen(true); }}
            onOpenUnapprove={() => vm.setUnapproveOpen(true)}
            onOpenDelete={() => vm.setDeleteOpen(true)}
            onRemake={vm.handleRemake}
            onRevise={vm.handleRevise}
            onOpenRevision={vm.openRevision}
            onReopen={() => { void vm.setPlanStatus('approved'); }}
            onOpenClose={() => vm.setConfirmClose(true)}
          />
        )}
      />

      {hasInPlaceRevisions ? (
        <PlanRevisionsBar
          revisions={vm.inPlaceRevisions}
          currentRevisionNumber={plan.currentRevisionNumber ?? 1}
          selectedRevisionId={vm.selectedRevisionId}
          kind={plan.kind ?? (vm.isAdhoc ? 'adhoc' : 'plan')}
          onSelectRevision={vm.openRevision}
        />
      ) : null}

      <PurchasePlanVersionStrip
        currentCode={plan.code}
        currentStatus={plan.status}
        revisions={plan.revisions}
        listPath={vm.detailBase}
        label={hasInPlaceRevisions && (plan.revisions?.length ?? 0) > 1 ? 'Lịch sử mã cũ' : undefined}
      />

      <section className="pur-detail__card" aria-label="Thông tin kế hoạch">
        <div className="pur-detail__meta">
          {vm.headerMeta.map(m => (
            <div key={m.label} className="pur-detail__field">
              <div className="pur-detail__field-label">{m.label}</div>
              <div className="pur-detail__field-value">{m.value}</div>
            </div>
          ))}
          {plan.supersedesPlanCode ? (
            <div className="pur-detail__field">
              <div className="pur-detail__field-label">Điều chỉnh từ</div>
              <div className="pur-detail__field-value">
                <EntityCodeLink
                  code={plan.supersedesPlanCode}
                  to={`${vm.detailBase}/${encodeURIComponent(plan.supersedesPlanCode)}`}
                />
              </div>
            </div>
          ) : null}
          {plan.supersededByPlanCode ? (
            <div className="pur-detail__field">
              <div className="pur-detail__field-label">Được thay thế bởi</div>
              <div className="pur-detail__field-value">
                <EntityCodeLink
                  code={plan.supersededByPlanCode}
                  to={`${vm.detailBase}/${encodeURIComponent(plan.supersededByPlanCode)}`}
                />
              </div>
            </div>
          ) : null}
        </div>
        <div className="pur-detail__totals" aria-label="Tổng tiền">
          {vm.totals.map(t => (
            <div key={t.label} className={`pur-detail__total pur-detail__total--${t.tone}`}>
              <div className="pur-detail__total-label">{t.label}</div>
              <div className="pur-detail__total-value">{t.value}</div>
            </div>
          ))}
        </div>
      </section>

      {vm.warnRisks.length > 0 ? (
        <section className="pur-create-plan__risk-list" aria-label="Cảnh báo NCC và vật tư" role="status">
          {vm.warnRisks.map(risk => (
            <div
              key={`${risk.materialCode}|${risk.supplierId ?? ''}|${risk.supplierName ?? ''}`}
              className="pur-create-plan__risk-banner"
            >
              <AlertTriangle size={16} aria-hidden />
              <div>
                <strong>
                  Cảnh báo NCC {risk.supplierName || '—'} / {risk.materialCode}
                </strong>
                {risk.reasons.map(reason => (
                  <p key={reason}>{reason}</p>
                ))}
                <p>Chỉ cảnh báo mềm - không chặn duyệt.</p>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      <RelatedPurchaseOrdersCard orders={plan.relatedOrders} />

      <PurchasePlanRevisionsCard plan={plan} listPath={vm.detailBase} />

      <PurchasePlanDetailLinesTable lines={vm.lines} availabilityByCode={availabilityByCode} />

      {!hasRevisionHistory ? (
        <p className="pur-detail__muted">Chưa có lịch sử thay đổi.</p>
      ) : null}

      <ConfirmDialog
        isOpen={vm.confirmClose}
        onClose={() => vm.setConfirmClose(false)}
        onConfirm={() => { void vm.setPlanStatus('closed'); }}
        title="Đóng kế hoạch mua hàng"
        message={`Đóng KHMH ${plan.code}? Sau khi đóng sẽ không tạo được đơn mua hàng từ kế hoạch này.`}
        confirmLabel="Đóng"
        variant="danger"
        isLoading={vm.updatePending}
      />

      <ConfirmDialog
        isOpen={vm.deleteOpen}
        onClose={() => vm.setDeleteOpen(false)}
        onConfirm={() => { void vm.confirmDelete(); }}
        title="Xóa phiếu?"
        message={`Xóa ${plan.code}? Chỉ xóa được khi phiếu chưa sử dụng (chưa phát sinh đơn mua hàng, phiếu kho hay phiên bản kế thừa).`}
        confirmLabel="Xóa"
        variant="danger"
        isLoading={vm.deletePending}
      />

      <ConfirmDialog
        isOpen={vm.unapproveOpen}
        onClose={() => vm.setUnapproveOpen(false)}
        onConfirm={() => { void vm.confirmUnapprove(); }}
        title="Hủy duyệt kế hoạch mua hàng?"
        message={`Xác nhận hủy duyệt ${plan.code}? Phiếu sẽ quay về trạng thái Nháp (chỉ thực hiện được khi chưa tạo đơn mua hàng PO).`}
        confirmLabel="Xác nhận hủy duyệt"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={vm.unapprovePending}
      />

      <ConfirmDialog
        isOpen={vm.rejectOpen}
        onClose={() => { vm.setRejectOpen(false); vm.setRejectReason(''); }}
        onConfirm={vm.confirmReject}
        title="Từ chối duyệt?"
        message={(
          <div className="space-y-2">
            <p>Từ chối {plan.code}? Phiếu sẽ đánh dấu từ chối; cung ứng có thể Lập phiếu mới.</p>
            <textarea
              className="form-input w-full"
              rows={3}
              placeholder="Lý do từ chối (tuỳ chọn)"
              value={vm.rejectReason}
              onChange={e => vm.setRejectReason(e.target.value)}
            />
          </div>
        )}
        confirmLabel="Từ chối"
        variant="danger"
        isLoading={vm.rejectPending}
      />

      <CreatePurchasePlanModal
        open={vm.editOpen}
        kind={vm.isAdhoc ? 'adhoc' : 'plan'}
        targetScope={vm.isFactory ? 'factory' : 'project'}
        editCode={plan.code}
        onClose={() => vm.setEditOpen(false)}
        onSaved={() => {
          vm.setEditOpen(false);
          void vm.refetch();
        }}
      />

      <PlanRevisionModal
        isOpen={Boolean(vm.selectedRevision)}
        planCode={plan.code}
        kind={plan.kind ?? (vm.isAdhoc ? 'adhoc' : 'plan')}
        revision={vm.selectedRevision}
        canUpdate={vm.canUpdate}
        canSubmit={vm.canSubmit}
        canApproveL1={vm.canApproveL1}
        canApproveL2={vm.canApproveL2}
        canReject={vm.canReject}
        onClose={vm.closeRevision}
        onRevisionUpdated={vm.handleRevisionUpdated}
        onRevisionDeleted={vm.closeRevision}
      />
    </PageShell>
  );
}
