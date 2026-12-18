import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Upload } from 'lucide-react';
import SearchBar from '../../components/ui/SearchBar';
import TableShell from '../../components/ui/TableShell';
import StockMaterialProjectModal from '../../components/warehouse/StockMaterialProjectModal';
import AdminOpeningStockModal from '../../components/warehouse/AdminOpeningStockModal';
import { useStockMatrix } from '../../hooks/useStockMatrix';
import { useSession } from '../../auth/AuthProvider';
import { isSessionAdmin } from '../../constants/systemUsers';
import { getInteractiveRowProps } from '../../lib/a11y/interactiveRow';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import { fmtPlannedStock, fmtStockQtyOrDash } from '../../lib/wms/stockQtyFormat';
import {
  countActiveProjects,
  sumProjectActual,
  sumProjectActualExport,
  sumProjectPlannedExport,
  sumProjectPlannedImport,
  totalUsableQty,
} from '../../lib/wms/stockMatrixUtils';
import {
  COMBINED_AVAILABLE_LABEL,
  FACTORY_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL_LOWER,
  PROJECT_STOCK_LABEL,
  STOCK_FORMULA_LEGEND,
} from '../../lib/wms/stockTerminology';
import { WMS_EMPTY, WMS_ERROR } from '../../lib/wms/messages';
import type { StockMatrixRowApiDto } from '../../types/wms';
import { formatCurrencyFull } from '../../utils/formatCurrency';

