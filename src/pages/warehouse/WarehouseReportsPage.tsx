import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import SectionCard from '../../components/ui/SectionCard';
import MetricsStrip from '../../components/ui/MetricsStrip';
import KpiCard, { type KpiCardTone } from '../../components/ui/KpiCard';
import SearchBar from '../../components/ui/SearchBar';
import TableShell from '../../components/ui/TableShell';
import StatusBadge, { type StatusTone } from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import VoucherDateFilter from '../../components/warehouse/VoucherDateFilter';
import { formatProjectNameWithCode } from '../../components/purchasing/ProjectAutocomplete';
import PermissionGate from '../../components/auth/PermissionGate';
import EntityCodeLink from '../../components/ui/EntityCodeLink';
import { showToast } from '../../components/ui/Toast';
import { getApiErrorMessage } from '../../lib/apiClient';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { WMS_ERROR } from '../../lib/wms/messages';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import { reportsService } from '../../services/reportsService';
import { queryKeys } from '../../services/queryKeys';
import { useProjects } from '../../hooks/useProjects';
import AccountingXntReportsSection from './reports/AccountingXntReportsSection';

const KIND_LABELS: Record<string, string> = {
  import: 'Nhập kho',
  export: 'Xuất kho',
  transfer: 'Chuyển kho',
  stocktake: 'Kiểm kê',
};

const KIND_LIST_PATH: Record<string, string> = {
  import: '/warehouse/import',
  export: '/warehouse/export',
  transfer: '/warehouse/transfer',
  stocktake: '/stocktake/list',
};

