import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRightLeft,
  Download,
  Layers,
  PackagePlus,
  Plus,
  ShoppingCart,
  Wallet,
  Warehouse,
} from 'lucide-react';
import CreatePurchasePlanModal from '../../components/purchasing/CreatePurchasePlanModal';
import { formatProjectNameWithCode } from '../../components/purchasing/ProjectAutocomplete';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EntityCodeLink from '../../components/ui/EntityCodeLink';
import FilterToolbar from '../../components/ui/FilterToolbar';
import KpiCard from '../../components/ui/KpiCard';
import MetricsStrip from '../../components/ui/MetricsStrip';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SearchBar from '../../components/ui/SearchBar';
import SectionCard from '../../components/ui/SectionCard';
import StatusBadge from '../../components/ui/StatusBadge';
import TabFilter from '../../components/ui/TabFilter';
import TableShell from '../../components/ui/TableShell';
import { showToast } from '../../components/ui/Toast';
import VoucherDateFilter from '../../components/warehouse/VoucherDateFilter';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../constants/pagination';
import {
  useFactoryProjectExports,
  useFactoryStock,
  useFactorySummary,
} from '../../hooks/useFactoryPurchasing';
import { getApiErrorMessage } from '../../lib/apiClient';
import { showApiErrorToast } from '../../lib/apiErrorToast';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import { fmtStockQty } from '../../lib/wms/stockQtyFormat';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../lib/wms/stockTerminology';
import { factoryPurchasingService } from '../../services/factoryPurchasingService';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import PurchaseOrdersFilterBar from './orders/PurchaseOrdersFilterBar';
import PurchaseOrdersTable from './orders/PurchaseOrdersTable';
import { usePurchaseOrdersController } from './orders/usePurchaseOrdersController';
import { STATUS_TABS } from './plans/planStatusHelpers';
import PurchasePlansTable from './plans/PurchasePlansTable';
import { usePurchasePlansController } from './plans/usePurchasePlansController';

type FactoryTab = 'plans' | 'adhoc' | 'orders' | 'stock' | 'project-exports';

const EXPORT_PURPOSE_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'che_tao', label: 'CHẾ TẠO' },
  { value: 'lap_dat', label: 'LẮP ĐẶT' },
] as const;

