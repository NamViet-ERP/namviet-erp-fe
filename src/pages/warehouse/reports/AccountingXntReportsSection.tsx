import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import PermissionGate from '../../../components/auth/PermissionGate';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import Button from '../../../components/ui/Button';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import SearchBar from '../../../components/ui/SearchBar';
import SectionCard from '../../../components/ui/SectionCard';
import StatusBadge from '../../../components/ui/StatusBadge';
import TabFilter from '../../../components/ui/TabFilter';
import TableShell from '../../../components/ui/TableShell';
import { showToast } from '../../../components/ui/Toast';
import VoucherDateFilter from '../../../components/warehouse/VoucherDateFilter';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import { WMS_ERROR } from '../../../lib/wms/messages';
import { useCanViewWmsPrices } from '../../../lib/wms/priceVisibility';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import {
  COMPANY_TOTAL_WAREHOUSE_LABEL,
  FACTORY_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL,
  PROJECT_STOCK_LABEL,
} from '../../../lib/wms/stockTerminology';
import { queryKeys } from '../../../services/queryKeys';
import { reportsService } from '../../../services/reportsService';
import type { WarehouseProjectApiDto } from '../../../types/wms';
import { formatCurrencyFull } from '../../../utils/formatCurrency';

type AccountingTabId = 'summary' | 'projectSummary' | 'projectDetail' | 'companyTotal';

const SOURCE_TYPE_OPTIONS = [
  { value: '', label: 'Tất cả nguồn' },
  { value: 'warehouse', label: 'Qua kho' },
  { value: 'direct', label: 'Đưa thẳng công trình' },
] as const;

interface AccountingXntReportsSectionProps {
  projects: WarehouseProjectApiDto[];
}

function renderSourceBadge(sourceType: string) {
  const normalized = sourceType.trim().toLowerCase();
  if (normalized === 'direct' || normalized === 'đưa thẳng công trình') {
    return <StatusBadge tone="warning" label="Đưa thẳng công trình" />;
  }
  if (normalized === 'warehouse' || normalized === 'qua kho') {
    return <StatusBadge tone="info" label="Qua kho" />;
  }
  return <span>{sourceType || '—'}</span>;
}