export default function WarehouseReportsPage() {
  const [searchParams] = useSearchParams();
  const focusPending = searchParams.get('section') === 'pending';
  const pendingSectionRef = useRef<HTMLDivElement>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [projectCode, setProjectCode] = useState('');
  const [stockSearch, setStockSearch] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState(15);
  const [pendingPage, setPendingPage] = useState(1);
  const [pendingPageSize, setPendingPageSize] = useState(15);
  const [exporting, setExporting] = useState<string | null>(null);

  const canViewPrices = useCanViewWmsPrices();

  const { data: projectsPage } = useProjects({ pageSize: 100, status: 'Active' });
  const projects = projectsPage?.items ?? [];

  const movementQuery = useQuery({
    queryKey: queryKeys.wmsReports.movement(dateFrom, dateTo),
    queryFn: () => reportsService.movementSummary({ dateFrom, dateTo }),
    placeholderData: keepPreviousData,
  });

  const stockQuery = useQuery({
    queryKey: queryKeys.wmsReports.stock(projectCode),
    queryFn: () => reportsService.stock(projectCode || undefined),
    placeholderData: keepPreviousData,
  });

  const pendingQuery = useQuery({
    queryKey: queryKeys.wmsReports.pending,
    queryFn: () => reportsService.pending(),
    placeholderData: keepPreviousData,
  });

  const handleExport = async (kind: 'movement' | 'stock' | 'pending') => {
    setExporting(kind);
    try {
      const ok =
        kind === 'movement'
          ? await reportsService.downloadMovementSummary({ dateFrom, dateTo })
          : kind === 'stock'
            ? await reportsService.downloadStock(projectCode || undefined)
            : await reportsService.downloadPending();
      if (ok !== false) {
        showToast('success', 'Đã tải báo cáo Excel');
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xuất báo cáo'));
    } finally {
      setExporting(null);
    }
  };

  const movement = movementQuery.data;
  const stockRows = stockQuery.data ?? [];
  const filteredStockRows = stockRows.filter(row =>
    matchesVietnameseSearch(stockSearch, row.projectCode, row.projectName, row.materialCode, row.materialName),
  );
  const stockTotalPages = Math.max(1, Math.ceil(filteredStockRows.length / stockPageSize));
  const safeStockPage = Math.min(stockPage, stockTotalPages);
  const paginatedStockRows = filteredStockRows.slice(
    (safeStockPage - 1) * stockPageSize,
    safeStockPage * stockPageSize,
  );

  const pending = pendingQuery.data;
  const pendingItems = pending?.items ?? [];
  const pendingTotalPages = Math.max(1, Math.ceil(pendingItems.length / pendingPageSize));
  const safePendingPage = Math.min(pendingPage, pendingTotalPages);
  const paginatedPendingItems = pendingItems.slice(
    (safePendingPage - 1) * pendingPageSize,
    safePendingPage * pendingPageSize,
  );

  const movementCards: Array<{
    label: string;
    value?: string | number;
    tone: KpiCardTone;
  }> = [
    { label: 'Phiếu nhập', value: movement?.importCount, tone: 'primary' },
    ...(canViewPrices
      ? [{
          label: 'Giá trị nhập',
          value: movement ? formatCurrencyFull(movement.importValue) : undefined,
          tone: 'success' as const,
        }]
      : []),
    { label: 'Phiếu xuất', value: movement?.exportCount, tone: 'warning' },
    ...(canViewPrices
      ? [{
          label: 'Giá trị xuất',
          value: movement ? formatCurrencyFull(movement.exportValue) : undefined,
          tone: 'info' as const,
        }]
      : []),
    { label: 'Phiếu chuyển', value: movement?.transferCount, tone: 'neutral' },
  ];

  const pendingCountBadges: Array<{
    key: string;
    label: string;
    tone: StatusTone;
  }> = pending
    ? [
        {
          key: 'import',
          label: `Nhập: ${pending.importCount}`,
          tone: pending.importCount > 0 ? 'info' : 'neutral',
        },
        {
          key: 'export',
          label: `Xuất: ${pending.exportCount}`,
          tone: pending.exportCount > 0 ? 'warning' : 'neutral',
        },
        {
          key: 'transfer',
          label: `Chuyển: ${pending.transferCount}`,
          tone: pending.transferCount > 0 ? 'primary' : 'neutral',
        },
        {
          key: 'stocktake',
          label: `Kiểm kê: ${pending.stocktakeCount}`,
          tone: pending.stocktakeCount > 0 ? 'warning' : 'neutral',
        },
      ]
    : [];

  const renderExportButton = (kind: 'movement' | 'stock' | 'pending') => (
    <PermissionGate permission="wms.reports.export">
      <Button
        type="button"
        variant="outlined"
        size="sm"
        leftIcon={Download}
        loading={exporting === kind}
        onClick={() => handleExport(kind)}
      >
        {exporting === kind ? 'Đang xuất…' : 'Xuất Excel'}
      </Button>
    </PermissionGate>
  );

  useEffect(() => {
    if (!focusPending || pendingQuery.isLoading) return;
    pendingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focusPending, pendingQuery.isLoading]);

  return (
    <PageShell variant="dashboard">
      <PageHeader
        eyebrow="Kho hàng"
        title={focusPending ? 'Phiếu chờ duyệt' : 'Báo cáo kho'}
        subtitle={
          focusPending
            ? 'Danh sách phiếu nhập, xuất, chuyển và kiểm kê đang chờ duyệt.'
            : 'Tổng hợp nhập–xuất, tồn kho theo dự án và phiếu chờ duyệt.'
        }
      />

      <SectionCard title="Nhập – xuất theo kỳ" subtitle="Lọc theo ngày chứng từ">
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <VoucherDateFilter
              from={dateFrom}
              to={dateTo}
              onFromChange={setDateFrom}
              onToChange={setDateTo}
              onReset={() => {
                setDateFrom('');
                setDateTo('');
              }}
            />
            {renderExportButton('movement')}
          </div>

          {movementQuery.isError ? (
            <p role="alert" className="text-sm text-[var(--md-error)]">{WMS_ERROR.loadDefault}</p>
          ) : movementQuery.isLoading || movement ? (
            <MetricsStrip
              columns={canViewPrices ? 5 : 3}
              className={canViewPrices ? 'warehouse-movement-strip' : undefined}
              ariaLabel="Tổng hợp nhập xuất theo kỳ"
            >
              {movementCards.map(tile => (
                <KpiCard
                  key={tile.label}
                  label={tile.label}
                  value={tile.value}
                  tone={tile.tone}
                  loading={movementQuery.isLoading}
                />
              ))}
            </MetricsStrip>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="Tồn kho theo dự án" subtitle="Chỉ hiển thị vật tư còn tồn">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-3 min-w-0">
              <select
                aria-label="Dự án báo cáo tồn kho"
                className="form-select w-64"
                value={projectCode}
                onChange={e => {
                  setProjectCode(e.target.value);
                  setStockPage(1);
                }}
              >
                <option value="">Tất cả dự án</option>
                {projects.map(p => (
                  <option key={p.projectCode} value={p.projectCode}>
                    {formatProjectNameWithCode(p.projectCode, p.projectName)}
                  </option>
                ))}
              </select>
              <div className="flex-1 min-w-[220px] max-w-md">
                <SearchBar
                  value={stockSearch}
                  onChange={v => {
                    setStockSearch(v);
                    setStockPage(1);
                  }}
                  placeholder="Tìm dự án, mã vật tư, tên vật tư..."
                />
              </div>
            </div>
            {renderExportButton('stock')}
          </div>

          <TableShell
            header={
              <tr>
                <th className="table-header-cell min-w-[14rem]">Dự án</th>
                <th className="table-header-cell whitespace-nowrap">Mã vật tư</th>
                <th className="table-header-cell min-w-[14rem]">Tên vật tư</th>
                <th className="table-header-cell text-center whitespace-nowrap">Đơn vị tính</th>
                <th className="table-header-cell text-right whitespace-nowrap">Số lượng tồn</th>
              </tr>
            }
            colSpan={5}
            loading={stockQuery.isLoading}
            error={stockQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={filteredStockRows.length === 0}
            emptyMessage="Không có vật tư nào còn tồn theo bộ lọc hiện tại."
            pagination={
              !stockQuery.isLoading && filteredStockRows.length > 0
                ? {
                    embedded: true,
                    currentPage: safeStockPage,
                    totalPages: stockTotalPages,
                    onPageChange: setStockPage,
                    pageSize: stockPageSize,
                    onPageSizeChange: s => {
                      setStockPageSize(s);
                      setStockPage(1);
                    },
                    totalItems: filteredStockRows.length,
                  }
                : undefined
            }
          >
            {paginatedStockRows.map(row => (
              <tr key={`${row.projectCode}-${row.materialCode}`} className="table-row">
                <td className="table-cell min-w-[14rem]">
                  <span className="font-medium">{row.projectName}</span>
                  <div className="whitespace-nowrap">
                    <EntityCodeLink
                      code={row.projectCode}
                      to={`/warehouse/projects/${encodeURIComponent(row.projectCode)}`}
                    />
                  </div>
                </td>
                <td className="table-cell whitespace-nowrap">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell min-w-[14rem]">{row.materialName}</td>
                <td className="table-cell text-center whitespace-nowrap">{row.unit}</td>
                <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">{row.qty}</td>
              </tr>
            ))}
          </TableShell>
        </div>
      </SectionCard>

      <AccountingXntReportsSection projects={projects} />

      <SectionCard
        ref={pendingSectionRef}
        id="reports-pending"
        highlighted={focusPending}
        title="Phiếu chờ duyệt"
        subtitle="Tổng hợp theo loại chứng từ"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {pending ? (
              <div className="flex flex-wrap gap-2">
                {pendingCountBadges.map(badge => (
                  <StatusBadge
                    key={badge.key}
                    tone={badge.tone}
                    label={badge.label}
                  />
                ))}
              </div>
            ) : (
              <span />
            )}
            {renderExportButton('pending')}
          </div>

          <TableShell
            header={
              <tr>
                <th className="table-header-cell whitespace-nowrap">Loại</th>
                <th className="table-header-cell whitespace-nowrap">Mã phiếu</th>
                <th className="table-header-cell whitespace-nowrap">Ngày tạo</th>
                <th className="table-header-cell whitespace-nowrap">Người tạo</th>
                <th className="table-header-cell min-w-[14rem]">Dự án / Kho</th>
              </tr>
            }
            colSpan={5}
            loading={pendingQuery.isLoading}
            error={pendingQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={!pendingItems.length}
            emptyMessage="Không có phiếu chờ duyệt. Tất cả phiếu đã được xử lý."
            pagination={
              !pendingQuery.isLoading && pendingItems.length > 0
                ? {
                    embedded: true,
                    currentPage: safePendingPage,
                    totalPages: pendingTotalPages,
                    onPageChange: setPendingPage,
                    pageSize: pendingPageSize,
                    onPageSizeChange: s => {
                      setPendingPageSize(s);
                      setPendingPage(1);
                    },
                    totalItems: pendingItems.length,
                  }
                : undefined
            }
          >
            {paginatedPendingItems.map(item => (
              <tr key={`${item.kind}-${item.voucherCode}`} className="table-row">
                <td className="table-cell whitespace-nowrap">{KIND_LABELS[item.kind] ?? item.kind}</td>
                <td className="table-cell whitespace-nowrap">
                  {KIND_LIST_PATH[item.kind] ? (
                    <EntityCodeLink
                      code={item.voucherCode}
                      to={KIND_LIST_PATH[item.kind]}
                      state={{ openVoucherCode: item.voucherCode }}
                    />
                  ) : (
                    <span className="entity-code whitespace-nowrap">{item.voucherCode}</span>
                  )}
                </td>
                <td className="table-cell whitespace-nowrap">{item.date}</td>
                <td className="table-cell whitespace-nowrap">{item.createdBy}</td>
                <td className="table-cell min-w-[14rem]">{item.project || '—'}</td>
              </tr>
            ))}
          </TableShell>
        </div>
      </SectionCard>
    </PageShell>
  );
}
