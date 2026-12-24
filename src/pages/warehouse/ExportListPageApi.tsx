import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import PermissionGate from '../../components/auth/PermissionGate';
import AdminClearCatalogAction from '../../components/shared/AdminClearCatalogAction';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FilterToolbar from '../../components/ui/FilterToolbar';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import TabFilter from '../../components/ui/TabFilter';
import VoucherDateFilter from '../../components/warehouse/VoucherDateFilter';
import { exportsService } from '../../services/exportsService';
import { queryKeys } from '../../services/queryKeys';
import ExportCreateModal from './export/ExportCreateModal';
import ExportDetailModal from './export/ExportDetailModal';
import ExportTable from './export/ExportTable';
import { useExportListController } from './export/useExportListController';
import ImportDetailModal from './import/ImportDetailModal';
import { isIssueFromGeneralWarehouse } from './import/importUtils';

export default function ExportListPageRoute() {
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
    <ExportListPageApi
      key={state?.projectCode ?? 'default'}
      initialProjectCode={state?.projectCode}
      openVoucherCode={state?.openVoucherCode}
      onClearOpenVoucherCode={clearOpenVoucherCode}
    />
  );
}

interface ExportListPageApiProps {
  initialProjectCode?: string;
  openVoucherCode?: string;
  onClearOpenVoucherCode?: () => void;
}

