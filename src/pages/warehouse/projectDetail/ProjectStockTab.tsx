import { useState } from 'react';
import { Package } from 'lucide-react';
import EmptyState from '../../../components/ui/EmptyState';
import EntityCodeLink from '../../../components/ui/EntityCodeLink';
import Pagination from '../../../components/ui/Pagination';
import { DEFAULT_LIST_PAGE_SIZE } from '../../../constants/pagination';
import {
  fmtPlannedStock,
  fmtStockQty,
  fmtStockQtyOrDash,
  resolveRemainingToImport,
} from '../../../lib/wms/stockQtyFormat';
import type { WarehouseProjectInventoryApiDto } from '../../../types/wms';

interface ProjectStockTabProps {
  stockWithQty: WarehouseProjectInventoryApiDto[];
  isLoading: boolean;
}

export default function ProjectStockTab({
  stockWithQty,
  isLoading,
}: ProjectStockTabProps) {
  const [stockPageRaw, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState(DEFAULT_LIST_PAGE_SIZE);

  const stockTotalPages = Math.max(1, Math.ceil(stockWithQty.length / stockPageSize));
  const stockPage = Math.min(stockPageRaw, stockTotalPages);
  const paginatedStock = stockWithQty.slice(
    (stockPage - 1) * stockPageSize,
    stockPage * stockPageSize,
  );

  if (isLoading) {
    return (
      <div className="overflow-x-auto table-scroll wms-inventory-table-wrap">
        <table className="wms-inventory-table project-warehouse-table">
          <tbody>
            {Array.from({ length: 4 }).map((_, i) => (
              <tr key={i} className="hrm-table-skeleton-row" aria-hidden>
                <td colSpan={15}><div className="hrm-table-skeleton" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (stockWithQty.length === 0) {
    return (
      <EmptyState message="Chưa có vật tư tại kho dự án. Tạo phiếu nhập kho để cấp vật tư." icon={Package} />
    );
  }

  return (
    <>
      <div className="overflow-x-auto table-scroll wms-inventory-table-wrap">
        <table className="wms-inventory-table project-warehouse-table project-detail-stock-table">
          <thead>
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
              <th className="table-header-cell text-right whitespace-nowrap" title="Tồn thực tế + nhập/hoàn trả/chuyển kho dự kiến">Tồn dự kiến</th>
              <th className="table-header-cell text-right whitespace-nowrap" title="Đã cấp công trường qua phiếu gắn PO">Cấp thẳng từ PO</th>
              <th className="table-header-cell text-right whitespace-nowrap" title="Đã cấp công trường từ Kho tồn">Cấp thẳng từ Kho tồn</th>
              <th className="table-header-cell text-right whitespace-nowrap">Tổng cấp thẳng</th>
            </tr>
          </thead>
          <tbody>
            {paginatedStock.map(row => {
              const remainingInfo = resolveRemainingToImport(row);
              return (
                <tr key={row.materialCode} className="table-row wms-inventory-row--interactive">
                  <td className="table-cell whitespace-nowrap">
                    <EntityCodeLink
                      code={row.materialCode}
                      to="/warehouse/materials"
                      state={{ highlightCode: row.materialCode }}
                    />
                  </td>
                  <td className="table-cell max-w-[280px]">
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
                    {fmtStockQtyOrDash(row.issuedFromPoQty ?? 0)}
                  </td>
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {fmtStockQtyOrDash(row.issuedFromGeneralQty ?? 0)}
                  </td>
                  <td className="table-cell text-right font-semibold tabular-nums whitespace-nowrap">
                    {fmtStockQtyOrDash((row.issuedFromPoQty ?? 0) + (row.issuedFromGeneralQty ?? 0))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination
        embedded
        itemLabel="mặt hàng"
        currentPage={stockPage}
        totalPages={stockTotalPages}
        onPageChange={setStockPage}
        pageSize={stockPageSize}
        onPageSizeChange={size => { setStockPageSize(size); setStockPage(1); }}
        totalItems={stockWithQty.length}
      />
    </>
  );
}