export default function ApiStockMatrixView() {
  const { data: rows = [], isLoading, isError, refetch } = useStockMatrix();
  const { user } = useSession();
  const isAdmin =
    isSessionAdmin(user) ||
    Boolean(user?.role && (user.role.toLowerCase().includes('giam_doc') || user.role.toLowerCase().includes('director')));
  /** Thủ kho không bao giờ thấy giá bình quân (BE PriceVisibility cũng mask). */
  const canViewPrices = useCanViewWmsPrices();
  const colSpan = canViewPrices ? 15 : 13;
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedMaterialCode = searchParams.get('material') || null;
  const selectedRow = useMemo(
    () => (selectedMaterialCode ? rows.find(r => r.materialCode === selectedMaterialCode) ?? null : null),
    [rows, selectedMaterialCode],
  );
  const setSelectedRow = (row: StockMatrixRowApiDto | null) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (row) next.set('material', row.materialCode);
      else next.delete('material');
      return next;
    });
  };
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isOpeningStockOpen, setIsOpeningStockOpen] = useState(false);

  const projects = useMemo(() => {
    const map = new Map<string, { projectCode: string; projectName: string }>();
    for (const row of rows) {
      for (const p of row.projects) {
        if (!map.has(p.projectCode)) {
          map.set(p.projectCode, { projectCode: p.projectCode, projectName: p.projectName });
        }
      }
    }
    return Array.from(map.values());
  }, [rows]);

  const filtered = rows.filter(row => {
    const matchesSearch = matchesVietnameseSearch(search, row.materialCode, row.materialName);
    if (!matchesSearch) return false;
    if (projectFilter === 'all') return true;
    if (projectFilter === 'general') return row.generalActualQty > 0 || row.generalReservedQty > 0;
    if (projectFilter === 'factory') return (row.factoryQty ?? 0) > 0;
    const col = row.projects.find(p => p.projectCode === projectFilter);
    return (
      (col?.actualQty ?? 0) !== 0 ||
      (col?.actualExportQty ?? 0) !== 0 ||
      (col?.plannedImportQty ?? 0) !== 0 ||
      (col?.plannedExportQty ?? 0) !== 0 ||
      (col?.pendingDefectQty ?? 0) !== 0
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <div className="surface-panel surface-panel--rounded-xl p-4 mb-4 shadow-card">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between page-filter-bar">
          <div className="flex flex-1 flex-col sm:flex-row gap-3 items-center w-full md:w-auto">
            <select
              className="form-select w-full sm:w-72 text-sm"
              value={projectFilter}
              aria-label="Lọc theo dự án hoặc kho"
              onChange={e => { setProjectFilter(e.target.value); setPage(1); }}
            >
              <option value="all">Tất cả vật tư</option>
              <option value="general">Chỉ còn tại {GENERAL_WAREHOUSE_LABEL_LOWER}</option>
              <option value="factory">Chỉ còn tại {FACTORY_WAREHOUSE_LABEL}</option>
              {projects.map(p => (
                <option key={p.projectCode} value={p.projectCode}>{p.projectName}</option>
              ))}
            </select>
            <div className="flex-1 w-full sm:w-auto">
              <SearchBar
                value={search}
                onChange={v => { setSearch(v); setPage(1); }}
                placeholder="Tìm mã vật tư, tên vật tư..."
              />
            </div>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsOpeningStockOpen(true)}
              className="btn btn-primary inline-flex items-center gap-1.5 whitespace-nowrap"
              title="Nhập số dư tồn kho đầu kỳ từ file Excel (Quyền Quản trị viên / Ban Giám đốc)"
            >
              <Upload size={16} aria-hidden />
              Upload Tồn Kho Đầu Kỳ
            </button>
          )}
        </div>
        <p className="text-[11px] text-[var(--md-on-surface-variant)] mt-3 text-pretty">
          Nhấn dòng vật tư để mở chi tiết phân bổ theo dự án. {STOCK_FORMULA_LEGEND}
        </p>
      </div>

      <TableShell
        className="surface-panel surface-panel--rounded-xl surface-panel--table shadow-card stock-matrix-panel"
        flushTop
        stickyPageHeader
        tableClassName="wms-inventory-table stock-matrix-table"
        colSpan={colSpan}
        loading={isLoading}
        error={isError ? WMS_ERROR.loadStock : null}
        isEmpty={!isLoading && !isError && filtered.length === 0}
        emptyMessage={WMS_EMPTY.noStock}
        pagination={
          !isLoading && filtered.length > 0
            ? {
                embedded: true,
                currentPage: page,
                totalPages,
                onPageChange: setPage,
                pageSize,
                onPageSizeChange: s => { setPageSize(s); setPage(1); },
                totalItems: filtered.length,
              }
            : undefined
        }
        header={
          <tr>
            <th className="table-header-cell text-left stock-col-code">Mã vật tư</th>
            <th className="table-header-cell text-left stock-col-name">Tên vật tư</th>
            <th className="table-header-cell text-center stock-col-unit">Đơn vị</th>
            <th
              className="table-header-cell text-right stock-col-qty"
              title="Sổ kho công ty / kho tổng. Không tăng khi nhập mua vào dự án. Trừ khi xuất thẳng lấy từ kho này và đã xác nhận thực tế."
            >
              {GENERAL_WAREHOUSE_LABEL}
            </th>
            <th
              className="table-header-cell text-right stock-col-qty"
              title="Tồn thực tế tại Kho Nhà máy (Vật tư phụ)"
            >
              {FACTORY_WAREHOUSE_LABEL}
            </th>
            <th
              className="table-header-cell text-right stock-col-qty whitespace-nowrap"
              title="Tổng tồn các kho dự án. Cộng khi xác nhận nhập thực tế vào dự án. Không gồm kho trung tâm."
            >
              {PROJECT_STOCK_LABEL}
            </th>
            <th
              className="table-header-cell text-right stock-col-qty whitespace-nowrap"
              title="Tổng số lượng đã xuất thực tế khỏi các kho dự án"
            >
              Đã xuất (dự án)
            </th>
            <th
              className="table-header-cell text-right stock-col-qty"
              title="(Kho trung tâm − giữ) + Σ(tồn dự án − xuất/chuyển dự kiến − HL chờ duyệt)"
            >
              {COMBINED_AVAILABLE_LABEL}
            </th>
            <th className="table-header-cell text-right stock-col-qty" title="Chỉ kho dự án">Nhập dự kiến</th>
            <th className="table-header-cell text-right stock-col-qty" title="Chỉ kho dự án">Xuất dự kiến</th>
            <th
              className="table-header-cell text-right stock-col-qty"
              title="Tổng SL phiếu hàng lỗi (HL) chưa từ chối theo mã vật tư"
            >
              Hàng lỗi
            </th>
            <th className="table-header-cell text-right stock-col-qty whitespace-nowrap" title="Tồn kho dự án + nhập/hoàn trả/chuyển kho dự kiến">Tồn dự kiến dự án</th>
            {canViewPrices ? (
              <>
                <th className="table-header-cell text-right stock-col-price whitespace-nowrap" title="WAC từ phiếu nhập đã duyệt trong 12 tháng (ngày duyệt)">Giá bình quân</th>
                <th className="table-header-cell text-right stock-col-price whitespace-nowrap" title="Giá vốn bình quân gia quyền 3 lô nhập gần nhất tại Kho Nhà máy">Giá vốn Nhà máy (WAC 3 lô)</th>
              </>
            ) : null}
            <th className="table-header-cell text-center stock-col-projects">Dự án</th>
          </tr>
        }
      >
        {paginated.map((row: StockMatrixRowApiDto) => {
          const projectActual = sumProjectActual(row);
          const actualExport = sumProjectActualExport(row);
          const plannedImport = sumProjectPlannedImport(row);
          const plannedExport = sumProjectPlannedExport(row);
          const activeCount = countActiveProjects(row);
          const usableQty = totalUsableQty(row);

          return (
            <tr
              key={row.materialCode}
              onClick={() => setSelectedRow(row)}
              {...getInteractiveRowProps(() => setSelectedRow(row), `Xem phân bổ tồn kho ${row.materialCode}`)}
              className="wms-inventory-row--interactive table-row"
            >
              <td className="table-cell stock-col-code">
                <span className="entity-code stock-cell-truncate block" title={row.materialCode}>
                  {row.materialCode}
                </span>
              </td>
              <td className="table-cell stock-col-name">
                <span className="font-semibold stock-cell-truncate block" title={row.materialName}>
                  {row.materialName}
                </span>
                {row.isActive === false && (
                  <span className="wms-badge-inactive">Ngừng SD</span>
                )}
              </td>
              <td className="table-cell text-center stock-col-unit">{row.unit}</td>
              <td className="table-cell text-right font-bold tabular-nums stock-col-qty stock-cell-general">
                {row.generalActualQty}
              </td>
              <td className="table-cell text-right font-bold tabular-nums stock-col-qty">
                {row.factoryQty ?? 0}
              </td>
              <td className="table-cell text-right font-bold tabular-nums stock-col-qty whitespace-nowrap">
                {projectActual}
              </td>
              <td className="table-cell text-right tabular-nums stock-col-qty whitespace-nowrap">
                {fmtStockQtyOrDash(actualExport)}
              </td>
              <td className="table-cell text-right font-bold tabular-nums stock-col-qty text-[var(--md-success)]">
                {usableQty}
              </td>
              <td className="table-cell text-right tabular-nums stock-col-qty stock-qty--pending">
                {fmtStockQtyOrDash(plannedImport)}
              </td>
              <td className="table-cell text-right tabular-nums stock-col-qty stock-qty--reserved">
                {fmtStockQtyOrDash(plannedExport)}
              </td>
              <td className="table-cell text-right tabular-nums stock-col-qty stock-qty--reserved">
                {fmtStockQtyOrDash(Number(row.defectedQty) || 0)}
              </td>
              <td className="table-cell text-right font-semibold tabular-nums stock-col-qty">
                {fmtPlannedStock(projectActual, plannedImport)}
              </td>
              {canViewPrices ? (
                <>
                  <td className="table-cell text-right tabular-nums stock-col-price text-[var(--md-on-surface)]">
                    {row.weightedAverageUnitCost > 0
                      ? formatCurrencyFull(row.weightedAverageUnitCost)
                      : '—'}
                  </td>
                  <td className="table-cell text-right tabular-nums stock-col-price text-[var(--md-on-surface)]">
                    {(row.factoryWac3Price ?? 0) > 0
                      ? formatCurrencyFull(row.factoryWac3Price!)
                      : '—'}
                  </td>
                </>
              ) : null}
              <td className="table-cell text-center stock-col-projects">
                {activeCount > 0 ? (
                  <span className="stock-project-badge tabular-nums">{activeCount}</span>
                ) : (
                  <span className="text-[var(--md-on-surface-variant)]">—</span>
                )}
              </td>
            </tr>
          );
        })}
      </TableShell>

      <StockMaterialProjectModal row={selectedRow} onClose={() => setSelectedRow(null)} />

      {isAdmin && (
        <AdminOpeningStockModal
          isOpen={isOpeningStockOpen}
          onClose={() => setIsOpeningStockOpen(false)}
          onSuccess={() => void refetch()}
        />
      )}
    </>
  );
}
