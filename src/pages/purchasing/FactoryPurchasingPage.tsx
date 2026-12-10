import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRightLeft,
  Layers,
  PackagePlus,
  Plus,
  ShoppingCart,
  Wallet,
  Warehouse,
} from 'lucide-react';
import CreatePurchasePlanModal from '../../components/purchasing/CreatePurchasePlanModal';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FilterToolbar from '../../components/ui/FilterToolbar';
import KpiCard from '../../components/ui/KpiCard';
import MetricsStrip from '../../components/ui/MetricsStrip';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SearchBar from '../../components/ui/SearchBar';
import SectionCard from '../../components/ui/SectionCard';
import TabFilter from '../../components/ui/TabFilter';
import TableShell from '../../components/ui/TableShell';
import VoucherDateFilter from '../../components/warehouse/VoucherDateFilter';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../constants/pagination';
import { useFactoryStock, useFactorySummary } from '../../hooks/useFactoryPurchasing';
import { getApiErrorMessage } from '../../lib/apiClient';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import { fmtStockQty } from '../../lib/wms/stockQtyFormat';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../lib/wms/stockTerminology';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import PurchaseOrdersFilterBar from './orders/PurchaseOrdersFilterBar';
import PurchaseOrdersTable from './orders/PurchaseOrdersTable';
import { usePurchaseOrdersController } from './orders/usePurchaseOrdersController';
import { STATUS_TABS } from './plans/planStatusHelpers';
import PurchasePlansTable from './plans/PurchasePlansTable';
import { usePurchasePlansController } from './plans/usePurchasePlansController';

type FactoryTab = 'plans' | 'adhoc' | 'orders' | 'stock';

function parseFactoryTab(raw: string | null): FactoryTab {
  if (raw === 'adhoc' || raw === 'orders' || raw === 'stock' || raw === 'plans') {
    return raw;
  }
  return 'plans';
}

