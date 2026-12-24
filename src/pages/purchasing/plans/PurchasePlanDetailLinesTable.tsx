import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import Button from '../../../components/ui/Button';
import SearchBar from '../../../components/ui/SearchBar';
import TableShell from '../../../components/ui/TableShell';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../../constants/pagination';
import {
  lookupCompanyAvailability,
  type CompanyAvailabilityMap,
} from '../../../hooks/useCompanyAvailability';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { foldVietnameseText, matchesVietnameseSearch } from '../../../lib/vietnamese';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import type {
  PurchasePlanLineApiDto,
  PurchasePlanLinePoApiDto,
} from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';

function money(v: number | null | undefined): string {
  if (v == null) return '—';
  return formatCurrencyFull(v);
}

function qty(v: number | null | undefined): string {
  if (v == null) return '—';
  return String(v);
}

function LineQuotes({ line }: { line: PurchasePlanLineApiDto }) {
  const [open, setOpen] = useState(false);
  const quotes = line.quotes ?? [];
  if (quotes.length === 0) return <span className="text-sm">—</span>;
  return (
    <div>
      <Button
        type="button"
        variant="text"
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
        {quotes.length} báo giá
      </Button>
      {open ? (
        <ul className="pur-detail__quote-list">
          {quotes.map(q => (
            <li key={q.id}>
              {q.supplierName || '—'}: {formatCurrencyFull(q.unitPrice ?? 0)}
              {q.note ? ` - ${q.note}` : ''}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function LinePoCell({ pos }: { pos?: PurchasePlanLinePoApiDto[] | null }) {
  const [open, setOpen] = useState(false);
  if (!pos || pos.length === 0) return <span className="hrm-empty-cell">—</span>;

  if (pos.length === 1) {
    const p = pos[0];
    return (
      <Link
        to={`/purchasing/orders/${encodeURIComponent(p.poCode)}`}
        className="pur-pay-plan__po-link font-semibold"
        title={`Đơn ${p.poCode}: Đã đặt ${p.orderedQty}, Đã nhận ${p.receivedQty}`}
      >
        {p.poCode}
      </Link>
    );
  }

  return (
    <div>
      <Button
        type="button"
        variant="text"
        size="sm"
        className="text-xs py-0 px-1 font-semibold"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        {open ? <ChevronDown size={12} aria-hidden /> : <ChevronRight size={12} aria-hidden />}
        {pos.length} PO
      </Button>
      {open ? (
        <ul className="pur-detail__quote-list">
          {pos.map(p => (
            <li key={p.poCode}>
              <Link
                to={`/purchasing/orders/${encodeURIComponent(p.poCode)}`}
                className="pur-pay-plan__po-link font-semibold"
              >
                {p.poCode}
              </Link>
              : {p.orderedQty} đặt {p.receivedQty > 0 ? `(${p.receivedQty} nhận)` : ''}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

interface PurchasePlanDetailLinesTableProps {
  lines: PurchasePlanLineApiDto[];
  availabilityByCode?: CompanyAvailabilityMap;
}

export default function PurchasePlanDetailLinesTable({
  lines,
  availabilityByCode,
}: PurchasePlanDetailLinesTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);

  const normalizedQuery = foldVietnameseText(searchQuery);
  const isFiltering = normalizedQuery.length > 0;

  const filteredLines = useMemo(() => {
    if (!isFiltering) return lines;
    return lines.filter(line =>
      matchesVietnameseSearch(
        normalizedQuery,
        line.productName,
        line.materialCode,
        line.spec,
        line.unit,
        line.systemName,
        line.category,
        line.materialGroup,
        line.proposalSupplierName,
        line.purchaseSupplierName,
      ),
    );
  }, [lines, isFiltering, normalizedQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLines.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedLines = useMemo(
    () => filteredLines.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredLines, currentPage, pageSize],
  );

  const handleSearchChange = (next: string) => {
    setSearchQuery(next);
    setPage(1);
  };

  return (
    <section className="pur-detail__card" aria-label="Danh sách mặt hàng">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="pur-detail__section-title !mb-0">Danh sách mặt hàng</h2>
          {isFiltering ? (
            <span className="text-xs font-medium text-[var(--md-on-surface-variant)] tabular-nums">
              Hiển thị {filteredLines.length} / {lines.length} dòng
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="w-full sm:w-[380px] md:w-[420px]">
            <SearchBar
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Tìm tên, mã VT, quy cách, hệ, NCC…"
              ariaLabel="Tìm kiếm dòng hàng trong KHMH"
            />
          </div>
          {isFiltering ? (
            <Button
              type="button"
              variant="outlined"
              size="sm"
              leftIcon={X}
              className="shrink-0 whitespace-nowrap"
              onClick={() => handleSearchChange('')}
            >
              Xóa bộ lọc
            </Button>
          ) : null}
        </div>
      </div>
      <TableShell
        stickyPageHeader
        className="pur-detail__table-wrap"
        tableClassName="pur-erp__table pur-erp__table--plan pur-detail__lines-table"
        colSpan={34}
        isEmpty={filteredLines.length === 0}
        emptyMessage={
          isFiltering
            ? 'Không có dòng hàng nào khớp từ khóa tìm kiếm.'
            : 'KHMH chưa có dòng hàng.'
        }
        pagination={
          filteredLines.length > 0
            ? {
                currentPage,
                totalPages,
                pageSize,
                totalItems: filteredLines.length,
                itemLabel: 'mặt hàng',
                onPageChange: setPage,
                onPageSizeChange: nextSize => {
                  setPageSize(nextSize);
                  setPage(1);
                },
              }
            : undefined
        }
        header={(
          <tr>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">STT</th>
            <th className="pur-detail__th pur-detail__th--base">Hệ</th>
            <th className="pur-detail__th pur-detail__th--base">Danh mục</th>
            <th className="pur-detail__th pur-detail__th--base">Nhóm vật tư</th>
            <th className="pur-detail__th pur-detail__th--base">Mã VT</th>
            <th className="pur-detail__th pur-detail__th--base">Tên sản phẩm</th>
            <th className="pur-detail__th pur-detail__th--base">Quy cách</th>
            <th className="pur-detail__th pur-detail__th--base">Diễn giải</th>
            <th className="pur-detail__th pur-detail__th--base">ĐVT</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">SL</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--base">KG/ĐVT</th>
            <th className="pur-detail__th pur-detail__th--base">Ghi chú</th>
            <th className="pur-detail__th pur-detail__th--base">Tình trạng</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--budget">ĐG dự toán</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--budget">TT dự toán</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--proposal">ĐG đề xuất</th>
            <th className="pur-detail__th pur-detail__th--proposal">NCC đề xuất</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--proposal">TT đề xuất</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--purchase">ĐG mua</th>
            <th className="pur-detail__th pur-detail__th--purchase">NCC mua</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--purchase">TT mua</th>
            <th className="pur-detail__th pur-detail__th--select">NCC chọn</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--select">Giá chọn</th>
            <th className="pur-detail__th pur-detail__th--select">Lý do chọn</th>
            <th className="pur-detail__th pur-detail__th--track">Báo giá</th>
            <th className="pur-detail__th pur-detail__th--track">PO</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--track whitespace-nowrap">Khả dụng Kho tồn</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--track whitespace-nowrap">Khả dụng Kho VT phụ</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Đã đặt</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Đã giao</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Lỗi</th>
            <th className="pur-erp__th-num pur-detail__th pur-detail__th--track">Còn lại</th>
            <th className="pur-detail__th pur-detail__th--track">Ngày DK</th>
            <th className="pur-detail__th pur-detail__th--track">Ngày TT</th>
          </tr>
        )}
      >
        {pagedLines.map((line, idx) => {
          const isMaterial = (line.lineType || 'material') === 'material';
          const avail = isMaterial
            ? lookupCompanyAvailability(availabilityByCode, line.materialCode)
            : undefined;
          return (
          <tr key={line.id}>
            <td className="pur-erp__td-num">{line.lineNo || (currentPage - 1) * pageSize + idx + 1}</td>
            <td>{line.systemName || '—'}</td>
            <td>{line.category || '—'}</td>
            <td>{line.materialGroup || '—'}</td>
            <td>{line.materialCode || '—'}</td>
            <td>
              <div>{line.productName}</div>
              <div className="flex flex-wrap gap-1 mt-1">
                {(line.generalIssuedQty ?? 0) > 0 ? (
                  <span className="pur-erp__pill pur-erp__pill--ok inline-block whitespace-nowrap">
                    Cấp từ Kho tồn: {qty(line.generalIssuedQty)}
                  </span>
                ) : null}
                {(line.factoryIssuedQty ?? 0) > 0 ? (
                  <span className="pur-erp__pill pur-erp__pill--info inline-block whitespace-nowrap">
                    Cấp từ Kho VT phụ: {qty(line.factoryIssuedQty)}
                  </span>
                ) : null}
              </div>
            </td>
            <td>{line.spec || '—'}</td>
            <td className="max-w-[200px] truncate" title={line.description || undefined}>
              {line.description || '—'}
            </td>
            <td>{line.unit || '—'}</td>
            <td className="pur-erp__td-num">{qty(line.quantity)}</td>
            <td className="pur-erp__td-num">{qty(line.kgPerUnit)}</td>
            <td>{line.lineNote || '—'}</td>
            <td>{line.purchaseStatus || '—'}</td>
            <td className="pur-erp__td-num">{money(line.budgetUnitPrice)}</td>
            <td className="pur-erp__td-num">{money(line.budgetAmount)}</td>
            <td className="pur-erp__td-num">{money(line.proposalUnitPrice)}</td>
            <td>{line.proposalSupplierName || '—'}</td>
            <td className="pur-erp__td-num">{money(line.proposalAmount)}</td>
            <td className="pur-erp__td-num">{money(line.purchaseUnitPrice)}</td>
            <td>{line.purchaseSupplierName || '—'}</td>
            <td className="pur-erp__td-num">{money(line.purchaseAmount)}</td>
            <td>{line.selectedSupplierName || '—'}</td>
            <td className="pur-erp__td-num">{money(line.selectedUnitPrice)}</td>
            <td>{line.selectionReason || '—'}</td>
            <td><LineQuotes line={line} /></td>
            <td className="text-center"><LinePoCell pos={line.pos} /></td>
            <td className="pur-erp__td-num tabular-nums whitespace-nowrap">
              {isMaterial && line.materialCode?.trim() ? fmtStockQty(avail?.generalAvailableQty ?? 0) : '—'}
            </td>
            <td className="pur-erp__td-num tabular-nums whitespace-nowrap">
              {isMaterial && line.materialCode?.trim() ? fmtStockQty(avail?.factoryAvailableQty ?? 0) : '—'}
            </td>
            <td className="pur-erp__td-num">{qty(line.orderedQty)}</td>
            <td className="pur-erp__td-num">{qty(line.receivedQty)}</td>
            <td className="pur-erp__td-num">{qty(line.defectQty)}</td>
            <td className="pur-erp__td-num">{qty(line.remainingOrderableQty)}</td>
            <td>{formatDateCell(line.expectedDeliveryDate ?? undefined)}</td>
            <td>{formatDateCell(line.actualReceiptDate ?? undefined)}</td>
          </tr>
          );
        })}
      </TableShell>
    </section>
  );
}
