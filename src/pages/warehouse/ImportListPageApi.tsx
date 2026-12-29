import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import AdminClearCatalogAction from '../../components/shared/AdminClearCatalogAction';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FilterToolbar from '../../components/ui/FilterToolbar';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import SegmentedFilter, { type SegmentedFilterOption } from '../../components/ui/SegmentedFilter';
import VoucherDateFilter from '../../components/warehouse/VoucherDateFilter';
import { importsService } from '../../services/importsService';
import { queryKeys } from '../../services/queryKeys';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import { getImportDeleteConfirmCopy, isIssueFromGeneralWarehouse } from './import/importUtils';
import ImportTable from './import/ImportTable';
import ImportDetailModal from './import/ImportDetailModal';
import {
  useImportListController,
  type ImportInvoiceFilter,
} from './import/useImportListController';

const INVOICE_FILTER_OPTIONS: readonly SegmentedFilterOption<ImportInvoiceFilter>[] = [
  { value: 'all', label: 'Tất cả hóa đơn' },
  { value: 'invoiced', label: 'Đã xuất hóa đơn' },
  { value: 'uninvoiced', label: 'Chưa xuất hóa đơn' },
];

export default function ImportListPageRoute() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { projectCode?: string; openVoucherCode?: string } | null;
  const clearOpenVoucherCode = useCallback(() => {
    if (!state?.openVoucherCode) return;
    const rest = { ...state };
    delete rest.openVoucherCode;
    navigate(location.pathname + location.search, {
      replace: true,
      state: Object.keys(rest).length > 0 ? rest : null,
    });
  }, [location.pathname, location.search, navigate, state]);

  return (
    <ImportListPageApi
      key={state?.projectCode ?? 'default'}
      initialProjectCode={state?.projectCode}
      openVoucherCode={state?.openVoucherCode}
      onClearOpenVoucherCode={clearOpenVoucherCode}
    />
  );
}

interface ImportListPageApiProps {
  initialProjectCode?: string;
  openVoucherCode?: string;
  onClearOpenVoucherCode?: () => void;
}

