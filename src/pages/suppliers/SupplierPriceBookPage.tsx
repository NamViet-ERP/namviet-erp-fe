import { useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  Layers,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminClearCatalogAction from '../../components/shared/AdminClearCatalogAction';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Dropdown from '../../components/ui/Dropdown';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import SelectField from '../../components/ui/SelectField';
import TableSkeletonRows from '../../components/ui/TableSkeletonRows';
import { showToast } from '../../components/ui/Toast';
import { useCategoryTree } from '../../hooks/useCategories';
import { useMaterialSortOrder } from '../../hooks/useMaterialSortOrder';
import { useMaterials } from '../../hooks/useMaterials';
import { usePermission } from '../../hooks/usePermission';
import {
  useApproveSupplierPriceEntry,
  useDeactivateSupplierPriceEntry,
  useDeleteSupplierPriceEntry,
  useSupplierPriceBookList,
  useSupplierPriceBookSettings,
} from '../../hooks/useSupplierPriceBook';
import { useSuppliers } from '../../hooks/useSuppliers';
import { getInteractiveRowProps } from '../../lib/a11y/interactiveRow';
import { getApiErrorMessage } from '../../lib/apiClient';
import { resolveMediaUrl } from '../../lib/hrm/employeeApiMapper';
import { createMaterialSortComparator } from '../../lib/wms/materialSortOrder';
import { queryKeys } from '../../services/queryKeys';
import { supplierPriceBookService, type SupplierPriceEntryDto } from '../../services/supplierPriceBookService';
import type { DropdownItem } from '../../types';
import SupplierPriceCreateModal from './priceBook/SupplierPriceCreateModal';
import SupplierPriceHistoryModal from './priceBook/SupplierPriceHistoryModal';
import SupplierPriceImportModal from './priceBook/SupplierPriceImportModal';
import SupplierPriceRejectModal from './priceBook/SupplierPriceRejectModal';
import {
  formatEntryUnitPrice,
  formatShortDate,
  isExpiringSoon,
  PRICE_STATUS_OPTIONS,
  PriceStatusBadge,
} from './priceBook/supplierPriceBookHelpers';

type ViewMode = 'by-supplier' | 'by-material';

export default function SupplierPriceBookPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSupplierId = searchParams.get('supplierId') ?? '';

  const [viewMode, setViewMode] = useState<ViewMode>('by-supplier');
  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState<string>(initialSupplierId);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [includeHistory, setIncludeHistory] = useState<boolean>(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<SupplierPriceEntryDto | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<SupplierPriceEntryDto | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<SupplierPriceEntryDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplierPriceEntryDto | null>(null);
  const [detailTarget, setDetailTarget] = useState<SupplierPriceEntryDto | null>(null);

  const { has } = usePermission();
  const canCreate = has('purchasing.supplier_price_book.create');
  const canApprove = has('purchasing.supplier_price_book.approve');

  const supplierIdNum = supplierFilter ? Number(supplierFilter) : undefined;
  const categoryIdNum = categoryFilter ? Number(categoryFilter) : undefined;

  const listQuery = useSupplierPriceBookList({
    supplierId: Number.isFinite(supplierIdNum) ? supplierIdNum : undefined,
    categoryId: Number.isFinite(categoryIdNum) ? categoryIdNum : undefined,
    search,
    status: statusFilter || undefined,
    includeHistory,
  });
  const settingsQuery = useSupplierPriceBookSettings();
  const expiringSoonDays = settingsQuery.data?.expiringSoonDays ?? 0;

  const { data: suppliersPage } = useSuppliers({ all: true });
  const { data: materialsPage } = useMaterials({ all: true, status: 'active' });
  const { data: categories = [] } = useCategoryTree();
  const { data: sortSettings } = useMaterialSortOrder();

  const approveMutation = useApproveSupplierPriceEntry();
  const deactivateMutation = useDeactivateSupplierPriceEntry();
  const deleteMutation = useDeleteSupplierPriceEntry();

  const suppliers = useMemo(() => suppliersPage?.items ?? [], [suppliersPage?.items]);
  const materials = useMemo(() => materialsPage?.items ?? [], [materialsPage?.items]);

  const materialImageMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of materials) {
      if (m.imageUrl?.trim()) {
        map.set(m.materialCode, m.imageUrl.trim());
      }
    }
    return map;
  }, [materials]);

  const supplierOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả nhà cung cấp' },
      ...suppliers
        .slice()
        .sort((a, b) => a.supplierName.localeCompare(b.supplierName, 'vi'))
        .map(s => ({ value: String(s.id), label: `${s.supplierCode} — ${s.supplierName}` })),
    ],
    [suppliers],
  );

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả nhóm hàng' },
      ...categories
        .filter(c => c.code !== 'UNCATEGORIZED')
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
        .map(c => ({ value: String(c.id), label: c.name })),
    ],
    [categories],
  );

  const items = useMemo(() => listQuery.data?.items ?? [], [listQuery.data?.items]);
  const summary = listQuery.data?.summary ?? {
    total: 0,
    active: 0,
    pending: 0,
    rejected: 0,
    superseded: 0,
    expired: 0,
  };

  const materialComparator = useMemo(
    () => createMaterialSortComparator(sortSettings?.rules ?? []),
    [sortSettings?.rules],
  );

  const sortedItems = useMemo(() => {
    const copy = [...items];
    if (viewMode === 'by-supplier') {
      copy.sort((a, b) => {
        const sa = a.supplierName || '\uffffTham chiếu chung';
        const sb = b.supplierName || '\uffffTham chiếu chung';
        const cmp = sa.localeCompare(sb, 'vi');
        if (cmp !== 0) return cmp;
        return materialComparator(a.materialCode, b.materialCode);
      });
    } else {
      copy.sort((a, b) => {
        const cmp = materialComparator(a.materialCode, b.materialCode);
        if (cmp !== 0) return cmp;
        return a.unitPrice - b.unitPrice;
      });
    }
    return copy;
  }, [items, viewMode, materialComparator]);

  const handleSupplierFilterChange = (val: string) => {
    setSupplierFilter(val);
    const next = new URLSearchParams(searchParams);
    if (val) next.set('supplierId', val);
    else next.delete('supplierId');
    setSearchParams(next, { replace: true });
  };

  const handleStatusCardClick = (status: string) => {
    setStatusFilter(prev => (prev === status ? '' : status));
    if (status === 'Rejected' || status === 'Superseded') {
      setIncludeHistory(true);
    }
  };

  const hasActiveFilters = Boolean(
    search.trim() || supplierFilter || categoryFilter || statusFilter || includeHistory,
  );

  const resetFilters = () => {
    setSearch('');
    handleSupplierFilterChange('');
    setCategoryFilter('');
    setStatusFilter('');
    setIncludeHistory(false);
  };

  const handleApprove = async (entry: SupplierPriceEntryDto) => {
    try {
      await approveMutation.mutateAsync(entry.id);
      showToast('success', `Đã duyệt đơn giá ${entry.materialCode}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể duyệt đơn giá.'));
    }
  };

  const handleDeactivateConfirm = async () => {
    if (!deactivateTarget) return;
    try {
      await deactivateMutation.mutateAsync(deactivateTarget.id);
      showToast('success', `Đã ngừng hiệu lực đơn giá ${deactivateTarget.materialCode}.`);
      setDeactivateTarget(null);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể ngừng hiệu lực đơn giá.'));
    }
  };

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const ok = await supplierPriceBookService.exportExcel({
        supplierId: Number.isFinite(supplierIdNum) ? supplierIdNum : undefined,
        categoryId: Number.isFinite(categoryIdNum) ? categoryIdNum : undefined,
        search,
        status: statusFilter || undefined,
        includeHistory,
      });
      if (ok) {
        showToast('success', 'Đã tải xuống báo cáo Sổ giá NCC.');
      }
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xuất file Excel.'));
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showToast('success', `Đã xóa đơn giá ${deleteTarget.materialCode}.`);
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xóa đơn giá.'));
    }
  };

  return (
    <PageShell>
      <PageHeader
        eyebrow="Nhà cung cấp / Sổ giá"
        title="Sổ giá Nhà cung cấp"
        subtitle="Quản lý bảng giá theo Nhà cung cấp & Vật tư (đơn giá chưa VAT, barem quy đổi kg, duyệt giá & kiểm soát chênh lệch >30%)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outlined"
              size="sm"
              leftIcon={Download}
              disabled={exporting}
              onClick={() => void handleExportExcel()}
            >
              {exporting ? 'Đang xuất…' : 'Xuất Excel'}
            </Button>
            {canCreate ? (
              <>
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  leftIcon={FileSpreadsheet}
                  onClick={() => setImportOpen(true)}
                >
                  Import Excel
                </Button>
                <Button
                  type="button"
                  variant="filled"
                  size="sm"
                  leftIcon={Plus}
                  onClick={() => setCreateOpen(true)}
                >
                  Thêm giá NCC
                </Button>
              </>
            ) : null}
            <AdminClearCatalogAction
              title="Dọn sạch toàn bộ Sổ giá NCC"
              entityName="đơn giá nhà cung cấp"
              onClear={() => supplierPriceBookService.clearAll()}
              onCleared={() => queryClient.invalidateQueries({ queryKey: queryKeys.supplierPriceBook.all })}
            />
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Card
          title="Đang hiệu lực"
          value={summary.active}
          accent="teal"
          icon={CheckCircle2}
          selected={statusFilter === 'Active'}
          onClick={() => handleStatusCardClick('Active')}
        />
        <Card
          title="Chờ duyệt"
          value={summary.pending}
          accent="amber"
          icon={Clock}
          selected={statusFilter === 'Pending'}
          onClick={() => handleStatusCardClick('Pending')}
        />
        <Card
          title="Từ chối"
          value={summary.rejected}
          accent="warning"
          icon={XCircle}
          selected={statusFilter === 'Rejected'}
          onClick={() => handleStatusCardClick('Rejected')}
        />
        <Card
          title="Đã thay thế"
          value={summary.superseded}
          accent="blue"
          icon={RefreshCw}
          selected={statusFilter === 'Superseded'}
          onClick={() => handleStatusCardClick('Superseded')}
        />
      </div>

      <SectionCard noPadding>
        {/* View Mode Segmented Pill Switcher */}
        <div className="px-4 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-outline-variant)]">
          <div
            role="tablist"
            aria-label="Chế độ xem sổ giá"
            className="inline-flex flex-row items-center gap-1 p-1 rounded-full bg-[var(--md-surface-container-low)] border border-[var(--md-outline-variant)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'by-supplier'}
              onClick={() => setViewMode('by-supplier')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[length:var(--fs-xs)] font-medium whitespace-nowrap transition-colors ${
                viewMode === 'by-supplier'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                  : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Building2 size={14} />
              <span>Theo Nhà cung cấp</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'by-material'}
              onClick={() => setViewMode('by-material')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[length:var(--fs-xs)] font-medium whitespace-nowrap transition-colors ${
                viewMode === 'by-material'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                  : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Layers size={14} />
              <span>Theo Vật tư / Nhóm hàng</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-[length:var(--fs-xs)] text-[var(--md-on-surface)] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={includeHistory}
              onChange={e => setIncludeHistory(e.target.checked)}
              className="rounded border-[var(--md-outline)]"
            />
            <span>Hiện cả lịch sử (Từ chối / Đã thay thế / Hết hạn)</span>
          </label>
        </div>

        <FilterToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm mã vật tư, tên vật tư, tên NCC…"
          hasActiveFilters={hasActiveFilters}
          onReset={resetFilters}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[210px]">
                <SelectField
                  aria-label="Lọc theo Nhà cung cấp"
                  value={supplierFilter}
                  options={supplierOptions}
                  onChange={handleSupplierFilterChange}
                />
              </div>
              <div className="min-w-[180px]">
                <SelectField
                  aria-label="Lọc theo Nhóm hàng"
                  value={categoryFilter}
                  options={categoryOptions}
                  onChange={setCategoryFilter}
                />
              </div>
              <div className="min-w-[160px]">
                <SelectField
                  aria-label="Lọc theo Trạng thái"
                  value={statusFilter}
                  options={[...PRICE_STATUS_OPTIONS]}
                  onChange={setStatusFilter}
                />
              </div>
            </div>
          }
        />

        {listQuery.isLoading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[length:var(--fs-xs)]">
              <tbody>
                <TableSkeletonRows rows={6} colSpan={9} />
              </tbody>
            </table>
          </div>
        ) : listQuery.isError ? (
          <div className="p-6">
            <EmptyState
              message={getApiErrorMessage(listQuery.error, 'Không tải được dữ liệu Sổ giá NCC.')}
              action={
                <Button type="button" variant="outlined" size="sm" onClick={() => void listQuery.refetch()}>
                  Thử lại
                </Button>
              }
            />
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message={
                hasActiveFilters
                  ? 'Không có đơn giá nào khớp với bộ lọc hiện tại.'
                  : 'Chưa có dữ liệu Sổ giá Nhà cung cấp.'
              }
              action={
                hasActiveFilters ? (
                  <Button type="button" variant="outlined" size="sm" onClick={resetFilters}>
                    Xóa bộ lọc
                  </Button>
                ) : canCreate ? (
                  <Button type="button" variant="filled" size="sm" leftIcon={Plus} onClick={() => setCreateOpen(true)}>
                    Thêm giá NCC
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-left border-collapse text-[length:var(--fs-xs)]">
              <thead className="bg-[var(--md-surface-container-low)] text-[var(--md-on-surface-variant)] border-y border-[var(--md-outline-variant)]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Vật tư</th>
                  <th className="py-2.5 px-3 font-semibold">Nhà cung cấp</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">ĐVT</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Barem (Kg/ĐVT)</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Đơn giá (chưa VAT)</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Hiệu lực</th>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap">Trạng thái</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Ghi chú</th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-outline-variant)]">
                {sortedItems.map(entry => {
                  const { main, perKgLabel } = formatEntryUnitPrice(entry);
                  const isPending = entry.status === 'Pending';
                  const isActive = entry.status === 'Active';
                  const canEdit = canCreate && (isPending || isActive);
                  const canDeactivate = canApprove && isActive;
                  const canDelete = canCreate && (isPending || entry.status === 'Rejected');
                  const expiringSoon = isExpiringSoon(entry, expiringSoonDays);
                  const rawThumbUrl = entry.imageUrl?.trim() || materialImageMap.get(entry.materialCode) || '';
                  const thumbUrl = rawThumbUrl ? resolveMediaUrl(rawThumbUrl) : '';

                  const actionItems: DropdownItem[] = [
                    {
                      label: 'Xem chi tiết',
                      icon: Eye,
                      onClick: () => setDetailTarget(entry),
                    },
                  ];
                  if (isPending && canApprove) {
                    actionItems.push(
                      {
                        label: 'Duyệt',
                        icon: Check,
                        onClick: () => void handleApprove(entry),
                      },
                      {
                        label: 'Từ chối',
                        icon: X,
                        onClick: () => setRejectTarget(entry),
                      },
                    );
                  }
                  if (canEdit) {
                    actionItems.push({
                      label: 'Sửa',
                      icon: Pencil,
                      onClick: () => setEditTarget(entry),
                    });
                  }
                  if (canDeactivate) {
                    actionItems.push({ divider: true }, {
                      label: 'Ngừng hiệu lực',
                      icon: Ban,
                      onClick: () => setDeactivateTarget(entry),
                    });
                  }
                  if (canDelete) {
                    actionItems.push({ divider: true }, {
                      label: 'Xóa',
                      icon: Trash2,
                      danger: true,
                      onClick: () => setDeleteTarget(entry),
                    });
                  }

                  return (
                    <tr
                      key={entry.id}
                      className="cursor-pointer hover:bg-[var(--tint-primary-weak)] transition-colors"
                      onClick={() => setDetailTarget(entry)}
                      {...getInteractiveRowProps(() => setDetailTarget(entry), `Xem chi tiết đơn giá ${entry.materialCode}`)}
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={entry.materialName}
                              className="w-9 h-9 rounded-md object-cover border border-[var(--md-outline-variant)] bg-[var(--md-surface)] shrink-0"
                              onError={e => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : null}
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-[var(--md-on-surface)]">
                              {entry.materialCode}
                            </div>
                            <div className="text-[var(--md-on-surface-variant)] line-clamp-1">
                              {entry.materialName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {entry.supplierName ? (
                          <span className="font-medium text-[var(--md-on-surface)]">{entry.supplierName}</span>
                        ) : (
                          <span className="italic text-[var(--md-on-surface-variant)]">Tham chiếu chung</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{entry.unit}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {entry.kgPerUnit && entry.kgPerUnit > 0
                          ? `${entry.kgPerUnit.toLocaleString('vi-VN')} kg/${entry.unit}`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[var(--md-on-surface)]">{main}</div>
                        {perKgLabel ? (
                          <div className="text-[length:var(--fs-micro)] text-[var(--md-primary)] font-medium">
                            {perKgLabel}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[var(--md-on-surface-variant)]">
                        <div>{formatShortDate(entry.validFrom)}</div>
                        {entry.validTo ? (
                          <div className="text-[length:var(--fs-micro)]">→ {formatShortDate(entry.validTo)}</div>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-center gap-1">
                          <PriceStatusBadge status={entry.status} />
                          {expiringSoon ? (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-full text-[length:var(--fs-micro)] font-medium border border-[var(--tint-warning-border)] bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)]"
                              title={`Hết hạn ngày ${formatShortDate(entry.validTo)}`}
                            >
                              Sắp hết hạn
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--md-on-surface-variant)]">
                        <span
                          className="block max-w-[200px] truncate"
                          title={entry.note || undefined}
                        >
                          {entry.note || '—'}
                        </span>
                      </td>
                      <td
                        className="py-2.5 px-3 text-right whitespace-nowrap"
                        onClick={e => e.stopPropagation()}
                        onKeyDown={e => e.stopPropagation()}
                      >
                        <Dropdown
                          trigger={
                            <span className="inline-flex items-center gap-1">
                              <MoreVertical size={14} aria-hidden />
                              <span>Tác vụ</span>
                            </span>
                          }
                          items={actionItems}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SupplierPriceCreateModal
        isOpen={createOpen || editTarget !== null}
        onClose={() => {
          setCreateOpen(false);
          setEditTarget(null);
        }}
        materials={materials}
        suppliers={suppliers}
        canApprove={canApprove}
        defaultSupplierId={Number.isFinite(supplierIdNum) ? supplierIdNum : null}
        editEntry={editTarget}
      />

      <SupplierPriceImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => void listQuery.refetch()}
      />

      <SupplierPriceHistoryModal
        entry={detailTarget}
        fallbackImageUrl={detailTarget ? materialImageMap.get(detailTarget.materialCode) : null}
        expiringSoonDays={expiringSoonDays}
        canCreate={canCreate}
        canApprove={canApprove}
        onClose={() => setDetailTarget(null)}
        onRequestEdit={entry => setEditTarget(entry)}
        onRequestReject={entry => setRejectTarget(entry)}
        onRequestDeactivate={entry => setDeactivateTarget(entry)}
        onRequestDelete={entry => setDeleteTarget(entry)}
      />

      <SupplierPriceRejectModal
        entry={rejectTarget}
        onClose={() => setRejectTarget(null)}
      />

      <ConfirmDialog
        isOpen={deactivateTarget !== null}
        onClose={() => { if (!deactivateMutation.isPending) setDeactivateTarget(null); }}
        onConfirm={() => void handleDeactivateConfirm()}
        title="Ngừng hiệu lực đơn giá?"
        message={
          deactivateTarget
            ? `Xác nhận ngừng hiệu lực đơn giá ${deactivateTarget.materialCode} (${deactivateTarget.supplierName || 'Tham chiếu chung'})? Đơn giá này sẽ không còn được áp dụng cho các đơn hàng mới.`
            : ''
        }
        confirmLabel="Ngừng hiệu lực"
        variant="danger"
        isLoading={deactivateMutation.isPending}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => { if (!deleteMutation.isPending) setDeleteTarget(null); }}
        onConfirm={() => void handleDeleteConfirm()}
        title="Xóa đơn giá NCC?"
        message={
          deleteTarget
            ? `Xác nhận xóa đơn giá ${deleteTarget.materialCode} (${deleteTarget.supplierName || 'Tham chiếu chung'})? Thao tác này không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xóa"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </PageShell>
  );
}