function parseFactoryTab(raw: string | null): FactoryTab {
  if (
    raw === 'adhoc'
    || raw === 'orders'
    || raw === 'stock'
    || raw === 'project-exports'
    || raw === 'plans'
  ) {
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

  // Project export tracking filters (Kho vật tư phụ → Kho dự án)
  const [exportProjectCode, setExportProjectCode] = useState('');
  const [exportPurpose, setExportPurpose] = useState('');
  const [exportDateFrom, setExportDateFrom] = useState('');
  const [exportDateTo, setExportDateTo] = useState('');
  const [exportSearch, setExportSearch] = useState('');
  const [exportPage, setExportPage] = useState(1);
  const [exportPageSize, setExportPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const projectExportsQuery = useFactoryProjectExports(
    {
      projectCode: exportProjectCode || undefined,
      exportPurpose: exportPurpose || undefined,
      dateFrom: exportDateFrom || undefined,
      dateTo: exportDateTo || undefined,
      search: exportSearch.trim() || undefined,
    },
    activeTab === 'project-exports',
  );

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

  const exportsReport = projectExportsQuery.data;
  const exportRows = useMemo(() => exportsReport?.rows ?? [], [exportsReport?.rows]);
  const exportProjects = useMemo(() => exportsReport?.projects ?? [], [exportsReport?.projects]);
  const exportTotalPages = Math.max(1, Math.ceil(exportRows.length / exportPageSize));
  const safeExportPage = Math.min(exportPage, exportTotalPages);
  const pagedExportRows = useMemo(
    () => exportRows.slice((safeExportPage - 1) * exportPageSize, safeExportPage * exportPageSize),
    [exportRows, safeExportPage, exportPageSize],
  );

  const handleDownloadProjectExportsExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      const ok = await factoryPurchasingService.downloadProjectExportsExcel({
        projectCode: exportProjectCode || undefined,
        exportPurpose: exportPurpose || undefined,
        dateFrom: exportDateFrom || undefined,
        dateTo: exportDateTo || undefined,
        search: exportSearch.trim() || undefined,
      });
      if (ok) showToast('success', 'Đã xuất báo cáo vật tư xuất Kho dự án.');
    } catch (err) {
      showApiErrorToast(err, 'Không thể xuất Excel vật tư xuất Kho dự án');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const mainTabs = [
    { id: 'plans', label: 'KHMH Kho vật tư phụ' },
    { id: 'adhoc', label: 'Phát sinh Kho vật tư phụ' },
    { id: 'orders', label: 'Đơn hàng (PO) Kho vật tư phụ' },
    { id: 'stock', label: 'Tồn kho Kho vật tư phụ', count: factoryStock.length },
    { id: 'project-exports', label: 'Đã xuất Kho dự án' },
  ];

  const isPlanTab = activeTab === 'plans' || activeTab === 'adhoc';

  return (
    <PageShell className="pur-erp pur-erp--plan">
      <PageHeader
        eyebrow="Mua hàng"
        title="Mua hàng Kho vật tư phụ"
        subtitle={`Mua sắm tập trung vào ${FACTORY_WAREHOUSE_FULL_LABEL} — tách biệt ngân sách dự án cho đến khi chuyển vào Kho dự án`}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'stock' || activeTab === 'project-exports' ? (
              <Button
                type="button"
                variant="outlined"
                size="sm"
                leftIcon={ArrowRightLeft}
                className="whitespace-nowrap"
                onClick={() => navigate('/warehouse/transfer')}
              >
                Chuyển vào Kho dự án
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
                {activeTab === 'adhoc' ? 'Tạo phát sinh Kho vật tư phụ' : 'Tạo KHMH Kho vật tư phụ'}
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
                Tạo KHMH Kho vật tư phụ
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
          label="Đã nhập Kho vật tư phụ"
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
          label="Giá trị tồn Kho vật tư phụ"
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
                      ? 'Chưa có phiếu phát sinh Kho vật tư phụ.'
                      : 'Chưa có kế hoạch mua hàng Kho vật tư phụ.')
              }
              isAdhoc={plansVm.isAdhoc}
              codeLabel={plansVm.codeLabel}
              detailBase={plansVm.detailBase}
              canUpdate={plansVm.canUpdate}
              canSubmit={plansVm.canSubmit}
              canApproveL1={plansVm.canApproveL1}
              canApproveL2={plansVm.canApproveL2}
              canReject={plansVm.canReject}
              canRemake={plansVm.canRemake}
              isAdmin={plansVm.isAdmin}
              onNavigateDetail={plansVm.navigateDetail}
              onOpenPendingRevision={plansVm.navigatePendingRevision}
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
                  ariaLabel="Tìm kiếm tồn kho Kho vật tư phụ"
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
              error={stockIsError ? getApiErrorMessage(stockError, 'Không tải được tồn kho Kho vật tư phụ.') : null}
              isEmpty={!stockLoading && !stockIsError && filteredStock.length === 0}
              emptyMessage={
                stockSearch.trim()
                  ? 'Không có vật tư nào tại Kho vật tư phụ khớp từ khóa tìm kiếm.'
                  : 'Kho vật tư phụ chưa có vật tư tồn.'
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
                      <th className="table-header-cell text-right whitespace-nowrap">Giá nhập gần nhất</th>
                      <th className="table-header-cell text-right whitespace-nowrap">Thành tiền</th>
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
                        {item.latestPrice > 0 ? formatCurrencyFull(item.latestPrice) : '—'}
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

        {activeTab === 'project-exports' ? (
          <>
            <div className="p-4 border-b border-[var(--md-outline-variant)] space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label
                      htmlFor="factory-exports-project-filter"
                      className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
                    >
                      Kho dự án
                    </label>
                    <select
                      id="factory-exports-project-filter"
                      aria-label="Lọc theo dự án đã xuất"
                      className="form-select w-64"
                      value={exportProjectCode}
                      onChange={e => {
                        setExportProjectCode(e.target.value);
                        setExportPage(1);
                      }}
                    >
                      <option value="">Tất cả dự án</option>
                      {ordersVm.projects.map(p => (
                        <option key={p.projectCode} value={p.projectCode}>
                          {formatProjectNameWithCode(p.projectCode, p.projectName)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
                      Mục đích xuất
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Lọc mục đích xuất Kho vật tư phụ"
                      className="inline-flex flex-row items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-0.5 gap-1"
                    >
                      {EXPORT_PURPOSE_FILTERS.map(opt => {
                        const active = exportPurpose === opt.value;
                        return (
                          <button
                            key={opt.value || 'all'}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              setExportPurpose(opt.value);
                              setExportPage(1);
                            }}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                                : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <VoucherDateFilter
                    from={exportDateFrom}
                    to={exportDateTo}
                    onFromChange={v => { setExportDateFrom(v); setExportPage(1); }}
                    onToChange={v => { setExportDateTo(v); setExportPage(1); }}
                    onReset={() => {
                      setExportDateFrom('');
                      setExportDateTo('');
                      setExportPage(1);
                    }}
                  />

                  <div className="min-w-[220px] w-64">
                    <SearchBar
                      value={exportSearch}
                      onChange={v => { setExportSearch(v); setExportPage(1); }}
                      placeholder="Tìm mã VT, tên vật tư, dự án..."
                      ariaLabel="Tìm kiếm vật tư đã xuất Kho dự án"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  leftIcon={Download}
                  className="whitespace-nowrap"
                  disabled={isExportingExcel}
                  onClick={() => { void handleDownloadProjectExportsExcel(); }}
                >
                  {isExportingExcel ? 'Đang xuất…' : 'Xuất Excel'}
                </Button>
              </div>

              {exportsReport ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span>
                      Tổng SL đã xuất:{' '}
                      <strong className="font-mono text-[var(--md-on-surface)]">
                        {fmtStockQty(exportsReport.grandTotalQty)}
                      </strong>
                    </span>
                    <span>
                      Số dự án:{' '}
                      <strong className="font-mono text-[var(--md-on-surface)]">
                        {exportProjects.length}
                      </strong>
                    </span>
                    {canViewPrices ? (
                      <span>
                        Tổng giá trị xuất:{' '}
                        <strong className="font-mono text-[var(--md-primary)]">
                          {formatCurrencyFull(exportsReport.grandTotalValue)}
                        </strong>
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {exportProjects.length > 0 ? (
                <div className="overflow-x-auto table-scroll rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                  <table className="form-table text-xs w-full">
                    <thead>
                      <tr>
                        <th className="table-header-cell text-left">Dự án</th>
                        <th className="table-header-cell text-right whitespace-nowrap">Tổng SL xuất</th>
                        <th className="table-header-cell text-right whitespace-nowrap">CHẾ TẠO</th>
                        <th className="table-header-cell text-right whitespace-nowrap">LẮP ĐẶT</th>
                        <th className="table-header-cell text-right whitespace-nowrap">Số phiếu</th>
                        {canViewPrices ? (
                          <th className="table-header-cell text-right whitespace-nowrap">Tổng giá trị</th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody>
                      {exportProjects.map(proj => (
                        <tr key={proj.projectCode} className="table-row">
                          <td className="table-cell">
                            <span className="font-medium text-[var(--md-on-surface)]">{proj.projectName}</span>
                            <span className="ml-2">
                              <EntityCodeLink
                                code={proj.projectCode}
                                to={`/warehouse/projects/${encodeURIComponent(proj.projectCode)}`}
                              />
                            </span>
                          </td>
                          <td className="table-cell text-right font-semibold tabular-nums">
                            {fmtStockQty(proj.totalQty)}
                          </td>
                          <td className="table-cell text-right tabular-nums">
                            {fmtStockQty(proj.manufactureQty)}
                          </td>
                          <td className="table-cell text-right tabular-nums">
                            {fmtStockQty(proj.installationQty)}
                          </td>
                          <td className="table-cell text-right tabular-nums">{proj.voucherCount}</td>
                          {canViewPrices ? (
                            <td className="table-cell text-right font-semibold tabular-nums">
                              {formatCurrencyFull(proj.totalValue)}
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>

            <TableShell
              stickyPageHeader
              flushTop
              colSpan={canViewPrices ? 9 : 7}
              loading={projectExportsQuery.isLoading}
              error={
                projectExportsQuery.isError
                  ? getApiErrorMessage(projectExportsQuery.error, 'Không tải được dữ liệu vật tư đã xuất Kho dự án.')
                  : null
              }
              isEmpty={!projectExportsQuery.isLoading && !projectExportsQuery.isError && exportRows.length === 0}
              emptyMessage={
                exportProjectCode || exportPurpose || exportDateFrom || exportDateTo || exportSearch.trim()
                  ? 'Không có vật tư nào đã xuất từ Kho vật tư phụ khớp bộ lọc hiện tại.'
                  : 'Chưa có vật tư nào được chuyển từ Kho vật tư phụ vào Kho dự án.'
              }
              pagination={
                exportRows.length > 0 && !projectExportsQuery.isLoading && !projectExportsQuery.isError
                  ? {
                      embedded: true,
                      itemLabel: 'dòng vật tư',
                      currentPage: safeExportPage,
                      totalPages: exportTotalPages,
                      onPageChange: setExportPage,
                      pageSize: exportPageSize,
                      onPageSizeChange: s => { setExportPageSize(s); setExportPage(1); },
                      totalItems: exportRows.length,
                    }
                  : undefined
              }
              header={(
                <tr>
                  <th className="table-header-cell text-left">Kho dự án</th>
                  <th className="table-header-cell text-left whitespace-nowrap">Mã VT</th>
                  <th className="table-header-cell text-left">Tên vật tư</th>
                  <th className="table-header-cell text-center whitespace-nowrap">ĐVT</th>
                  <th className="table-header-cell text-center whitespace-nowrap">Mục đích xuất</th>
                  <th className="table-header-cell text-right whitespace-nowrap">Tổng SL xuất</th>
                  <th className="table-header-cell text-right whitespace-nowrap">Số phiếu</th>
                  {canViewPrices ? (
                    <>
                      <th className="table-header-cell text-right whitespace-nowrap">Đơn giá</th>
                      <th className="table-header-cell text-right whitespace-nowrap">Thành tiền</th>
                    </>
                  ) : null}
                </tr>
              )}
            >
              {pagedExportRows.map((row, idx) => (
                <tr
                  key={`${row.projectCode}-${row.materialCode}-${row.exportPurpose ?? 'none'}-${idx}`}
                  className="table-row"
                >
                  <td className="table-cell min-w-[12rem]">
                    <div className="font-medium text-[var(--md-on-surface)]">{row.projectName}</div>
                    <EntityCodeLink
                      code={row.projectCode}
                      to={`/warehouse/projects/${encodeURIComponent(row.projectCode)}`}
                    />
                  </td>
                  <td className="table-cell font-mono font-semibold text-[var(--md-primary)] whitespace-nowrap">
                    {row.materialCode}
                  </td>
                  <td className="table-cell font-medium">{row.materialName}</td>
                  <td className="table-cell text-center">{row.unit || '—'}</td>
                  <td className="table-cell text-center whitespace-nowrap">
                    {row.exportPurposeLabel?.trim() ? (
                      <StatusBadge
                        tone={row.exportPurpose === 'lap_dat' ? 'warning' : 'info'}
                        label={row.exportPurposeLabel}
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="table-cell text-right font-bold tabular-nums">
                    {fmtStockQty(row.totalQty)}
                  </td>
                  <td className="table-cell text-right tabular-nums">{row.voucherCount}</td>
                  {canViewPrices ? (
                    <>
                      <td className="table-cell text-right tabular-nums whitespace-nowrap">
                        {row.unitPrice > 0 ? formatCurrencyFull(row.unitPrice) : '—'}
                      </td>
                      <td className="table-cell text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrencyFull(row.totalValue)}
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
