import PoAttachmentsPanel from '../../../components/purchasing/PoAttachmentsPanel';
import PoCommentsPanel from '../../../components/purchasing/PoCommentsPanel';
import PoVoucherPreview from '../../../components/purchasing/PoVoucherPreview';
import Button from '../../../components/ui/Button';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import EmptyState from '../../../components/ui/EmptyState';
import PageHeader from '../../../components/ui/PageHeader';
import PageShell from '../../../components/ui/PageShell';
import TableShell from '../../../components/ui/TableShell';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { PoDeliveryEvaluationsSection } from './PoDeliveryEvaluationsSection';
import { PoDetailHeaderActions } from './PoDetailHeaderActions';
import { PoDetailLinesTable } from './PoDetailLinesTable';
import { PoDetailSummaryCard } from './PoDetailSummaryCard';
import { PoInstallmentsSection } from './PoInstallmentsSection';
import { PoRelatedImportsSection } from './PoRelatedImportsSection';
import { PoRevisionModal } from './PoRevisionModal';
import { PoRevisionsBar } from './PoRevisionsBar';
import { PoServiceAcceptanceSection } from './PoServiceAcceptanceSection';
import { computePoLineAmount, computeVatAmount } from './poDetailHelpers';
import { usePurchaseOrderDetail } from './usePurchaseOrderDetail';