export default function AccountingXntReportsSection({ projects }: AccountingXntReportsSectionProps) {
  const [activeTab, setActiveTab] = useState<AccountingTabId>('summary');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [projectCode, setProjectCode] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [exporting, setExporting] = useState(false);

  const canViewPrices = useCanViewWmsPrices();

  const summaryQuery = useQuery({
    queryKey: queryKeys.wmsReports.accountingSummary(dateFrom, dateTo),
    queryFn: () => reportsService.accountingSummary({ dateFrom, dateTo }),
    enabled: activeTab === 'summary',
    placeholderData: keepPreviousData,
  });

  const projectSummaryQuery = useQuery({
    queryKey: queryKeys.wmsReports.projectXntSummary(dateFrom, dateTo, projectCode, sourceType),
    queryFn: () =>
      reportsService.projectXntSummary({ dateFrom, dateTo, projectCode, sourceType }),
    enabled: activeTab === 'projectSummary',
    placeholderData: keepPreviousData,
  });

  const projectDetailQuery = useQuery({
    queryKey: queryKeys.wmsReports.projectXntDetail(dateFrom, dateTo, projectCode, sourceType),
    queryFn: () =>
      reportsService.projectXntDetail({ dateFrom, dateTo, projectCode, sourceType }),
    enabled: activeTab === 'projectDetail',
    placeholderData: keepPreviousData,
  });

  const companyTotalQuery = useQuery({
    queryKey: queryKeys.wmsReports.companyTotal(dateFrom, dateTo),
    queryFn: () => reportsService.companyTotal({ dateFrom, dateTo }),
    enabled: activeTab === 'companyTotal',
    placeholderData: keepPreviousData,
  });

  const handleExportWorkbook = async () => {
    setExporting(true);
    try {
      const ok = await reportsService.downloadAccountingWorkbook({
        dateFrom,
        dateTo,
        projectCode,
        sourceType,
      });
      if (ok !== false) {
        showToast('success', 'Đã tải báo cáo Xuất – Nhập – Tồn Kế toán (4 sheet)');
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xuất báo cáo Xuất – Nhập – Tồn kế toán'));
    } finally {
      setExporting(false);
    }
  };

  const summaryRows = summaryQuery.data?.rows ?? [];
  const projectSummaryRows = projectSummaryQuery.data ?? [];
  const projectDetailRows = projectDetailQuery.data ?? [];
  const companyTotalRows = companyTotalQuery.data ?? [];

  const filteredSummaryRows = summaryRows.filter(row =>
    matchesVietnameseSearch(search, row.materialCode, row.materialName, row.warehouseName),
  );
  const filteredProjectSummaryRows = projectSummaryRows.filter(row =>
    matchesVietnameseSearch(
      search,
      row.materialCode,
      row.materialName,
      row.projectCode,
      row.projectName,
      row.importWarehouseName,
      row.exportWarehouseName,
    ),
  );
  const filteredProjectDetailRows = projectDetailRows.filter(row =>
    matchesVietnameseSearch(
      search,
      row.materialCode,
      row.materialName,
      row.projectCode,
      row.projectName,
      row.warehouseName,
      row.ticketCode,
      row.supplierName,
      row.invoiceNumber,
      row.exportPurposeLabel,
    ),
  );
  const filteredCompanyTotalRows = companyTotalRows.filter(row =>
    matchesVietnameseSearch(search, row.materialCode, row.materialName, row.unit),
  );

  const summaryTotalPages = Math.max(1, Math.ceil(filteredSummaryRows.length / pageSize));
  const safeSummaryPage = Math.min(page, summaryTotalPages);
  const paginatedSummaryRows = filteredSummaryRows.slice(
    (safeSummaryPage - 1) * pageSize,
    safeSummaryPage * pageSize,
  );

  const projectSummaryTotalPages = Math.max(1, Math.ceil(filteredProjectSummaryRows.length / pageSize));
  const safeProjectSummaryPage = Math.min(page, projectSummaryTotalPages);
  const paginatedProjectSummaryRows = filteredProjectSummaryRows.slice(
    (safeProjectSummaryPage - 1) * pageSize,
    safeProjectSummaryPage * pageSize,
  );

  const projectDetailTotalPages = Math.max(1, Math.ceil(filteredProjectDetailRows.length / pageSize));
  const safeProjectDetailPage = Math.min(page, projectDetailTotalPages);
  const paginatedProjectDetailRows = filteredProjectDetailRows.slice(
    (safeProjectDetailPage - 1) * pageSize,
    safeProjectDetailPage * pageSize,
  );

  const companyTotalPages = Math.max(1, Math.ceil(filteredCompanyTotalRows.length / pageSize));
  const safeCompanyTotalPage = Math.min(page, companyTotalPages);
  const paginatedCompanyTotalRows = filteredCompanyTotalRows.slice(
    (safeCompanyTotalPage - 1) * pageSize,
    safeCompanyTotalPage * pageSize,
  );

  const tabs = [
    { id: 'summary', label: 'Tổng hợp tồn kho (Kho công ty)' },
    { id: 'projectSummary', label: 'Tổng Xuất – Nhập – Tồn dự án' },
    { id: 'projectDetail', label: 'Chi tiết Xuất – Nhập – Tồn dự án' },
    { id: 'companyTotal', label: `Tổng hợp ${COMPANY_TOTAL_WAREHOUSE_LABEL}` },
  ];

  const summaryColSpan = 4 + (canViewPrices ? 8 : 4);
  const projectSummaryColSpan = 7 + (canViewPrices ? 8 : 4);
  const projectDetailColSpan = 11 + (canViewPrices ? 6 : 2);
  const companyTotalColSpan = 3 + (canViewPrices ? 8 : 4);
  const showProjectFilters = activeTab === 'projectSummary' || activeTab === 'projectDetail';

  return (
    <SectionCard
      title="Báo cáo Xuất – Nhập – Tồn (Mẫu Kế toán)"
      subtitle={`Tổng hợp tồn kho công ty (${GENERAL_WAREHOUSE_LABEL}, ${FACTORY_WAREHOUSE_LABEL}, ${COMPANY_TOTAL_WAREHOUSE_LABEL}) và Xuất – Nhập – Tồn theo công trình`}
    >
      <div className="space-y-4">
        <TabFilter
          tabs={tabs}
          activeTab={activeTab}
          onChange={id => {
            setActiveTab(id as AccountingTabId);
            setPage(1);
          }}
        />

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <VoucherDateFilter
              from={dateFrom}
              to={dateTo}
              onFromChange={v => {
                setDateFrom(v);
                setPage(1);
              }}
              onToChange={v => {
                setDateTo(v);
                setPage(1);
              }}
              onReset={() => {
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
            />

            <div className="min-w-[220px] w-64">
              <SearchBar
                value={search}
                onChange={v => {
                  setSearch(v);
                  setPage(1);
                }}
                placeholder={
                  activeTab === 'projectDetail'
                    ? 'Tìm mã VT, công trình, chứng từ, NCC, hóa đơn...'
                    : activeTab === 'companyTotal'
                      ? 'Tìm mã hàng, tên hàng, ĐVT...'
                      : 'Tìm mã, tên vật tư, công trình, kho...'
                }
              />
            </div>

            {showProjectFilters ? (
              <>
                <div>
                  <label
                    htmlFor="accounting-project-filter"
                    className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1"
                  >
                    Công trình / Dự án
                  </label>
                  <select
                    id="accounting-project-filter"
                    aria-label="Công trình báo cáo Xuất – Nhập – Tồn kế toán"
                    className="form-select w-64"
                    value={projectCode}
                    onChange={e => {
                      setProjectCode(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả dự án</option>
                    {projects.map(p => (
                      <option key={p.projectCode} value={p.projectCode}>
                        {formatProjectNameWithCode(p.projectCode, p.projectName)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[var(--md-on-surface-variant)] mb-1">
                    Nguồn vật tư
                  </span>
                  <div
                    role="group"
                    aria-label="Lọc nguồn vật tư Xuất – Nhập – Tồn"
                    className="inline-flex flex-row items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-0.5 gap-1"
                  >
                    {SOURCE_TYPE_OPTIONS.map(opt => {
                      const active = sourceType === opt.value;
                      return (
                        <button
                          key={opt.value || 'all'}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSourceType(opt.value);
                            setPage(1);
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
              </>
            ) : null}
          </div>

          <PermissionGate permission="wms.reports.export">
            <Button
              type="button"
              variant="outlined"
              size="sm"
              leftIcon={Download}
              loading={exporting}
              className="whitespace-nowrap"
              onClick={() => void handleExportWorkbook()}
            >
              {exporting ? 'Đang xuất…' : 'Xuất Excel (4 sheet)'}
            </Button>
          </PermissionGate>
        </div>

        {activeTab === 'summary' ? (
          <TableShell
            colSpan={summaryColSpan}
            loading={summaryQuery.isLoading}
            error={summaryQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={filteredSummaryRows.length === 0}
            emptyMessage="Không có dữ liệu xuất nhập tồn kho công ty trong kỳ đã chọn."
            pagination={
              !summaryQuery.isLoading && filteredSummaryRows.length > 0
                ? {
                    embedded: true,
                    currentPage: safeSummaryPage,
                    totalPages: summaryTotalPages,
                    onPageChange: setPage,
                    pageSize,
                    onPageSizeChange: s => {
                      setPageSize(s);
                      setPage(1);
                    },
                    totalItems: filteredSummaryRows.length,
                  }
                : undefined
            }
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Kho</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell min-w-[14rem]">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell text-center whitespace-nowrap">Đơn vị tính</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Đầu kỳ</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Nhập</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Xuất</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Cuối kỳ</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                </tr>
              </>
            }
          >
            {paginatedSummaryRows.map(row => (
              <tr key={`${row.warehouseId}-${row.materialCode}`} className="table-row">
                <td className="table-cell font-medium whitespace-nowrap">{row.warehouseName}</td>
                <td className="table-cell whitespace-nowrap">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell min-w-[14rem]">{row.materialName}</td>
                <td className="table-cell text-center whitespace-nowrap">{row.unit}</td>
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.openingQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.openingValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.importQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.importValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.exportQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.exportValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">{row.closingQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">
                    {formatCurrencyFull(row.closingValue)}
                  </td>
                ) : null}
              </tr>
            ))}
          </TableShell>
        ) : null}

        {activeTab === 'projectSummary' ? (
          <TableShell
            colSpan={projectSummaryColSpan}
            loading={projectSummaryQuery.isLoading}
            error={projectSummaryQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={filteredProjectSummaryRows.length === 0}
            emptyMessage="Không có dữ liệu tổng hợp Xuất – Nhập – Tồn dự án theo bộ lọc hiện tại."
            pagination={
              !projectSummaryQuery.isLoading && filteredProjectSummaryRows.length > 0
                ? {
                    embedded: true,
                    currentPage: safeProjectSummaryPage,
                    totalPages: projectSummaryTotalPages,
                    onPageChange: setPage,
                    pageSize,
                    onPageSizeChange: s => {
                      setPageSize(s);
                      setPage(1);
                    },
                    totalItems: filteredProjectSummaryRows.length,
                  }
                : undefined
            }
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell min-w-[14rem]">Công trình</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell min-w-[14rem]">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Nguồn</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Kho nhập</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Kho xuất</th>
                  <th rowSpan={2} className="table-header-cell text-center whitespace-nowrap">Đơn vị tính</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Đầu kỳ</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Nhập</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Xuất</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">Cuối kỳ</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                </tr>
              </>
            }
          >
            {paginatedProjectSummaryRows.map((row, idx) => (
              <tr
                key={`${row.projectCode}-${row.materialCode}-${row.sourceType}-${idx}`}
                className="table-row"
              >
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
                <td className="table-cell whitespace-nowrap">{renderSourceBadge(row.sourceType)}</td>
                <td className="table-cell whitespace-nowrap">{row.importWarehouseName || '—'}</td>
                <td className="table-cell whitespace-nowrap">{row.exportWarehouseName || '—'}</td>
                <td className="table-cell text-center whitespace-nowrap">{row.unit}</td>
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.openingQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.openingValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.importQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.importValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.exportQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.exportValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">{row.closingQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">
                    {formatCurrencyFull(row.closingValue)}
                  </td>
                ) : null}
              </tr>
            ))}
          </TableShell>
        ) : null}

        {activeTab === 'projectDetail' ? (
          <TableShell
            colSpan={projectDetailColSpan}
            loading={projectDetailQuery.isLoading}
            error={projectDetailQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={filteredProjectDetailRows.length === 0}
            emptyMessage="Không có chứng từ chi tiết Xuất – Nhập – Tồn dự án theo bộ lọc hiện tại."
            pagination={
              !projectDetailQuery.isLoading && filteredProjectDetailRows.length > 0
                ? {
                    embedded: true,
                    currentPage: safeProjectDetailPage,
                    totalPages: projectDetailTotalPages,
                    onPageChange: setPage,
                    pageSize,
                    onPageSizeChange: s => {
                      setPageSize(s);
                      setPage(1);
                    },
                    totalItems: filteredProjectDetailRows.length,
                  }
                : undefined
            }
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell min-w-[14rem]">Công trình</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Ngày duyệt</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Số chứng từ</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell min-w-[14rem]">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Tên kho</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Nguồn</th>
                  <th rowSpan={2} className="table-header-cell min-w-[12rem]">NCC</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Số hóa đơn</th>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Mục đích xuất</th>
                  <th rowSpan={2} className="table-header-cell text-center whitespace-nowrap">Đơn vị tính</th>
                  <th colSpan={canViewPrices ? 3 : 1} className="table-header-cell text-center whitespace-nowrap">Nhập</th>
                  <th colSpan={canViewPrices ? 3 : 1} className="table-header-cell text-center whitespace-nowrap">Xuất</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Đơn giá</th> : null}
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Thành tiền</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Đơn giá</th> : null}
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Thành tiền</th> : null}
                </tr>
              </>
            }
          >
            {paginatedProjectDetailRows.map((row, idx) => (
              <tr
                key={`${row.projectCode}-${row.ticketCode}-${row.materialCode}-${idx}`}
                className="table-row"
              >
                <td className="table-cell min-w-[14rem]">
                  <span className="font-medium">{row.projectName}</span>
                  <div className="whitespace-nowrap">
                    <EntityCodeLink
                      code={row.projectCode}
                      to={`/warehouse/projects/${encodeURIComponent(row.projectCode)}`}
                    />
                  </div>
                </td>
                <td className="table-cell whitespace-nowrap">{row.approvedDate}</td>
                <td className="table-cell whitespace-nowrap">
                  <span className="entity-code whitespace-nowrap">{row.ticketCode}</span>
                </td>
                <td className="table-cell whitespace-nowrap">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell min-w-[14rem]">{row.materialName}</td>
                <td className="table-cell whitespace-nowrap">{row.warehouseName}</td>
                <td className="table-cell whitespace-nowrap">{renderSourceBadge(row.sourceType)}</td>
                <td className="table-cell min-w-[12rem]">{row.supplierName?.trim() || '—'}</td>
                <td className="table-cell whitespace-nowrap font-mono">
                  {row.invoiceNumber?.trim() || '—'}
                </td>
                <td className="table-cell whitespace-nowrap">
                  {row.exportPurposeLabel?.trim() ? (
                    <StatusBadge
                      tone={row.exportPurpose === 'lap_dat' ? 'warning' : 'info'}
                      label={row.exportPurposeLabel}
                    />
                  ) : (
                    '—'
                  )}
                </td>
                <td className="table-cell text-center whitespace-nowrap">{row.unit}</td>
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.importQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.importUnitPrice)}
                  </td>
                ) : null}
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.importAmount)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{row.exportQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.exportUnitPrice)}
                  </td>
                ) : null}
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.exportAmount)}
                  </td>
                ) : null}
              </tr>
            ))}
          </TableShell>
        ) : null}

        {activeTab === 'companyTotal' ? (
          <TableShell
            colSpan={companyTotalColSpan}
            loading={companyTotalQuery.isLoading}
            error={companyTotalQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={filteredCompanyTotalRows.length === 0}
            emptyMessage="Không có dữ liệu tổng hợp Kho tổng trong kỳ đã chọn."
            pagination={
              !companyTotalQuery.isLoading && filteredCompanyTotalRows.length > 0
                ? {
                    embedded: true,
                    currentPage: safeCompanyTotalPage,
                    totalPages: companyTotalPages,
                    onPageChange: setPage,
                    pageSize,
                    onPageSizeChange: s => {
                      setPageSize(s);
                      setPage(1);
                    },
                    totalItems: filteredCompanyTotalRows.length,
                  }
                : undefined
            }
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell whitespace-nowrap">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell min-w-[14rem]">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell text-center whitespace-nowrap">Đơn vị tính</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">{GENERAL_WAREHOUSE_LABEL}</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">{PROJECT_STOCK_LABEL}</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">{FACTORY_WAREHOUSE_LABEL}</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center whitespace-nowrap">{`Tổng tồn (${COMPANY_TOTAL_WAREHOUSE_LABEL})`}</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                  <th className="table-header-cell text-right whitespace-nowrap">Số lượng</th>
                  {canViewPrices ? <th className="table-header-cell text-right whitespace-nowrap">Giá trị</th> : null}
                </tr>
              </>
            }
          >
            {paginatedCompanyTotalRows.map(row => (
              <tr key={row.materialCode} className="table-row">
                <td className="table-cell whitespace-nowrap">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell min-w-[14rem]">{row.materialName}</td>
                <td className="table-cell text-center whitespace-nowrap">{row.unit}</td>
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{fmtStockQty(row.generalQty)}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.generalValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{fmtStockQty(row.projectQty)}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.projectValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums whitespace-nowrap">{fmtStockQty(row.factoryQty)}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.factoryValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">{fmtStockQty(row.totalQty)}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums font-semibold whitespace-nowrap">
                    {formatCurrencyFull(row.totalValue)}
                  </td>
                ) : null}
              </tr>
            ))}
          </TableShell>
        ) : null}
      </div>
    </SectionCard>
  );
}