function ExportListPageApi({
  initialProjectCode,
  openVoucherCode,
  onClearOpenVoucherCode,
}: ExportListPageApiProps) {
  const queryClient = useQueryClient();
  const vm = useExportListController(initialProjectCode, openVoucherCode, onClearOpenVoucherCode);

  return (
    <PageShell>
      <PageHeader
        title="Xuất kho"
        subtitle="Xuất từ kho trừ tồn sau khi duyệt. Xuất thẳng công trường do cung ứng lập từ PO - thủ kho duyệt thực tế, tồn không tăng."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AdminClearCatalogAction
              title="Dọn sạch danh sách phiếu xuất kho"
              entityName="phiếu xuất kho"
              unusedPolicyText="Chỉ xóa các phiếu xuất nháp hoặc chờ duyệt chưa hoàn tất trừ tồn."
              linkedPolicyText="Các phiếu xuất đã duyệt hoàn tất sẽ được giữ nguyên để bảo toàn thẻ kho."
              onClear={() => exportsService.clearAll()}
              onCleared={() => queryClient.invalidateQueries({ queryKey: queryKeys.exports.all })}
            />
            <Button
              type="button"
              variant="outlined"
              size="sm"
              leftIcon={Download}
              onClick={() => void vm.handleExportExcel()}
              disabled={vm.isExporting}
            >
              {vm.isExporting ? 'Đang xuất…' : 'Xuất Excel'}
            </Button>
            <PermissionGate permission="wms.exports.create">
              <Button
                type="button"
                variant="filled"
                size="sm"
                leftIcon={Plus}
                onClick={() => { vm.resetForm(); vm.setShowCreate(true); }}
              >
                Tạo phiếu xuất
              </Button>
            </PermissionGate>
          </div>
        }
      />

      <SectionCard noPadding>
        <div className="erp-filter-toolbar__tabs">
          <TabFilter
            tabs={vm.kindTabs}
            activeTab={vm.kindTab}
            onChange={id => { vm.setKindTab(id); vm.setPage(1); }}
          />
        </div>
        <FilterToolbar
          tabs={vm.tabs}
          activeTab={vm.activeTab}
          onTabChange={id => { vm.setActiveTab(id); vm.setPage(1); }}
          search={vm.search}
          onSearchChange={v => { vm.setSearch(v); vm.setPage(1); }}
          searchPlaceholder="Tìm mã chứng từ, kho dự án..."
          filters={
            <VoucherDateFilter
              from={vm.dateFrom}
              to={vm.dateTo}
              onFromChange={v => { vm.setDateFrom(v); vm.setPage(1); }}
              onToChange={v => { vm.setDateTo(v); vm.setPage(1); }}
              onReset={() => { vm.setDateFrom(''); vm.setDateTo(''); vm.setPage(1); }}
            />
          }
        />

        <ExportTable
          rows={vm.paginated}
          isLoading={vm.isLoading}
          isError={vm.isError}
          error={vm.error}
          onOpenDetail={exp => { void vm.openDetail(exp); }}
          onEdit={vm.openEdit}
          onDelete={vm.canDeleteExport ? vm.setDeleteTarget : undefined}
          canDeleteDraft={vm.canDeleteDraftExport}
          canCancelPending={vm.canCancelPendingExport}
          onSubmit={vm.handleSubmit}
          onApprove={vm.handleApprove}
          pagination={
            vm.filtered.length > 0 && !vm.isLoading
              ? {
                  itemLabel: 'phiếu xuất',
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

      <ExportCreateModal
        isOpen={vm.showCreate}
        onClose={() => { vm.setShowCreate(false); vm.resetForm(); }}
        isPending={vm.createMutation.isPending || vm.updateMutation.isPending}
        projects={vm.projects}
        stockMaterials={vm.stockMaterials}
        projectInventory={vm.projectInventory}
        projectCode={vm.projectCode}
        frozenByProjectCode={vm.frozenByProjectCode}
        onProjectCodeChange={vm.handleProjectCodeChange}
        voucherCode={vm.voucherCode}
        onVoucherCodeChange={vm.setVoucherCode}
        note={vm.note}
        onNoteChange={vm.setNote}
        items={vm.items}
        onItemsChange={vm.handleItemsChange}
        onDuplicateMaterialAttempt={vm.handleDuplicateMaterialAttempt}
        errors={vm.createErrors}
        onCreate={vm.handleCreate}
        onSave={vm.handleUpdate}
        editVoucher={
          vm.editing
            ? { code: vm.editing.voucherCode, isDirectProcurement: vm.editing.isDirectProcurement }
            : null
        }
        originalItems={vm.editing && vm.editing.project === vm.projectCode ? vm.editing.items : undefined}
        materialUnit={vm.materialUnit}
        inventoryLoadError={vm.inventoryLoadError}
        isImportParsing={vm.isImportParsing}
        importErrors={vm.importErrors}
        importWarnings={vm.importWarnings}
        importSummary={vm.importSummary}
        onDownloadTemplate={vm.handleDownloadImportTemplate}
        onImportFile={vm.handleImportExcelFile}
      />

      <ExportDetailModal
        isOpen={vm.showDetail}
        onClose={() => vm.setShowDetail(false)}
        selected={vm.selected}
        isSubmitPending={vm.submitMutation.isPending}
        isApprovePending={vm.approveMutation.isPending}
        isUnapprovePending={vm.unapproveMutation.isPending}
        onSubmit={vm.handleSubmit}
        onApprove={vm.handleApprove}
        onUnapprove={vm.handleUnapprove}
        onEdit={exp => {
          vm.setShowDetail(false);
          vm.openEdit(exp);
        }}
        onDelete={
          vm.canDeleteExport
            ? exp => {
                vm.setShowDetail(false);
                vm.setDeleteTarget(exp);
              }
            : undefined
        }
      />

      <ConfirmDialog
        isOpen={vm.deleteTarget != null}
        onClose={() => vm.setDeleteTarget(null)}
        onConfirm={() => { void vm.handleConfirmDelete(); }}
        title={vm.deleteTarget?.status === 'pending' ? 'Hủy phiếu dự kiến' : 'Xóa phiếu xuất kho'}
        variant="danger"
        confirmLabel={vm.deleteTarget?.status === 'pending' ? 'Hủy phiếu' : 'Xóa phiếu'}
        isLoading={vm.deleteMutation.isPending}
        message={
          vm.deleteTarget?.status === 'pending'
            ? `Hủy phiếu dự kiến ${vm.deleteTarget.voucherCode}? Số lượng giữ chỗ sẽ được giải phóng lại cho tồn kho dự án.`
            : vm.deleteTarget
              ? `Xóa phiếu nháp ${vm.deleteTarget.voucherCode}? Thao tác không hoàn tác.`
              : ''
        }
      />

      <ImportDetailModal
        isOpen={vm.showDirectDetail}
        onClose={() => {
          vm.setShowDirectDetail(false);
          vm.setDirectImport(null);
        }}
        selected={vm.directImport}
        projectName={vm.projectName}
        onApprove={vm.canApproveImport ? (imp, settlement) => { void vm.handleDirectApprove(imp, settlement); } : undefined}
        isApproving={vm.approveImportMutation.isPending}
        onUnapprove={vm.handleDirectUnapprove}
        isUnapproving={vm.unapproveImportMutation.isPending}
        onDownloadAttachment={vm.handleDirectDownload}
        canUpdateEvidence={vm.canUpdateDirectEvidence}
        isEvidencePending={vm.isEvidencePending}
        onUploadAttachment={vm.handleDirectUpload}
        onDeleteAttachment={vm.handleDirectDeleteAttachment}
        onSaveEvaluation={vm.handleDirectSaveEvaluation}
        onInvoiceUpdated={vm.setDirectImport}
        showPrices={vm.canViewPrices && !isIssueFromGeneralWarehouse(vm.directImport)}
        canBypassEvidence={vm.canBypassEvidence}
      />
    </PageShell>
  );
}
