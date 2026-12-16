import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import PermissionGate from '../../../components/auth/PermissionGate';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import Button from '../../../components/ui/Button';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import SectionCard from '../../../components/ui/SectionCard';
import StatusBadge from '../../../components/ui/StatusBadge';
import TabFilter from '../../../components/ui/TabFilter';
import TableShell from '../../../components/ui/TableShell';
import { showToast } from '../../../components/ui/Toast';
import VoucherDateFilter from '../../../components/warehouse/VoucherDateFilter';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { WMS_ERROR } from '../../../lib/wms/messages';
import { useCanViewWmsPrices } from '../../../lib/wms/priceVisibility';
import { queryKeys } from '../../../services/queryKeys';
import { reportsService } from '../../../services/reportsService';
import type { WarehouseProjectApiDto } from '../../../types/wms';
import { formatCurrencyFull } from '../../../utils/formatCurrency';

type AccountingTabId = 'summary' | 'projectSummary' | 'projectDetail';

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
  const [exporting, setExporting] = useState(false);

  const canViewPrices = useCanViewWmsPrices();

  const summaryQuery = useQuery({
    queryKey: queryKeys.wmsReports.accountingSummary(dateFrom, dateTo),
    queryFn: () => reportsService.accountingSummary({ dateFrom, dateTo }),
    enabled: activeTab === 'summary',
  });

  const projectSummaryQuery = useQuery({
    queryKey: queryKeys.wmsReports.projectXntSummary(dateFrom, dateTo, projectCode, sourceType),
    queryFn: () =>
      reportsService.projectXntSummary({ dateFrom, dateTo, projectCode, sourceType }),
    enabled: activeTab === 'projectSummary',
  });

  const projectDetailQuery = useQuery({
    queryKey: queryKeys.wmsReports.projectXntDetail(dateFrom, dateTo, projectCode, sourceType),
    queryFn: () =>
      reportsService.projectXntDetail({ dateFrom, dateTo, projectCode, sourceType }),
    enabled: activeTab === 'projectDetail',
  });

  const handleExportWorkbook = async () => {
    setExporting(true);
    try {
      await reportsService.downloadAccountingWorkbook({
        dateFrom,
        dateTo,
        projectCode,
        sourceType,
      });
      showToast('success', 'Đã tải báo cáo Xuất – Nhập – Tồn Kế toán (3 sheet)');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xuất báo cáo XNT kế toán'));
    } finally {
      setExporting(false);
    }
  };

  const summaryRows = summaryQuery.data?.rows ?? [];
  const projectSummaryRows = projectSummaryQuery.data ?? [];
  const projectDetailRows = projectDetailQuery.data ?? [];

  const tabs = [
    { id: 'summary', label: 'Tổng hợp tồn kho (Kho công ty)' },
    { id: 'projectSummary', label: 'Tổng XNT dự án' },
    { id: 'projectDetail', label: 'Chi tiết XNT dự án' },
  ];

  const summaryColSpan = 4 + (canViewPrices ? 8 : 4);
  const projectSummaryColSpan = 7 + (canViewPrices ? 8 : 4);
  const projectDetailColSpan = 8 + (canViewPrices ? 6 : 2);

  return (
    <SectionCard
      title="Báo cáo Xuất – Nhập – Tồn (Mẫu Kế toán)"
      subtitle="Tổng hợp tồn kho công ty (Vật tư chính & Kho vật tư phụ) và XNT theo công trình"
    >
      <div className="space-y-4">
        <TabFilter
          tabs={tabs}
          activeTab={activeTab}
          onChange={id => setActiveTab(id as AccountingTabId)}
        />

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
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

            {activeTab !== 'summary' ? (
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
                    aria-label="Công trình báo cáo XNT kế toán"
                    className="form-select w-64"
                    value={projectCode}
                    onChange={e => setProjectCode(e.target.value)}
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
                    aria-label="Lọc nguồn vật tư XNT"
                    className="inline-flex flex-row items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-0.5 gap-1"
                  >
                    {SOURCE_TYPE_OPTIONS.map(opt => {
                      const active = sourceType === opt.value;
                      return (
                        <button
                          key={opt.value || 'all'}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSourceType(opt.value)}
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
              onClick={() => void handleExportWorkbook()}
            >
              {exporting ? 'Đang xuất…' : 'Xuất Excel (3 sheet)'}
            </Button>
          </PermissionGate>
        </div>

        {activeTab === 'summary' ? (
          <TableShell
            colSpan={summaryColSpan}
            loading={summaryQuery.isLoading}
            error={summaryQuery.isError ? WMS_ERROR.loadDefault : null}
            isEmpty={summaryRows.length === 0}
            emptyMessage="Không có dữ liệu xuất nhập tồn kho công ty trong kỳ đã chọn."
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell">Kho</th>
                  <th rowSpan={2} className="table-header-cell">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell text-center">ĐVT</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Đầu kỳ</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Nhập</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Xuất</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Cuối kỳ</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                </tr>
              </>
            }
          >
            {summaryRows.map(row => (
              <tr key={`${row.warehouseId}-${row.materialCode}`} className="table-row">
                <td className="table-cell font-medium whitespace-nowrap">{row.warehouseName}</td>
                <td className="table-cell">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell">{row.materialName}</td>
                <td className="table-cell text-center">{row.unit}</td>
                <td className="table-cell text-right tabular-nums">{row.openingQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.openingValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums">{row.importQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.importValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums">{row.exportQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.exportValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums font-semibold">{row.closingQty}</td>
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
            isEmpty={projectSummaryRows.length === 0}
            emptyMessage="Không có dữ liệu tổng hợp XNT dự án theo bộ lọc hiện tại."
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell">Công trình</th>
                  <th rowSpan={2} className="table-header-cell">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell">Nguồn</th>
                  <th rowSpan={2} className="table-header-cell">Kho nhập</th>
                  <th rowSpan={2} className="table-header-cell">Kho xuất</th>
                  <th rowSpan={2} className="table-header-cell text-center">ĐVT</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Đầu kỳ</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Nhập</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Xuất</th>
                  <th colSpan={canViewPrices ? 2 : 1} className="table-header-cell text-center">Cuối kỳ</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Giá trị</th> : null}
                </tr>
              </>
            }
          >
            {projectSummaryRows.map((row, idx) => (
              <tr
                key={`${row.projectCode}-${row.materialCode}-${row.sourceType}-${idx}`}
                className="table-row"
              >
                <td className="table-cell">
                  <span className="font-medium">{row.projectName}</span>
                  <div>
                    <EntityCodeLink
                      code={row.projectCode}
                      to={`/warehouse/projects/${encodeURIComponent(row.projectCode)}`}
                    />
                  </div>
                </td>
                <td className="table-cell">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell">{row.materialName}</td>
                <td className="table-cell whitespace-nowrap">{renderSourceBadge(row.sourceType)}</td>
                <td className="table-cell">{row.importWarehouseName || '—'}</td>
                <td className="table-cell">{row.exportWarehouseName || '—'}</td>
                <td className="table-cell text-center">{row.unit}</td>
                <td className="table-cell text-right tabular-nums">{row.openingQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.openingValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums">{row.importQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.importValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums">{row.exportQty}</td>
                {canViewPrices ? (
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {formatCurrencyFull(row.exportValue)}
                  </td>
                ) : null}
                <td className="table-cell text-right tabular-nums font-semibold">{row.closingQty}</td>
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
            isEmpty={projectDetailRows.length === 0}
            emptyMessage="Không có chứng từ chi tiết XNT dự án theo bộ lọc hiện tại."
            header={
              <>
                <tr>
                  <th rowSpan={2} className="table-header-cell">Công trình</th>
                  <th rowSpan={2} className="table-header-cell">Ngày duyệt</th>
                  <th rowSpan={2} className="table-header-cell">Số chứng từ</th>
                  <th rowSpan={2} className="table-header-cell">Mã hàng</th>
                  <th rowSpan={2} className="table-header-cell">Tên hàng</th>
                  <th rowSpan={2} className="table-header-cell">Tên kho</th>
                  <th rowSpan={2} className="table-header-cell">Nguồn</th>
                  <th rowSpan={2} className="table-header-cell text-center">ĐVT</th>
                  <th colSpan={canViewPrices ? 3 : 1} className="table-header-cell text-center">Nhập</th>
                  <th colSpan={canViewPrices ? 3 : 1} className="table-header-cell text-center">Xuất</th>
                </tr>
                <tr>
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Đơn giá</th> : null}
                  {canViewPrices ? <th className="table-header-cell text-right">Thành tiền</th> : null}
                  <th className="table-header-cell text-right">SL</th>
                  {canViewPrices ? <th className="table-header-cell text-right">Đơn giá</th> : null}
                  {canViewPrices ? <th className="table-header-cell text-right">Thành tiền</th> : null}
                </tr>
              </>
            }
          >
            {projectDetailRows.map((row, idx) => (
              <tr
                key={`${row.projectCode}-${row.ticketCode}-${row.materialCode}-${idx}`}
                className="table-row"
              >
                <td className="table-cell">
                  <span className="font-medium">{row.projectName}</span>
                  <div>
                    <EntityCodeLink
                      code={row.projectCode}
                      to={`/warehouse/projects/${encodeURIComponent(row.projectCode)}`}
                    />
                  </div>
                </td>
                <td className="table-cell whitespace-nowrap">{row.approvedDate}</td>
                <td className="table-cell">
                  <span className="entity-code">{row.ticketCode}</span>
                </td>
                <td className="table-cell">
                  <EntityCodeLink
                    code={row.materialCode}
                    to="/operations/materials"
                    state={{ highlightCode: row.materialCode }}
                  />
                </td>
                <td className="table-cell">{row.materialName}</td>
                <td className="table-cell">{row.warehouseName}</td>
                <td className="table-cell whitespace-nowrap">{renderSourceBadge(row.sourceType)}</td>
                <td className="table-cell text-center">{row.unit}</td>
                <td className="table-cell text-right tabular-nums">{row.importQty}</td>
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
                <td className="table-cell text-right tabular-nums">{row.exportQty}</td>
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
      </div>
    </SectionCard>
  );
}