export default function FactoryPurchasingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseFactoryTab(searchParams.get('tab'));
  const canViewPrices = useCanViewWmsPrices();

  const setActiveTab = (next: string) => {
    const valid = parseFactoryTab(next);
    setSearchParams(
      prev => {
        const params = new URLSearchParams(prev);
        if (valid === 'plans') params.delete('tab');
        else params.set('tab', valid);
        params.delete('status');
        return params;
      },
      { replace: true },
    );
  };

  const { data: summary, isLoading: summaryLoading } = useFactorySummary();
  const {
    data: factoryStock = [],
    isLoading: stockLoading,
    isError: stockIsError,
    error: stockError,
  } = useFactoryStock();

  const planKind = activeTab === 'adhoc' ? 'adhoc' : 'plan';
  const plansVm = usePurchasePlansController(planKind, 'factory');
  const ordersVm = usePurchaseOrdersController('factory');

  const [stockSearch, setStockSearch] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);

  const filteredStock = useMemo(() => {
    if (!stockSearch.trim()) return factoryStock;
    return factoryStock.filter(item =>
      matchesVietnameseSearch(stockSearch, item.materialCode, item.materialName, item.unit),
    );
  }, [factoryStock, stockSearch]);

  const stockTotalPages = Math.max(1, Math.ceil(filteredStock.length / stockPageSize));
  const pagedStock = useMemo(
    () => filteredStock.slice((stockPage - 1) * stockPageSize, stockPage * stockPageSize),
    [filteredStock, stockPage, stockPageSize],
  );

  const stockTotalValue = useMemo(
    () => filteredStock.reduce((sum, item) => sum + (item.totalValue ?? 0), 0),
    [filteredStock],
  );

  const mainTabs = [
    { id: 'plans', label: 'KHMH Nhà máy' },
    { id: 'adhoc', label: 'Phát sinh Nhà máy' },
    { id: 'orders', label: 'Đơn hàng (PO) Nhà máy' },
    { id: 'stock', label: 'Tồn kho Nhà máy', count: factoryStock.length },
  ];

  const isPlanTab = activeTab === 'plans' || activeTab === 'adhoc';

  return (
    <PageShell className="pur-erp pur-erp--plan">
      <PageHeader
        eyebrow="Mua hàng"
        title="Mua hàng Nhà máy"
        subtitle={`Mua sắm tập trung vào ${FACTORY_WAREHOUSE_FULL_LABEL} — tách biệt ngân sách dự án cho đến khi xuất cấp công trình`}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'stock' ? (
              <Button
                type="button"
                variant="outlined"
                size="sm"
                leftIcon={ArrowRightLeft}
                onClick={() => navigate('/warehouse/transfer')}
              >
                Xuất cấp cho Dự án
              </Button>
            ) : null}
            {activeTab === 'orders' ? (
              <Button
                type="button"
                variant="filled"
                size="sm"
                leftIcon={Plus}
                onClick={ordersVm.navigateNewOrder}
              >
                Tạo PO
              </Button>
            ) : isPlanTab ? (
              <Button
                type="button"
                variant="filled"
                size="sm"
                leftIcon={Plus}
                onClick={() => { plansVm.setEditCode(null); plansVm.setCreateOpen(true); }}
              >
                {activeTab === 'adhoc' ? 'Tạo phát sinh Nhà máy' : 'Tạo KHMH Nhà máy'}
              </Button>
            ) : (
              <Button
                type="button"
                variant="filled"
                size="sm"
                leftIcon={Plus}
                onClick={() => {
                  setActiveTab('plans');
                  plansVm.setEditCode(null);
                  plansVm.setCreateOpen(true);
                }}
              >
                Tạo KHMH Nhà máy
              </Button>
            )}
          </div>
        )}
      />

      <MetricsStrip columns={5}>
        <KpiCard
          label="Tổng giá trị đơn hàng"
          value={formatCurrencyFull(summary?.totalPoAmount ?? 0)}
          icon={ShoppingCart}
          tone="primary"
          loading={summaryLoading}
        />
        <KpiCard
          label="Đã nhập kho nhà máy"
          value={formatCurrencyFull(summary?.totalImportedValue ?? 0)}
          icon={PackagePlus}
          tone="info"
          loading={summaryLoading}
        />
        <KpiCard
          label="Đã thanh toán"
          value={formatCurrencyFull(summary?.totalPaidAmount ?? 0)}
          icon={Wallet}
          tone="success"
          loading={summaryLoading}
        />
        <KpiCard
          label="Giá trị tồn kho nhà máy"
          value={formatCurrencyFull(summary?.currentStockValue ?? 0)}
          hint={`Số lượng tồn: ${fmtStockQty(summary?.currentStockQty ?? 0)}`}
          icon={Warehouse}
          tone="warning"
          loading={summaryLoading}
        />
        <KpiCard
          label="Đã phân bổ dự án"
          value={formatCurrencyFull(summary?.totalAllocatedToProjectsValue ?? 0)}
          icon={ArrowRightLeft}
          tone="neutral"
          loading={summaryLoading}
        />
      </MetricsStrip>

      <SectionCard noPadding>
        <div className="erp-filter-toolbar__tabs">
          <TabFilter tabs={mainTabs} activeTab={activeTab} onChange={setActiveTab} />
        </div>

        {isPlanTab ? (
          <>
            <FilterToolbar
              tabs={STATUS_TABS}
              activeTab={plansVm.activeTab}
              onTabChange={id => { plansVm.setActiveTab(id); plansVm.setPage(1); }}
              search={plansVm.search}
              onSearchChange={v => { plansVm.setSearch(v); plansVm.setPage(1); }}
              searchPlaceholder={`Tìm ${plansVm.codeLabel.toLowerCase()}, ghi chú…`}
              hasActiveFilters={plansVm.hasFilters}
              onReset={plansVm.resetFilters}
              filters={(
                <div className="hrm-list-toolbar__filter-row hrm-list-toolbar__filter-row--dates">
                  <VoucherDateFilter
                    from={plansVm.dateFrom}
                    to={plansVm.dateTo}
                    onFromChange={v => { plansVm.setDateFrom(v); plansVm.setPage(1); }}
                    onToChange={v => { plansVm.setDateTo(v); plansVm.setPage(1); }}
                    onReset={() => { plansVm.setDateFrom(''); plansVm.setDateTo(''); plansVm.setPage(1); }}
                  />
                  {plansVm.activeTab === 'all' ? (
                    <Button
                      type="button"
                      variant={plansVm.showAllRevisions ? 'tonal' : 'outlined'}
                      size="sm"
                      leftIcon={Layers}
                      className="whitespace-nowrap min-h-[36px]"
                      aria-pressed={plansVm.showAllRevisions}
                      onClick={() => { plansVm.setShowAllRevisions(v => !v); plansVm.setPage(1); }}
                    >
                      Hiện tất cả phiên bản
                    </Button>
                  ) : null}
                </div>
              )}
            />

            <PurchasePlansTable
              items={plansVm.items}
              isLoading={plansVm.isLoading}
              errorMessage={plansVm.errorMessage}
              emptyMessage={
                plansVm.hasFilters
                  ? `Không tìm thấy ${plansVm.title.toLowerCase()} khớp bộ lọc hiện tại.`
                  : (activeTab === 'adhoc'
                      ? 'Chưa có phiếu phát sinh Nhà máy.'
                      : 'Chưa có kế hoạch mua hàng Nhà máy.')
              }
              isAdhoc={plansVm.isAdhoc}
              codeLabel={plansVm.codeLabel}
              detailBase={plansVm.detailBase}
              canSubmit={plansVm.canSubmit}
              canApproveL1={plansVm.canApproveL1}
              canApproveL2={plansVm.canApproveL2}
              canReject={plansVm.canReject}
              canRemake={plansVm.canRemake}
              isAdmin={plansVm.isAdmin}
              onNavigateDetail={plansVm.navigateDetail}
              onOpenCreate={() => { plansVm.setEditCode(null); plansVm.setCreateOpen(true); }}
              onOpenEdit={code => { plansVm.setEditCode(code); plansVm.setCreateOpen(true); }}
              onRequestDelete={plansVm.setDeleteCode}
              onRequestClose={plansVm.setCloseCode}
              onRequestReject={code => { plansVm.setRejectCode(code); plansVm.setRejectReason(''); }}
              onRequestUnapprove={plansVm.setUnapproveCode}
              onReopen={code => { void plansVm.setPlanStatus(code, 'approved'); }}
              onSubmitPlan={code => {
                void plansVm.runAction(`Đã gửi duyệt ${code}.`, () => plansVm.submitMutation.mutateAsync(code));
              }}
              onApproveL1={code => {
                void plansVm.runAction(`Đã duyệt cấp 1 ${code}.`, () => plansVm.approveL1Mutation.mutateAsync(code));
              }}
              onApproveL2={code => {
                void plansVm.runAction(`Đã duyệt cấp 2 ${code}.`, () => plansVm.approveL2Mutation.mutateAsync(code));
              }}
              onRemakePlan={code => { void plansVm.handleRemake(code); }}
              pagination={plansVm.pagination}
            />
          </>
        ) : null}

        {activeTab === 'orders' ? (
          <>
            <PurchaseOrdersFilterBar
              supplierName={ordersVm.supplierName}
              onSupplierNameChange={ordersVm.setSupplierName}
              planCode={ordersVm.planCode}
              onPlanCodeChange={ordersVm.setPlanCode}
              projectCode={ordersVm.projectCode}
              onProjectCodeChange={ordersVm.setProjectCode}
              projects={ordersVm.projects}
              selectedProject={ordersVm.selectedProject}
              projectBudgetRemaining={ordersVm.projectBudgetRemaining}
              approvalStatus={ordersVm.approvalStatus}
              onApprovalStatusChange={ordersVm.setApprovalStatus}
              orderPlacementStatus={ordersVm.orderPlacementStatus}
              onOrderPlacementStatusChange={ordersVm.setOrderPlacementStatus}
              deliveryStatus={ordersVm.deliveryStatus}
              onDeliveryStatusChange={ordersVm.setDeliveryStatus}
              paymentStatus={ordersVm.paymentStatus}
              onPaymentStatusChange={ordersVm.setPaymentStatus}
              paymentWarning={ordersVm.paymentWarning}
              onPaymentWarningChange={ordersVm.setPaymentWarning}
              hasActiveFilters={ordersVm.hasActiveFilters}
              onReset={ordersVm.resetFilters}
              hideProjectFilter
            />

            <PurchaseOrdersTable
              items={ordersVm.items}
              isLoading={ordersVm.isLoading}
              errorMessage={ordersVm.errorMessage}
              canSubmit={ordersVm.canSubmit}
              canApproveL1={ordersVm.canApproveL1}
              canApproveL2={ordersVm.canApproveL2}
              actionBusy={ordersVm.actionBusy}
              showActionsCol={ordersVm.showActionsCol}
              onSubmit={code => { void ordersVm.handleSubmit(code); }}
              onApproveL1={code => { void ordersVm.handleApproveL1(code); }}
              onApproveL2={code => { void ordersVm.handleApproveL2(code); }}
              onOpenOrder={ordersVm.openOrder}
              rowActions={ordersVm.rowActions}
              pagination={ordersVm.pagination}
            />
          </>
        ) : null}

        {activeTab === 'stock' ? (
          <>
            <div className="p-4 border-b border-[var(--md-outline-variant)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="w-full sm:w-80">
                <SearchBar
                  value={stockSearch}
                  onChange={v => { setStockSearch(v); setStockPage(1); }}
                  placeholder="Tìm mã vật tư, tên vật tư..."
                  ariaLabel="Tìm kiếm tồn kho Nhà máy"
                />
              </div>
              {canViewPrices ? (
                <div className="text-sm text-[var(--md-on-surface-variant)] tabular-nums">
                  Tổng giá trị tồn:{' '}
                  <strong className="font-mono text-[var(--md-on-surface)]">
                    {formatCurrencyFull(stockTotalValue)}
                  </strong>
                </div>
              ) : null}
            </div>

            <TableShell
              stickyPageHeader
              flushTop
              colSpan={canViewPrices ? 7 : 5}
              loading={stockLoading}
              error={stockIsError ? getApiErrorMessage(stockError, 'Không tải được tồn kho Nhà máy.') : null}
              isEmpty={!stockLoading && !stockIsError && filteredStock.length === 0}
              emptyMessage={
                stockSearch.trim()
                  ? 'Không có vật tư nào tại Kho Nhà máy khớp từ khóa tìm kiếm.'
                  : 'Kho Nhà máy chưa có vật tư tồn.'
              }
              pagination={
                filteredStock.length > 0 && !stockLoading && !stockIsError
                  ? {
                      embedded: true,
                      itemLabel: 'vật tư',
                      currentPage: Math.min(stockPage, stockTotalPages),
                      totalPages: stockTotalPages,
                      onPageChange: setStockPage,
                      pageSize: stockPageSize,
                      onPageSizeChange: s => { setStockPageSize(s); setStockPage(1); },
                      totalItems: filteredStock.length,
                    }
                  : undefined
              }
              header={(
                <tr>
                  <th className="table-header-cell text-left">Mã vật tư</th>
                  <th className="table-header-cell text-left">Tên vật tư</th>
                  <th className="table-header-cell text-center">ĐVT</th>
                  <th className="table-header-cell text-right">Tồn thực tế</th>
                  <th className="table-header-cell text-right">Khả dụng</th>
                  {canViewPrices ? (
                    <>
                      <th className="table-header-cell text-right">Giá vốn nhà máy (WAC 3 lô)</th>
                      <th className="table-header-cell text-right">Thành tiền</th>
                    </>
                  ) : null}
                </tr>
              )}
            >
              {pagedStock.map(item => (
                <tr key={item.materialCode} className="table-row">
                  <td className="table-cell font-mono font-semibold text-[var(--md-primary)]">
                    {item.materialCode}
                  </td>
                  <td className="table-cell font-medium">{item.materialName}</td>
                  <td className="table-cell text-center">{item.unit || '—'}</td>
                  <td className="table-cell text-right font-bold tabular-nums">
                    {fmtStockQty(item.actualQty)}
                  </td>
                  <td className="table-cell text-right font-semibold tabular-nums text-[var(--md-success)]">
                    {fmtStockQty(item.availableQty)}
                  </td>
                  {canViewPrices ? (
                    <>
                      <td className="table-cell text-right tabular-nums">
                        {item.wac3Price > 0 ? formatCurrencyFull(item.wac3Price) : '—'}
                      </td>
                      <td className="table-cell text-right font-semibold tabular-nums">
                        {formatCurrencyFull(item.totalValue)}
                      </td>
                    </>
                  ) : null}
                </tr>
              ))}
            </TableShell>
          </>
        ) : null}
      </SectionCard>

      <CreatePurchasePlanModal
        open={plansVm.createOpen}
        kind={planKind}
        targetScope="factory"
        editCode={plansVm.editCode}
        onClose={() => { plansVm.setCreateOpen(false); plansVm.setEditCode(null); }}
        onCreated={plansVm.navigateDetail}
        onSaved={plansVm.navigateDetail}
      />

      <ConfirmDialog
        isOpen={Boolean(plansVm.deleteCode)}
        title="Xóa phiếu?"
        message={`Xóa ${plansVm.deleteCode}? Chỉ xóa được khi phiếu chưa sử dụng (chưa phát sinh đơn mua hàng, phiếu kho hay phiên bản kế thừa).`}
        confirmLabel="Xóa"
        variant="danger"
        isLoading={plansVm.deleteMutation.isPending}
        onConfirm={() => { void plansVm.confirmDelete(); }}
        onClose={() => plansVm.setDeleteCode(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(plansVm.closeCode)}
        title="Đóng phiếu?"
        message={`Đóng ${plansVm.closeCode}? Sau khi đóng sẽ không tạo thêm PO.`}
        confirmLabel="Đóng"
        variant="danger"
        isLoading={plansVm.updateMutation.isPending}
        onConfirm={() => { if (plansVm.closeCode) void plansVm.setPlanStatus(plansVm.closeCode, 'closed'); }}
        onClose={() => plansVm.setCloseCode(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(plansVm.unapproveCode)}
        title="Hủy duyệt kế hoạch mua hàng?"
        message={`Hủy duyệt ${plansVm.unapproveCode}? Phiếu sẽ quay về trạng thái Nháp (chỉ thực hiện được khi chưa tạo đơn mua hàng PO).`}
        confirmLabel="Xác nhận hủy duyệt"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={plansVm.unapproveMutation.isPending}
        onConfirm={() => { void plansVm.confirmUnapprove(); }}
        onClose={() => plansVm.setUnapproveCode(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(ordersVm.unapproveTarget)}
        title={`Hủy duyệt ${ordersVm.unapproveTarget?.code ?? ''}?`}
        message="Đơn hàng đã đặt — hủy duyệt sẽ đưa đơn về Nháp và bỏ trạng thái Đã đặt nếu chưa nhập kho/thanh toán"
        confirmLabel="Xác nhận hủy duyệt"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={ordersVm.unapproving}
        onConfirm={() => { void ordersVm.confirmUnapprove(); }}
        onClose={() => ordersVm.setUnapproveTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(ordersVm.rejectCode)}
        title="Từ chối duyệt đơn hàng?"
        message={(
          <div className="space-y-2">
            <p>Từ chối {ordersVm.rejectCode}? Cung ứng có thể chỉnh sửa và gửi duyệt lại.</p>
            <textarea
              className="form-input w-full text-sm"
              rows={3}
              placeholder="Lý do từ chối (tuỳ chọn)"
              value={ordersVm.rejectReason}
              onChange={e => ordersVm.setRejectReason(e.target.value)}
            />
          </div>
        )}
        confirmLabel="Từ chối"
        variant="danger"
        isLoading={ordersVm.rejecting}
        onConfirm={() => { void ordersVm.confirmReject(); }}
        onClose={() => { ordersVm.setRejectCode(null); ordersVm.setRejectReason(''); }}
      />

      <ConfirmDialog
        isOpen={Boolean(plansVm.rejectCode)}
        title="Từ chối duyệt?"
        message={(
          <div className="space-y-2">
            <p>Từ chối {plansVm.rejectCode}? Phiếu sẽ đánh dấu từ chối; cung ứng có thể Lập phiếu mới.</p>
            <textarea
              className="form-input w-full text-sm"
              rows={3}
              placeholder="Lý do từ chối (tuỳ chọn)"
              value={plansVm.rejectReason}
              onChange={e => plansVm.setRejectReason(e.target.value)}
            />
          </div>
        )}
        confirmLabel="Từ chối"
        variant="danger"
        isLoading={plansVm.rejectMutation.isPending}
        onConfirm={plansVm.confirmReject}
        onClose={() => { plansVm.setRejectCode(null); plansVm.setRejectReason(''); }}
      />
    </PageShell>
  );
}
