import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import Modal from '../ui/Modal';
import type { StockMatrixRowApiDto } from '../../types/wms';
import { fmtPlannedStock, fmtStockQtyOrDash } from '../../lib/wms/stockQtyFormat';
import {
  COMBINED_AVAILABLE_LABEL,
  GENERAL_WAREHOUSE_LABEL,
  PROJECT_STOCK_LABEL,
  STOCK_FORMULA_LEGEND_SHORT,
} from '../../lib/wms/stockTerminology';
import { totalUsableQty } from '../../lib/wms/stockMatrixUtils';
import { matchesVietnameseSearch } from '../../lib/vietnamese';

interface Props {
  row: StockMatrixRowApiDto | null;
  onClose: () => void;
}

function StockMaterialProjectContent({ row }: { row: StockMatrixRowApiDto }) {
  const [q, setQ] = useState('');

  const activeProjects = useMemo(() => {
    return row.projects
      .filter(
        p =>
          p.actualQty !== 0 ||
          (p.actualExportQty ?? 0) !== 0 ||
          p.plannedImportQty !== 0 ||
          p.plannedExportQty !== 0 ||
          p.pendingDefectQty !== 0,
      )
      .filter(p => matchesVietnameseSearch(q, p.projectName, p.projectCode))
      .sort((a, b) => b.actualQty - a.actualQty);
  }, [row, q]);

  const projectActualTotal = row.projects.reduce((s, p) => s + p.actualQty, 0);
  const actualExportTotal = row.projects.reduce((s, p) => s + (p.actualExportQty ?? 0), 0);
  const plannedImportTotal = row.projects.reduce((s, p) => s + p.plannedImportQty, 0);
  const plannedExportTotal = row.projects.reduce((s, p) => s + p.plannedExportQty, 0);
  const usableQty = totalUsableQty(row);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">{GENERAL_WAREHOUSE_LABEL}</span>
          <span className="stock-modal-stat-value tabular-nums">{row.generalActualQty}</span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">{PROJECT_STOCK_LABEL}</span>
          <span className="stock-modal-stat-value tabular-nums">{projectActualTotal}</span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">Đã xuất (dự án)</span>
          <span className="stock-modal-stat-value tabular-nums">{fmtStockQtyOrDash(actualExportTotal)}</span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">{COMBINED_AVAILABLE_LABEL}</span>
          <span className="stock-modal-stat-value tabular-nums text-[var(--md-success)]">{usableQty}</span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">Nhập dự kiến</span>
          <span className="stock-modal-stat-value tabular-nums stock-qty--pending">{fmtStockQtyOrDash(plannedImportTotal)}</span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">Xuất dự kiến</span>
          <span className="stock-modal-stat-value tabular-nums stock-qty--reserved">{fmtStockQtyOrDash(plannedExportTotal)}</span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">Hàng lỗi</span>
          <span className="stock-modal-stat-value tabular-nums stock-qty--reserved">
            {fmtStockQtyOrDash(Number(row.defectedQty) || 0)}
          </span>
        </div>
        <div className="stock-modal-stat">
          <span className="stock-modal-stat-label">Tồn dự kiến dự án</span>
          <span className="stock-modal-stat-value tabular-nums">
            {fmtPlannedStock(projectActualTotal, plannedImportTotal)}
          </span>
        </div>
      </div>

      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
        <input
          type="search"
          aria-label="Lọc theo tên hoặc mã dự án"
          className="form-input pl-9 text-sm w-full"
          placeholder="Lọc theo tên hoặc mã dự án..."
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>

      {activeProjects.length === 0 ? (
        <p className="text-sm text-center text-[var(--md-on-surface-variant)] py-6">
          Không có dự án nào đang giữ hoặc sử dụng vật tư này.
        </p>
      ) : (
        <div className="stock-modal-table-wrap wms-inventory-table-wrap">
          <table className="wms-inventory-table stock-modal-table">
            <thead>
              <tr>
                <th className="table-header-cell text-left">Dự án / công trình</th>
                <th className="table-header-cell text-right whitespace-nowrap">Tồn thực tế</th>
                <th className="table-header-cell text-right whitespace-nowrap">Đã xuất</th>
                <th className="table-header-cell text-right whitespace-nowrap">Nhập dự kiến</th>
                <th className="table-header-cell text-right whitespace-nowrap">Xuất dự kiến</th>
                <th className="table-header-cell text-right whitespace-nowrap" title="Tồn thực tế + nhập dự kiến">Tồn dự kiến</th>
              </tr>
            </thead>
            <tbody>
              {activeProjects.map(p => (
                <tr key={p.projectCode} className="table-row">
                  <td className="table-cell">
                    <div className="text-pretty line-clamp-2 font-semibold">{p.projectName}</div>
                    <span className="entity-code">{p.projectCode}</span>
                  </td>
                  <td className="table-cell text-right font-bold tabular-nums whitespace-nowrap">{p.actualQty}</td>
                  <td className="table-cell text-right tabular-nums whitespace-nowrap">
                    {fmtStockQtyOrDash(p.actualExportQty ?? 0)}
                  </td>
                  <td className="table-cell text-right tabular-nums stock-qty--pending">
                    {fmtStockQtyOrDash(p.plannedImportQty)}
                  </td>
                  <td className="table-cell text-right tabular-nums stock-qty--reserved">
                    {fmtStockQtyOrDash(p.plannedExportQty)}
                  </td>
                  <td className="table-cell text-right font-semibold tabular-nums pr-3">
                    {fmtPlannedStock(p.actualQty, p.plannedImportQty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[11px] text-[var(--md-on-surface-variant)]">
        {activeProjects.length} dự án · {STOCK_FORMULA_LEGEND_SHORT}
      </p>
    </div>
  );
}

export default function StockMaterialProjectModal({ row, onClose }: Props) {
  return (
    <Modal
      isOpen={!!row}
      onClose={onClose}
      title={row ? `${row.materialCode} - ${row.materialName}` : ''}
      size="xl"
      footer={
        <div className="flex w-full justify-between items-center gap-2">
          <Link
            to="/warehouse/materials"
            state={{ highlightCode: row?.materialCode }}
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            Xem danh mục vật tư
          </Link>
          <button type="button" className="btn btn-outline" onClick={onClose}>Đóng</button>
        </div>
      }
    >
      {row && <StockMaterialProjectContent key={row.materialCode} row={row} />}
    </Modal>
  );
}
