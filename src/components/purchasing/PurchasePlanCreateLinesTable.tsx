import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import CurrencyInput from '../ui/CurrencyInput';
import Pagination from '../ui/Pagination';
import QtyStepper from '../ui/QtyStepper';
import SearchBar from '../ui/SearchBar';
import PurchaseItemAutocomplete from './PurchaseItemAutocomplete';
import PurchasePlanLineDetailRow from './PurchasePlanLineDetailRow';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../constants/pagination';
import {
  lookupCompanyAvailability,
  type CompanyAvailabilityMap,
} from '../../hooks/useCompanyAvailability';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { fmtStockQty } from '../../lib/wms/stockQtyFormat';
import type { MaterialApiDto } from '../../services/materialsService';
import type { SupplierApiDto } from '../../services/suppliersService';
import type { ServiceExpenseItemApiDto } from '../../types/api/serviceExpenseItem';
import type { SupplierMaterialRiskApiDto } from '../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import {
  MAX_BUDGET_UNIT_PRICE,
  isUnknownPlanItem,
  resolveDraftStageAmount,
  type DraftLine,
  type PlanAmountSourceMode,
  type PurchasePlanLineType,
} from './createPurchasePlanDraft';

interface Totals {
  budget: number;
  proposal: number;
  purchase: number;
  filled: number;
}

interface PurchasePlanCreateLinesTableProps {
  lines: DraftLine[];
  expanded: Record<string, boolean>;
  materials: MaterialApiDto[];
  serviceItems?: ServiceExpenseItemApiDto[];
  suppliers: SupplierApiDto[];
  availabilityByCode?: CompanyAvailabilityMap;
  linesLocked: boolean;
  isRevisionDraft?: boolean;
  totals: Totals;
  amountSourceMode?: PlanAmountSourceMode;
  risksByLineKey: Map<string, SupplierMaterialRiskApiDto[]>;
  knownMaterialCodes?: Set<string>;
  knownServiceCodes?: Set<string>;
  onAddLine: (type?: PurchasePlanLineType) => void;
  onUpdateLine: (key: string, patch: Partial<DraftLine>) => void;
  onRemoveLine: (key: string) => void;
  onToggleExpand: (key: string) => void;
}

const LINE_TYPE_BADGE: Record<PurchasePlanLineType, { cls: string; label: string }> = {
  material: { cls: 'pur-item-badge pur-item-badge--material', label: 'Vật tư kho' },
  service: { cls: 'pur-item-badge pur-item-badge--service', label: 'Dịch vụ' },
  expense: { cls: 'pur-item-badge pur-item-badge--expense', label: 'Chi phí ngoài' },
};

