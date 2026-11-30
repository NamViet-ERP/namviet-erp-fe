import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Package, Warehouse } from 'lucide-react';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import TableShell from '../../../components/ui/TableShell';
import { useProjectInventory } from '../../../hooks/useProjects';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { fmtPlannedStock, fmtStockQty, fmtStockQtyOrDash } from '../../../lib/wms/stockQtyFormat';

interface OperationsProjectStockSummaryTabProps {
  projectCode: string;
}

export default function OperationsProjectStockSummaryTab({
  projectCode,
}: OperationsProjectStockSummaryTabProps) {
  const invQ = useProjectInventory(projectCode);
  const inventory = useMemo(() => invQ.data ?? [], [invQ.data]);

  const stockRows = useMemo(
    () =>
      inventory.filter(
        r =>
          r.actualInventoryQty !== 0
          || r.plannedImportQty !== 0
          || r.plannedExportQty !== 0
          || r.pendingDefectQty !== 0
          || r.minStockQty > 0
          || (r.issuedFromPoQty ?? 0) !== 0
          || (r.issuedFromGeneralQty ?? 0) !== 0,
      ),
    [inventory],
  );

  const totalActualQty = useMemo(
    () => stockRows.reduce((sum, r) => sum + r.actualInventoryQty, 0),
    [stockRows],
  );
  const belowMinCount = useMemo(
    () => stockRows.filter(r => r.minStockQty > 0 && r.actualInventoryQty < r.minStockQty).length,
    [stockRows],
  );

  const warehouseDetailPath = `/warehouse/projects/${encodeURIComponent(projectCode)}`;
  const errorMessage = invQ.isError
    ? getApiErrorMessage(invQ.error, 'Không tải được tóm tắt tồn kho công trình.')
    : null;

  return (
    <div className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-4">
        <div className="space-y-1 text-sm">
          <div className="font-semibold text-[var(--md-on-surface)]">
            Tóm tắt tồn kho tại công trình (Chỉ xem)
          </div>
          <p className="text-xs text-[var(--md-on-surface-variant)] m-0">
            Mọi thao tác nhập kho, xuất kho, hoàn trả, cập nhật tồn tối thiểu hoặc đóng kho được thực hiện tại phân hệ Kho dự án.
          </p>
          {!invQ.isLoading && !invQ.isError ? (
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--md-on-surface-variant)]">
              <span>
                Mặt hàng theo dõi: <strong className="text-[var(--md-on-surface)] tabular-nums">{stockRows.length}</strong>
              </span>
              <span>
                Tổng tồn thực tế: <strong className="text-[var(--md-on-surface)] tabular-nums">{fmtStockQty(totalActualQty)}</strong>
              </span>
              {belowMinCount > 0 ? (
                <span className="text-[var(--md-warning)] font-semibold">
                  Dưới ngưỡng tối thiểu: {belowMinCount} mặt hàng
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <Link
          to={warehouseDetailPath}
          className="btn btn-filled btn-sm inline-flex items-center gap-1.5 shrink-0"
        >
          <Warehouse size={14} aria-hidden />
          <span>Mở Kho dự án</span>
        </Link>
      </div>

      <TableShell
        tableClassName="wms-inventory-table project-warehouse-table"
        colSpan={9}
        loading={invQ.isLoading}
        skeletonRows={5}
        error={errorMessage}
        isEmpty={stockRows.length === 0}
        emptyIcon={Package}
        emptyMessage="Chưa có vật tư nào tại kho công trình này."
        emptyAction={(
          <Link to={warehouseDetailPath} className="btn btn-outlined btn-sm inline-flex items-center gap-1.5">
            <Warehouse size={14} aria-hidden />
            <span>Mở Kho dự án</span>
          </Link>
        )}
        header={(
          <tr>
            <th className="table-header-cell whitespace-nowrap">Mã VT</th>
            <th className="table-header-cell">Tên vật tư</th>
            <th className="table-header-cell text-center">ĐVT</th>
            <th className="table-header-cell text-right whitespace-nowrap">Tồn thực tế</th>
            <th className="table-header-cell text-right whitespace-nowrap">Tồn tối thiểu</th>
            <th className="table-header-cell text-right whitespace-nowrap">Nhập dự kiến</th>
            <th className="table-header-cell text-right whitespace-nowrap">Xuất dự kiến</th>
            <th className="table-header-cell text-right whitespace-nowrap">Tồn dự kiến</th>
            <th className="table-header-cell text-right whitespace-nowrap">Từ PO / Kho TT</th>
          </tr>
        )}
      >
        {stockRows.map(row => {
          const isBelowMin = row.minStockQty > 0 && row.actualInventoryQty < row.minStockQty;
          return (
            <tr
              key={row.materialCode}
              className={`table-row${isBelowMin ? ' bg-[color-mix(in_srgb,var(--md-warning)_8%,transparent)]' : ''}`}
            >
              <td className="table-cell whitespace-nowrap">
                <EntityCodeLink
                  code={row.materialCode}
                  to="/operations/materials"
                  state={{ highlightCode: row.materialCode }}
                />
              </td>
              <td className="table-cell">
                <span className="line-clamp-2" title={row.materialName}>{row.materialName}</span>
              </td>
              <td className="table-cell text-center">{row.unit}</td>
              <td className={`table-cell text-right font-semibold tabular-nums${isBelowMin ? ' text-[var(--md-warning)]' : ''}`}>
                {fmtStockQty(row.actualInventoryQty)}
              </td>
              <td className="table-cell text-right tabular-nums">
                {row.minStockQty > 0 ? fmtStockQty(row.minStockQty) : '—'}
              </td>
              <td className="table-cell text-right tabular-nums stock-qty--pending">
                {fmtStockQtyOrDash(row.plannedImportQty)}
              </td>
              <td className="table-cell text-right tabular-nums stock-qty--reserved">
                {fmtStockQtyOrDash(row.plannedExportQty)}
              </td>
              <td className="table-cell text-right font-semibold tabular-nums">
                {fmtPlannedStock(row.actualInventoryQty, row.plannedImportQty)}
              </td>
              <td className="table-cell text-right tabular-nums whitespace-nowrap">
                {fmtStockQtyOrDash(row.issuedFromPoQty ?? 0)} / {fmtStockQtyOrDash(row.issuedFromGeneralQty ?? 0)}
              </td>
            </tr>
          );
        })}
      </TableShell>
    </div>
  );
}