function ImportListPageApi({
  initialProjectCode,
  openVoucherCode,
  onClearOpenVoucherCode,
}: ImportListPageApiProps) {
  const queryClient = useQueryClient();
  const vm = useImportListController(initialProjectCode, openVoucherCode, onClearOpenVoucherCode);
  const deleteCopy = getImportDeleteConfirmCopy(vm.deleteTarget);

  return (
    <PageShell>
      <PageHeader
        title="Nhập kho"
        subtitle="Phiếu nhập dự kiến chờ duyệt thực tế và phiếu đã nhập — tạo phiếu nháp/dự kiến trên đơn hàng PO."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AdminClearCatalogAction
              title="Dọn sạch danh sách phiếu nhập kho"
              entityName="phiếu nhập kho"
              unusedPolicyText="Chỉ xóa các phiếu nhập nháp hoặc chờ duyệt chưa hoàn tất nhập kho."
              linkedPolicyText="Các phiếu nhập đã duyệt hoàn tất sẽ được giữ nguyên để bảo toàn thẻ kho."
              onClear={() => importsService.clearAll()}
              onCleared={() => queryClient.invalidateQueries({ queryKey: queryKeys.imports.all })}
            />
            <Button
              type="button"
              variant="outlined"
              size="sm"
              leftIcon={Download}
              className="whitespace-nowrap"
              title="Xuất workbook 1 sheet (File nhập kho misa) — chỉ gồm phiếu Đã duyệt thực tế theo Ngày duyệt thực tế và bộ lọc hiện tại"
              onClick={() => void vm.handleExportExcel()}
              disabled={vm.isExporting}
            >
              {vm.isExporting ? 'Đang xuất…' : 'Xuất Excel MISA'}
            </Button>
          </div>
        }
      />

      <SectionCard noPadding>
        <FilterToolbar
          tabs={vm.tabs}
          activeTab={vm.activeTab}
          onTabChange={id => { vm.setActiveTab(id); vm.setPage(1); }}
          search={vm.search}
          onSearchChange={v => { vm.setSearch(v); vm.setPage(1); }}
          searchPlaceholder="Tìm mã chứng từ, số hóa đơn, NCC, kho dự án..."
          filters={
            <div className="flex flex-wrap items-end gap-3 min-w-0 max-w-full">
              <SegmentedFilter
                label="Trạng thái hóa đơn"
                ariaLabel="Lọc trạng thái hóa đơn"
                value={vm.invoiceFilter}
                onChange={v => {
                  vm.setInvoiceFilter(v);
                  vm.setPage(1);
                }}
                options={INVOICE_FILTER_OPTIONS}
              />
              <VoucherDateFilter
                from={vm.dateFrom}
                to={vm.dateTo}
                onFromChange={v => { vm.setDateFrom(v); vm.setPage(1); }}
                onToChange={v => { vm.setDateTo(v); vm.setPage(1); }}
                onReset={() => { vm.setDateFrom(''); vm.setDateTo(''); vm.setPage(1); }}
              />
            </div>
          }
        />

        <ImportTable
          rows={vm.paginated}
          isLoading={vm.isLoading}
          isError={vm.isError}
          error={vm.error}
          projectName={vm.projectName}
          onOpenDetail={vm.openDetail}
          showPrices={vm.canViewPrices}
          pagination={
            vm.filtered.length > 0 && !vm.isLoading
              ? {
                  itemLabel: 'phiếu nhập',
                  currentPage: vm.page,
                  totalPages: vm.totalPages,
                  onPageChange: vm.setPage,
                  pageSize: vm.pageSize,
                  onPageSizeChange: s => { vm.setPageSize(s); vm.setPage(1); },
                  totalItems: vm.filtered.length,
                }
              : undefined
          }
        />
      </SectionCard>

      <ImportDetailModal
        isOpen={vm.showDetail}
        onClose={() => vm.setShowDetail(false)}
        selected={vm.selected}
        projectName={vm.projectName}
        onDeleteDraft={
          vm.canDeleteImport
            ? imp => {
              vm.setShowDetail(false);
              vm.setDeleteTarget(imp);
            }
            : undefined
        }
        onApprove={vm.canApproveImport ? (imp, settlement) => { void vm.handleApprove(imp, settlement); } : undefined}
        isApproving={vm.approveMutation.isPending}
        onUnapprove={vm.handleUnapprove}
        isUnapproving={vm.unapproveMutation.isPending}
        onDownloadAttachment={vm.handleDownloadAttachment}
        canUpdateEvidence={vm.canApproveImport}
        isEvidencePending={vm.isEvidencePending}
        onUploadAttachment={vm.handleUploadAttachment}
        onDeleteAttachment={vm.handleDeleteAttachment}
        onSaveEvaluation={vm.handleSaveEvaluation}
        onInvoiceUpdated={vm.handleInvoiceUpdated}
        showPrices={vm.canViewPrices && !isIssueFromGeneralWarehouse(vm.selected)}
        canBypassEvidence={vm.canBypassEvidence}
      />

      <ConfirmDialog
        isOpen={vm.deleteTarget != null}
        onClose={() => vm.setDeleteTarget(null)}
        onConfirm={() => { void vm.handleConfirmDelete(); }}
        title={deleteCopy.title}
        variant="danger"
        confirmLabel={deleteCopy.confirmLabel}
        isLoading={vm.deleteMutation.isPending}
        message={deleteCopy.message}
      />

      <ConfirmDialog
        isOpen={vm.budgetConfirmImport != null && vm.budgetExceeded != null}
        onClose={() => {
          vm.setBudgetConfirmImport(null);
          vm.setBudgetExceeded(null);
        }}
        onConfirm={() => {
          if (vm.budgetConfirmImport) void vm.runApprove(vm.budgetConfirmImport, true, vm.pendingSettlement);
        }}
        title="Vượt ngân sách vật tư"
        variant="default"
        confirmLabel="Vẫn duyệt"
        isLoading={vm.approveMutation.isPending}
        message={vm.budgetExceeded ? (
          <div>
            <p className="mb-2">
              Dự án <strong>{vm.projectName(vm.budgetExceeded.projectCode)}</strong> ({vm.budgetExceeded.projectCode})
              đang vượt ngân sách kế hoạch:
            </p>
            <div className="bg-[var(--md-surface-variant)] p-3 rounded text-sm space-y-1 mb-2">
              <div className="flex justify-between">
                <span>Ngân sách kế hoạch:</span>
                <span className="font-semibold">{formatCurrencyFull(vm.budgetExceeded.materialBudget)}</span>
              </div>
              <div className="flex justify-between">
                <span>Đã thực hiện (gồm phiếu này):</span>
                <span className="font-semibold text-[var(--md-warning)]">{formatCurrencyFull(vm.budgetExceeded.approvedImportValue + vm.budgetExceeded.importValue)}</span>
              </div>
              <div className="flex justify-between border-t border-[var(--md-outline-variant)] pt-1 text-[var(--md-error)] font-semibold">
                <span>Vượt ngân sách:</span>
                <span>+{formatCurrencyFull(vm.budgetExceeded.overflowAmount)}</span>
              </div>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Bạn có quyền phê duyệt để tiếp tục duyệt phiếu nhập này.
            </p>
          </div>
        ) : ''}
      />
    </PageShell>
  );
}