export default function PurchasePlanCreateLinesTable({
  lines,
  expanded,
  materials,
  serviceItems = [],
  suppliers,
  availabilityByCode,
  linesLocked,
  isRevisionDraft = false,
  totals,
  amountSourceMode = 'excel',
  risksByLineKey,
  knownMaterialCodes,
  knownServiceCodes,
  onAddLine,
  onUpdateLine,
  onRemoveLine,
  onToggleExpand,
}: PurchasePlanCreateLinesTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);

  const indexedLines = useMemo(
    () => lines.map((line, idx) => ({ line, lineIndex: idx + 1 })),
    [lines],
  );

  const filteredLines = useMemo(() => {
    if (!searchQuery.trim()) return indexedLines;
    return indexedLines.filter(({ line }) =>
      matchesVietnameseSearch(
        searchQuery,
        line.materialCode,
        line.productName,
        line.unit,
        line.lineNote,
      ),
    );
  }, [indexedLines, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLines.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedLines = useMemo(
    () => filteredLines.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredLines, safePage, pageSize],
  );

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleAddLine = () => {
    onAddLine('material');
    if (searchQuery) {
      setSearchQuery('');
    }
    const nextLastPage = Math.max(1, Math.ceil((lines.length + 1) / pageSize));
    setCurrentPage(nextLastPage);
  };

  return (
    <section className="pur-create-plan__section" aria-label="Dòng hàng nhập tay">
      <div className="pur-create-plan__section-head">
        <div>
          <h3 className="pur-create-plan__section-title">Dòng hàng & Dự toán</h3>
          <p className="pur-create-plan__section-hint">
            Tìm kiếm theo mã hoặc tên để chọn Vật tư kho, Dịch vụ hoặc Chi phí ngoài từ danh mục chuẩn.
          </p>
        </div>
      </div>

      <div className="pur-create-plan__toolbar flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap min-w-0 flex-1">
          <SearchBar
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Tìm dòng hàng theo mã, tên, ĐVT…"
          />
          {searchQuery.trim() ? (
            <span className="pur-create-plan__search-meta tabular-nums">
              Khớp {filteredLines.length} / {lines.length} dòng
            </span>
          ) : null}
        </div>
        <Button type="button" variant="tonal" size="sm" leftIcon={Plus} className="shrink-0 whitespace-nowrap" disabled={linesLocked} onClick={handleAddLine}>
          Thêm dòng
        </Button>
      </div>

      <div className="pur-create-plan__table-shell my-3">
        <div className="pur-create-plan__table-scroll">
          <table className="form-table import-items-table pur-create-plan__table">
            <thead>
              <tr>
                <th className="table-header-cell text-center">#</th>
                <th className="table-header-cell text-left">Mặt hàng (Vật tư / Dịch vụ / Chi phí) *</th>
                <th className="table-header-cell text-center">ĐVT *</th>
                <th className="table-header-cell text-center">SL *</th>
                <th className="table-header-cell text-right whitespace-nowrap">Khả dụng Kho tồn</th>
                <th className="table-header-cell text-right whitespace-nowrap">Khả dụng Kho VT phụ</th>
                <th className="table-header-cell text-right whitespace-nowrap">Đơn giá dự toán</th>
                <th className="table-header-cell text-right whitespace-nowrap">Thành tiền dự toán</th>
                <th className="table-header-cell text-center" aria-label="Chi tiết" />
                <th className="table-header-cell text-center" aria-label="Xóa" />
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={10} className="table-cell text-center py-8 text-[var(--md-on-surface-variant)]">
                    Chưa có dòng hàng nào. Bấm &ldquo;Thêm dòng&rdquo; để bắt đầu.
                  </td>
                </tr>
              ) : filteredLines.length === 0 ? (
                <tr>
                  <td colSpan={10} className="table-cell text-center py-8 text-[var(--md-on-surface-variant)]">
                    <div className="flex flex-col items-center gap-2">
                      <span>Không tìm thấy dòng hàng nào khớp với từ khóa.</span>
                      <Button type="button" variant="text" size="sm" onClick={() => handleSearchChange('')}>
                        Xóa tìm kiếm
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                pagedLines.map(({ line, lineIndex }) => {
                  const openDetail = Boolean(expanded[line.key]);
                const resolvedType: PurchasePlanLineType = line.lineType || 'material';
                const isMaterial = resolvedType === 'material';
                const badge = LINE_TYPE_BADGE[resolvedType] ?? LINE_TYPE_BADGE.material;
                const hasUnknownItem = isUnknownPlanItem(line, knownMaterialCodes, knownServiceCodes);
                const amount = resolveDraftStageAmount(line, 'budget', amountSourceMode);
                const unitLocked = Boolean(line.materialCode.trim());
                const orderedQty = line.orderedQty ?? 0;
                const hasOrderedQty = Boolean(isRevisionDraft && orderedQty > 0);
                const avail = isMaterial
                  ? lookupCompanyAvailability(availabilityByCode, line.materialCode)
                  : undefined;

                return (
                  <Fragment key={line.key}>
                    <tr className={`table-row transition-colors${hasUnknownItem ? ' pur-create-plan__row--unknown' : ''}`}>
                      <td className="table-cell text-center tabular-nums text-[var(--md-on-surface-variant)] text-xs">
                        {lineIndex}
                      </td>
                      <td className="table-cell">
                        <div className="flex flex-col gap-1.5 py-1">
                          <div className="flex items-center gap-1.5">
                            <span className={badge.cls}>{badge.label}</span>
                            {line.materialCode && (
                              <span className="font-mono text-xs font-semibold text-[var(--md-primary)]">
                                {line.materialCode}
                              </span>
                            )}
                          </div>
                          <PurchaseItemAutocomplete
                            compact
                            value={line.materialCode}
                            fallbackLabel={line.productName}
                            materials={materials}
                            serviceItems={serviceItems}
                            disabled={linesLocked}
                            hasError={hasUnknownItem}
                            errorMessage={
                              hasUnknownItem
                                ? `Mã '${line.materialCode}' chưa có trong danh mục. Vui lòng chọn từ danh mục chuẩn.`
                                : undefined
                            }
                            placeholder="Gõ mã hoặc tên mặt hàng, dịch vụ, chi phí…"
                            onSelect={item => {
                              const isDifferentMaterial = item.code !== line.materialCode;
                              onUpdateLine(line.key, {
                                materialCode: item.code,
                                productName: item.name,
                                unit: item.unit || line.unit,
                                lineType: item.lineType,
                                ...(isDifferentMaterial
                                  ? {
                                      category: item.category ?? '',
                                      materialGroup: item.materialGroup ?? '',
                                      spec: item.spec ?? '',
                                      description: item.description ?? '',
                                      budgetUnitPrice: item.referencePrice ? String(item.referencePrice) : '',
                                      lockBudgetAmount: false,
                                      budgetAmount: '',
                                    }
                                  : {
                                      category: line.category || item.category || '',
                                      materialGroup: line.materialGroup || item.materialGroup || '',
                                      spec: line.spec || item.spec || '',
                                      description: line.description || item.description || '',
                                      budgetUnitPrice: line.budgetUnitPrice || (item.referencePrice ? String(item.referencePrice) : ''),
                                    }),
                              });
                            }}
                            onClear={() => onUpdateLine(line.key, {
                              materialCode: '',
                              productName: '',
                              unit: '',
                              lineType: 'material',
                              category: '',
                              materialGroup: '',
                              spec: '',
                              description: '',
                            })}
                          />
                        </div>
                      </td>
                      <td className="table-cell text-center"><input className="form-input form-input-sm text-center" value={line.unit} disabled={linesLocked || unitLocked} readOnly={unitLocked} onChange={e => onUpdateLine(line.key, { unit: e.target.value })} placeholder={isMaterial ? 'Kg' : 'Gói'} aria-label={`ĐVT dòng ${lineIndex}`} /></td>
                      <td className="table-cell text-center">
                        <QtyStepper
                          value={line.quantity}
                          min={0}
                          className={linesLocked ? 'opacity-60 pointer-events-none' : ''}
                          onChange={qty => onUpdateLine(line.key, { quantity: qty })}
                          ariaLabel={`Số lượng dòng ${lineIndex}`}
                        />
                        {hasOrderedQty ? (
                          <div className="text-xs text-[var(--md-on-surface-variant)] mt-0.5 tabular-nums">
                            {`Đã đặt: ${orderedQty}`}
                          </div>
                        ) : null}
                      </td>
                      <td className="table-cell text-right tabular-nums whitespace-nowrap">
                        {isMaterial && line.materialCode.trim()
                          ? fmtStockQty(avail?.generalAvailableQty ?? 0)
                          : '—'}
                      </td>
                      <td className="table-cell text-right tabular-nums whitespace-nowrap">
                        {isMaterial && line.materialCode.trim()
                          ? fmtStockQty(avail?.factoryAvailableQty ?? 0)
                          : '—'}
                      </td>
                      <td className="table-cell text-right"><CurrencyInput compact value={line.budgetUnitPrice} min={0} max={MAX_BUDGET_UNIT_PRICE} onChange={(_raw, numeric) => { if (!linesLocked) onUpdateLine(line.key, { budgetUnitPrice: numeric > 0 ? String(numeric) : '' }); }} placeholder="0" /></td>
                      <td className="table-cell text-right tabular-nums font-semibold"><div className="import-cell-placeholder import-cell-placeholder--end pr-2">{amount != null ? formatCurrencyFull(amount) : '—'}</div></td>
                      <td className="table-cell text-center"><button type="button" className={`pur-create-plan__expand${openDetail ? ' is-open' : ''}`} disabled={linesLocked} aria-expanded={openDetail} aria-label={openDetail ? 'Thu gọn chi tiết' : 'Mở chi tiết'} onClick={() => onToggleExpand(line.key)}><ChevronDown size={16} /></button></td>
                      <td className="table-cell text-center"><button type="button" className="icon-btn icon-btn--danger" disabled={linesLocked || hasOrderedQty} aria-label={`Xóa dòng ${lineIndex}`} title={hasOrderedQty ? `Không thể xóa dòng đã có SL đặt hàng (${orderedQty})` : 'Xóa dòng'} onClick={() => onRemoveLine(line.key)}><Trash2 size={15} /></button></td>
                    </tr>
                    {openDetail ? (
                      <PurchasePlanLineDetailRow
                        line={line}
                        suppliers={suppliers}
                        linesLocked={linesLocked}
                        amountSourceMode={amountSourceMode}
                        risks={risksByLineKey.get(line.key) ?? []}
                        colSpan={10}
                        onUpdateLine={onUpdateLine}
                      />
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </tbody>
            <tfoot>
              <tr>
                <td colSpan={7} className="table-cell text-right font-semibold text-[var(--md-on-surface-variant)]">
                  {totals.filled} dòng · Tổng dự toán
                </td>
                <td className="table-cell text-right font-bold tabular-nums text-[var(--md-primary)] pr-2">
                  {totals.budget > 0 ? formatCurrencyFull(totals.budget) : '—'}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>

        <Pagination
          embedded
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          pageSize={pageSize}
          onPageSizeChange={size => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          totalItems={filteredLines.length}
          itemLabel="dòng"
        />
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap pt-2">
        <Button type="button" variant="outlined" size="sm" leftIcon={Plus} disabled={linesLocked} onClick={handleAddLine}>
          Thêm dòng mới
        </Button>

        {(totals.proposal > 0 || totals.purchase > 0) && (
          <div className="pur-create-plan__subtotals">
            {totals.proposal > 0 ? <span>Đề xuất: <strong>{formatCurrencyFull(totals.proposal)}</strong></span> : null}
            {totals.purchase > 0 ? <span>Mua hàng: <strong>{formatCurrencyFull(totals.purchase)}</strong></span> : null}
          </div>
        )}
      </div>
    </section>
  );
}
