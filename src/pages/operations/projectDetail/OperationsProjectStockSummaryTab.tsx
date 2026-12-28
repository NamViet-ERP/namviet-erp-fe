import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Package, Warehouse } from 'lucide-react';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import TableShell from '../../../components/ui/TableShell';
import { useProjectInventory } from '../../../hooks/useProjects';
import { getApiErrorMessage } from '../../../lib/apiClient';
import {
  fmtPlannedStock,
  fmtStockQty,
  fmtStockQtyOrDash,
  hasProjectInventoryActivity,
  resolveRemainingToImport,
} from '../../../lib/wms/stockQtyFormat';

interface OperationsProjectStockSummaryTabProps {
  projectCode: string;
}

export default function OperationsProjectStockSummaryTab({
  projectCode,
}: OperationsProjectStockSummaryTabProps) {
  const invQ = useProjectInventory(projectCode);
  const inventory = useMemo(() => invQ.data ?? [], [invQ.data]);

  const stockRows = useMemo(
    () => inventory.filter(hasProjectInventoryActivity),
    [inventory],
  );

  const totalActualQty = useMemo(
    () => stockRows.reduce((sum, r) => sum + r.actualInventoryQty, 0),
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
            Mọi thao tác nhập kho, xuất kho, hoàn trả hoặc đóng kho được thực hiện tại phân hệ Kho dự án.
          </p>
          {!invQ.isLoading && !invQ.isError ? (
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--md-on-surface-variant)]">
              <span>
                Mặt hàng theo dõi: <strong className="text-[var(--md-on-surface)] tabular-nums">{stockRows.length}</strong>
              </span>
              <span>
                Tổng tồn thực tế: <strong className="text-[var(--md-on-surface)] tabular-nums">{fmtStockQty(totalActualQty)}</strong>
              </span>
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
        colSpan={13}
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
            <th className="table-header-cell whitespace-nowrap">Mã vật tư</th>
            <th className="table-header-cell whitespace-nowrap">Tên vật tư</th>
            <th className="table-header-cell text-center whitespace-nowrap">Đơn vị tính</th>
            <th className="table-header-cell text-right whitespace-nowrap" title="Số lượng theo dự toán đã duyệt">SL dự toán</th>
            <th className="table-header-cell text-right whitespace-nowrap" title="Số lượng theo KHMH / MHPS đã duyệt">SL KHMH</th>
            <th className="table-header-cell text-right whitespace-nowrap" title="Tổng số lượng đã nhập thực tế vào kho dự án">Nhập thực tế</th>
            <th className="table-header-cell text-right whitespace-nowrap" title="SL chưa nhập = SL dự toán - Nhập thực tế">SL chưa nhập</th>
            <th className="table-header-cell text-right whitespace-nowrap" title="Tổng số lượng đã xuất thực tế khỏi kho dự án">Xuất thực tế</th>
            <th className="table-header-cell text-right whitespace-nowrap">Tồn thực tế</th>
            <th className="table-header-cell text-right whitespace-nowrap">Nhập dự kiến</th>
            <th className="table-header-cell text-right whitespace-nowrap">Xuất dự kiến</th>
            <th className="table-header-cell text-right whitespace-nowrap">Tồn dự kiến</th>
            <th className="table-header-cell text-right whitespace-nowrap">Từ PO / Kho TT</th>
          </tr>
        )}
      >
        {stockRows.map(row => {
          const remainingInfo = resolveRemainingToImport(row);
          return (
            <tr key={row.materialCode} className="table-row">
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
              <td className="table-cell text-center whitespace-nowrap">{row.unit}</td>
              <td
                className="table-cell text-right tabular-nums whitespace-nowrap"
                title="Số lượng theo dự toán đã duyệt"
              >
                {fmtStockQtyOrDash(row.estimatedQty ?? 0)}
              </td>
              <td
                className="table-cell text-right tabular-nums whitespace-nowrap"
                title="Số lượng theo KHMH / MHPS đã duyệt"
              >
                {fmtStockQtyOrDash(row.plannedPurchaseQty ?? 0)}
              </td>
              <td
                className="table-cell text-right tabular-nums whitespace-nowrap"
                title="Tổng số lượng đã nhập thực tế vào kho dự án"
              >
                {fmtStockQtyOrDash(row.actualImportQty ?? 0)}
              </td>
              <td
                className="table-cell text-right tabular-nums whitespace-nowrap"
                title="SL chưa nhập = SL dự toán - Nhập thực tế"
              >
                {!remainingInfo.hasEstimate ? (
                  '—'
                ) : (
                  <span className="inline-flex flex-col items-end gap-0.5">
                    <span className={remainingInfo.remaining > 0 ? 'font-medium text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'}>
                      {fmtStockQty(remainingInfo.remaining)}
                    </span>
                    {remainingInfo.overImported > 0 ? (
                      <span className="text-xs font-medium text-[var(--md-warning)]">
                        +{fmtStockQty(remainingInfo.overImported)} vượt DT
                      </span>
                    ) : null}
                  </span>
                )}
              </td>
              <td
                className="table-cell text-right tabular-nums whitespace-nowrap"
                title="Tổng số lượng đã xuất thực tế khỏi kho dự án"
              >
                {fmtStockQtyOrDash(row.actualExportQty ?? 0)}
              </td>
              <td className="table-cell text-right font-semibold tabular-nums whitespace-nowrap">
                {fmtStockQty(row.actualInventoryQty)}
              </td>
              <td className="table-cell text-right tabular-nums whitespace-nowrap stock-qty--pending">
                {fmtStockQtyOrDash(row.plannedImportQty)}
              </td>
              <td className="table-cell text-right tabular-nums whitespace-nowrap stock-qty--reserved">
                {fmtStockQtyOrDash(row.plannedExportQty)}
              </td>
              <td className="table-cell text-right font-semibold tabular-nums whitespace-nowrap">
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