export function PurchaseOrderDetailView({ code }: { code: string }) {
  const d = usePurchaseOrderDetail(code);

  return (
    <PageShell variant="detail" className="w-full pur-detail">
      <div className="no-print">
        <PageHeader
          variant="detail"
          onBack={d.requestBack}
          breadcrumbs={[
            { label: 'Mua hàng', to: '/purchasing/dashboard' },
            {
              label: d.isFactoryOrder ? 'Mua hàng Kho vật tư phụ' : 'Đơn hàng',
              to: d.ordersListPath,
            },
            { label: code.trim() },
          ]}
          title={/^po([\s_-]|$)/i.test(code.trim()) ? code.trim() : `PO ${code.trim()}`}
          subtitle={d.order?.supplierName || d.order?.planCode || undefined}
          actions={(
            <PoDetailHeaderActions
              order={d.order}
              editing={d.editing}
              actionBusy={d.actionBusy}
              updatePending={d.updatePending}
              canUpdate={d.canUpdate}
              canSubmit={d.canSubmit}
              canApproveL1={d.canApproveL1}
              canApproveL2={d.canApproveL2}
              canReject={d.canReject}
              canUnapprove={d.canUnapprove}
              isAdmin={d.isAdmin}
              canPlace={d.canPlace}
              canCancelOrder={d.canCancelOrder}
              isDraft={d.isDraft}
              isPendingL1={d.isPendingL1}
              isPendingL2={d.isPendingL2}
              isApproved={d.isApproved}
              isRejected={d.isRejected}
              isPlaced={d.isPlaced}
              onPrint={d.printDoc}
              onStartEdit={d.startEdit}
              onCancelEdit={d.cancelEdit}
              onSaveEdit={() => { void d.saveEdit(); }}
              onAction={kind => { void d.runAction(kind); }}
              onOpenReject={() => {
                d.setRejectReason('');
                d.setRejectDialogOpen(true);
              }}
              onOpenCancelOrder={() => {
                d.setCancelReason('');
                d.setCancelDialogOpen(true);
              }}
              currentRevisionNumber={d.order?.currentRevisionNumber ?? 1}
              hasRevisions={d.revisions.length > 0}
              activeRevision={d.activeRevision ?? null}
              revisionBusy={d.createRevisionPending}
              onCreateRevision={() => { void d.startRevision(); }}
              onOpenRevision={d.openRevision}
            />
          )}
        />

        {d.isError ? (
          <EmptyState
            message={getApiErrorMessage(d.error, 'Không tải được chi tiết đơn hàng.')}
            action={(
              <Button type="button" variant="filled" size="sm" onClick={() => { void d.refetch(); }}>
                Thử lại
              </Button>
            )}
          />
        ) : d.isLoading || !d.order ? (
          <section className="pur-detail__card">
            <TableShell loading skeletonRows={5} colSpan={4} tableClassName="pur-erp__table" />
          </section>
        ) : (
          <>
            <PoRevisionsBar
              revisions={d.revisions}
              currentRevisionNumber={d.order.currentRevisionNumber ?? 1}
              selectedRevisionId={d.selectedRevisionId}
              onSelectRevision={d.openRevision}
            />

            {(() => {
              let livePlanTotalAmount: number | undefined;
              let liveTotalAmount: number | undefined;
              let liveVatAmount: number | undefined;
              let liveTotalAfterVat: number | undefined;
              let liveVarianceAmount: number | undefined;
              let liveVariancePercent: number | null | undefined;
              if (d.editing) {
                let planSum = 0;
                let poSum = 0;
                let vatSum = 0;
                for (const line of d.lines) {
                  const draft = d.editLines[line.id];
                  const qty = Number(String(draft?.qty ?? line.ordered).replace(',', '.')) || 0;
                  const price = parseCurrencyInput(draft?.unitPrice ?? String(line.poPrice));
                  const planUnitPrice = line.planUnitPrice ?? line.estPrice ?? 0;
                  const computedPlanAmt = computePoLineAmount(
                    qty,
                    planUnitPrice,
                    line.planKgPerUnit ?? line.kgPerUnit,
                  );
                  const computedPoAmt = computePoLineAmount(qty, price, line.kgPerUnit);
                  const safePoAmt = Number.isFinite(computedPoAmt) ? computedPoAmt : line.lineAmount;
                  const rawVatPct = Number(String(draft?.vatPercent ?? line.vatPercent ?? 0).replace(',', '.'));
                  const safeVatPct = Number.isFinite(rawVatPct) && rawVatPct >= 0 ? Math.min(100, rawVatPct) : 0;
                  planSum += Number.isFinite(computedPlanAmt) ? computedPlanAmt : (line.planLineAmount ?? 0);
                  poSum += safePoAmt;
                  vatSum += computeVatAmount(safePoAmt, safeVatPct);
                }
                livePlanTotalAmount = planSum;
                liveTotalAmount = poSum;
                liveVatAmount = Math.round(vatSum * 100) / 100;
                liveTotalAfterVat = Math.round((poSum + liveVatAmount) * 100) / 100;
                liveVarianceAmount = poSum - planSum;
                liveVariancePercent = planSum > 0
                  ? Math.round((liveVarianceAmount / planSum) * 10000) / 100
                  : null;
              }
              return (
                <PoDetailSummaryCard
                  order={d.order}
                  editing={d.editing}
                  canEdit={Boolean(d.canUpdate && (d.isDraft || d.isRejected) && !d.editing)}
                  onStartEdit={d.startEdit}
                  editOrderDate={d.editOrderDate}
                  editNote={d.editNote}
                  editSupplierId={d.editSupplierId}
                  supplierOptions={d.supplierOptions}
                  onEditOrderDateChange={d.setEditOrderDate}
                  onEditNoteChange={d.setEditNote}
                  onEditSupplierIdChange={d.setEditSupplierId}
                  approval={d.approval}
                  placement={d.placement}
                  delivery={d.delivery}
                  payment={d.payment}
                  paymentWarning={d.paymentWarning}
                  livePlanTotalAmount={livePlanTotalAmount}
                  liveTotalAmount={liveTotalAmount}
                  liveVatAmount={liveVatAmount}
                  liveTotalAfterVat={liveTotalAfterVat}
                  liveVarianceAmount={liveVarianceAmount}
                  liveVariancePercent={liveVariancePercent}
                />
              );
            })()}

            <PoDetailLinesTable
              key={code}
              lines={d.lines}
              editing={d.editing}
              editLines={d.editLines}
              onEditLinesChange={d.setEditLines}
            />

            <PoServiceAcceptanceSection
              poCode={code}
              order={d.order}
              canUpdate={d.canUpdate}
            />

            <PoRelatedImportsSection
              poCode={code}
              order={d.order}
            />

            {!d.isFactoryOrder ? (
              <PoRelatedImportsSection
                poCode={code}
                order={d.order}
                directDispatch
              />
            ) : null}

            <PoDeliveryEvaluationsSection poCode={code} />

            <PoInstallmentsSection
              poCode={code}
              installments={d.order.installments}
              canManage={d.canUpdate}
              onRefresh={d.refetch}
            />

            <PoAttachmentsPanel
              poCode={code}
              canUpload={d.canUpdate}
              onDirtyChange={d.setAttachDirty}
            />

            <PoCommentsPanel
              poCode={code}
              canComment
            />
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={d.leaveConfirmOpen}
        onClose={() => d.setLeaveConfirmOpen(false)}
        onConfirm={d.confirmLeave}
        title="Chưa lưu hồ sơ đính kèm"
        message="Bạn đang có tệp chưa lưu. Thoát trang sẽ mất các tệp này. Bạn có chắc muốn thoát?"
        confirmLabel="Thoát không lưu"
        cancelLabel="Ở lại"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={d.cancelDialogOpen}
        onClose={() => {
          d.setCancelDialogOpen(false);
          d.setCancelReason('');
        }}
        onConfirm={() => { void d.confirmCancelOrder(); }}
        title="Hủy đơn mua hàng (PO)?"
        message={(
          <div className="space-y-2">
            <p>
              Xác nhận hủy đơn hàng <strong>{d.order?.code ?? code}</strong>? Số lượng đã đặt sẽ được hoàn trả về KHMH.
            </p>
            <textarea
              className="form-input w-full"
              rows={3}
              placeholder="Lý do hủy PO (tuỳ chọn)"
              value={d.cancelReason}
              onChange={e => d.setCancelReason(e.target.value)}
            />
          </div>
        )}
        confirmLabel="Xác nhận hủy PO"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={d.cancelPending}
      />

      <ConfirmDialog
        isOpen={d.unapproveDialogOpen}
        onClose={() => d.setUnapproveDialogOpen(false)}
        onConfirm={() => { void d.confirmUnapprove(); }}
        title={`Hủy duyệt ${d.order?.code ?? code}?`}
        message="Đơn hàng đã đặt — hủy duyệt sẽ đưa đơn về Nháp và bỏ trạng thái Đã đặt nếu chưa nhập kho/thanh toán"
        confirmLabel="Xác nhận hủy duyệt"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={d.unapprovePending}
      />

      <ConfirmDialog
        isOpen={d.rejectDialogOpen}
        onClose={() => {
          d.setRejectDialogOpen(false);
          d.setRejectReason('');
        }}
        onConfirm={() => { void d.confirmReject(); }}
        title={`Từ chối duyệt ${d.order?.code ?? code}?`}
        message={(
          <div className="space-y-2">
            <p>
              Từ chối đơn hàng <strong>{d.order?.code ?? code}</strong>? Cung ứng có thể chỉnh sửa lại và gửi duyệt lại.
            </p>
            <textarea
              className="form-input w-full text-sm"
              rows={3}
              placeholder="Lý do từ chối (khuyến nghị nhập rõ lý do)"
              value={d.rejectReason}
              onChange={e => d.setRejectReason(e.target.value)}
            />
          </div>
        )}
        confirmLabel="Từ chối"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={d.rejectPending}
      />

      {d.printModel ? (
        <div className="po-voucher-print-sheet">
          <PoVoucherPreview model={d.printModel} />
        </div>
      ) : null}

      <PoRevisionModal
        isOpen={Boolean(d.selectedRevision)}
        poCode={d.order?.code ?? code}
        revision={d.selectedRevision}
        canUpdate={d.canUpdate}
        canSubmit={d.canSubmit}
        canApproveL1={d.canApproveL1}
        canApproveL2={d.canApproveL2}
        canReject={d.canReject}
        onClose={d.closeRevision}
        onRevisionUpdated={d.handleRevisionUpdated}
        onRevisionDeleted={d.closeRevision}
      />
    </PageShell>
  );
}
