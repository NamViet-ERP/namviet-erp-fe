import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  CircleDollarSign,
  FolderKanban,
  Package,
  Pencil,
  Trash2,
  UserRound,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { useSession } from '../../auth/AuthProvider';
import PermissionGate from '../../components/auth/PermissionGate';
import HrmNotFound from '../../components/hr/HrmNotFound';
import ProjectDeleteDialog from '../../components/operations/ProjectDeleteDialog';
import Button from '../../components/ui/Button';
import KpiCard from '../../components/ui/KpiCard';
import MetricsStrip from '../../components/ui/MetricsStrip';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import TabFilter from '../../components/ui/TabFilter';
import TableShell from '../../components/ui/TableShell';
import ProjectBudgetTab from '../../components/warehouse/ProjectBudgetTab';
import { getSessionUser, isSessionAdmin } from '../../constants/systemUsers';
import { useProject, useProjectLedger } from '../../hooks/useProjects';
import { formatDateCell } from '../../lib/hrm/formatters';
import { formatPmDisplayName, hasValidPm } from '../../lib/projectPersonnel';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import {
  getBudgetRemainingHint,
  getBudgetRemainingTone,
  resolveMaterialBudgetRemaining,
} from '../../lib/wms/projectBudget';
import { fmtStockQty } from '../../lib/wms/stockQtyFormat';
import { formatCurrencyVnd } from '../../utils/formatCurrency';
import OperationsProjectOverviewTab from './projectDetail/OperationsProjectOverviewTab';
import OperationsProjectProcurementTab from './projectDetail/OperationsProjectProcurementTab';
import OperationsProjectStockSummaryTab from './projectDetail/OperationsProjectStockSummaryTab';
import OperationsProjectFormModal from './projects/OperationsProjectFormModal';
import { useOperationsProjectFormModal } from './projects/projectFormShared';

export type OperationsProjectDetailTab = 'overview' | 'budget' | 'procurement' | 'stock';

const DETAIL_TABS: { id: OperationsProjectDetailTab; label: string }[] = [
  { id: 'overview', label: 'Hồ sơ & Tổng quan' },
  { id: 'budget', label: 'Dự toán WBS' },
  { id: 'procurement', label: 'Mua sắm & PO' },
  { id: 'stock', label: 'Tồn kho công trình' },
];

function parseTabParam(raw: string | null): OperationsProjectDetailTab {
  if (raw === 'budget' || raw === 'procurement' || raw === 'stock' || raw === 'overview') {
    return raw;
  }
  return 'overview';
}

export default function OperationsProjectDetailPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTabParam(searchParams.get('tab'));
  const canViewPrices = useCanViewWmsPrices();
  const { user: authUser } = useSession();
  const isAdmin = isSessionAdmin(authUser ?? getSessionUser());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: project, isLoading, isError } = useProject(code);
  const ledgerQuery = useProjectLedger(code);
  const ledger = useMemo(() => ledgerQuery.data ?? [], [ledgerQuery.data]);

  const formModal = useOperationsProjectFormModal();
  const goBack = () => navigate('/operations/project-list');

  const handleTabChange = (nextTab: string) => {
    const validTab = parseTabParam(nextTab);
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        if (validTab === 'overview') next.delete('tab');
        else next.set('tab', validTab);
        return next;
      },
      { replace: true },
    );
  };

  const approvedImportValue = useMemo(() => {
    if (project?.approvedImportValue != null) return project.approvedImportValue;
    return ledger
      .filter(e => e.kind === 'import' && e.status === 'approved' && e.totalValue != null)
      .reduce((sum, e) => sum + (e.totalValue ?? 0), 0);
  }, [project, ledger]);

  const materialBudgetRemaining = useMemo(() => {
    if (!project) return 0;
    if (project.materialBudgetRemaining != null) return project.materialBudgetRemaining;
    return resolveMaterialBudgetRemaining(project.materialBudget, approvedImportValue);
  }, [project, approvedImportValue]);

  if (isLoading) {
    return (
      <PageShell variant="detail" className="operations-dashboard ops-projects project-detail-page">
        <div className="mb-4 space-y-2">
          <div className="hrm-table-skeleton h-7 w-72 max-w-full" />
          <div className="hrm-table-skeleton h-3.5 w-44 max-w-full" />
        </div>
        <MetricsStrip columns={4} mobileColumns={1} className="project-detail-stat-grid mb-4">
          <KpiCard label="Quản lý" tone="primary" loading />
          <KpiCard label="Ngân sách vật tư" tone="success" loading />
          <KpiCard label="Ngân sách còn lại" tone="neutral" loading />
          <KpiCard label="Tồn kho công trình" tone="info" loading />
        </MetricsStrip>
        <SectionCard noPadding>
          <TableShell
            loading
            colSpan={5}
            header={(
              <tr>
                <th className="table-header-cell">Thông tin</th>
                <th className="table-header-cell">Chi tiết</th>
                <th className="table-header-cell">Đơn vị</th>
                <th className="table-header-cell text-right">Số lượng</th>
                <th className="table-header-cell text-center">Trạng thái</th>
              </tr>
            )}
          />
        </SectionCard>
      </PageShell>
    );
  }

  if (isError || !project) {
    return (
      <HrmNotFound
        message="Không tìm thấy dự án EPC."
        backLabel="Quay lại danh sách dự án"
        onBack={goBack}
      />
    );
  }

  const encodedCode = encodeURIComponent(project.projectCode);
  const pmAssigned = hasValidPm(project.pmName, project.pmId);
  const budgetRemainingTone = getBudgetRemainingTone(project.materialBudget, materialBudgetRemaining);
  const budgetRemainingHint = getBudgetRemainingHint(project.materialBudget, materialBudgetRemaining);
  const canDeleteProject =
    isAdmin && (project.stockMaterialCount ?? 0) === 0 && (project.stockActualQty ?? 0) === 0;

  return (
    <PageShell variant="detail" className="operations-dashboard ops-projects project-detail-page">
      <PageHeader
        variant="detail"
        eyebrow="Dự án EPC"
        breadcrumbs={[
          { label: 'Dự án EPC', to: '/operations/dashboard' },
          { label: 'Danh sách dự án', to: '/operations/project-list' },
          { label: project.projectCode },
        ]}
        title={project.projectName}
        subtitle={`Mã dự án: ${project.projectCode}`}
        onBack={goBack}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <PermissionGate permission="wms.projects.update">
              <Button
                type="button"
                variant="filled"
                size="sm"
                leftIcon={Pencil}
                onClick={() => formModal.openEdit(project)}
              >
                Sửa dự án
              </Button>
            </PermissionGate>
            <Link
              to={`/operations/executive-360?project=${encodedCode}`}
              className="btn btn-tonal btn-sm inline-flex items-center gap-1.5"
            >
              <Activity size={14} aria-hidden />
              <span>Điều hành 360°</span>
            </Link>
            <Link
              to={`/operations/projects?project=${encodedCode}`}
              className="btn btn-outlined btn-sm inline-flex items-center gap-1.5"
            >
              <FolderKanban size={14} aria-hidden />
              <span>Tiến độ cung ứng</span>
            </Link>
            <Link
              to={`/warehouse/projects/${encodedCode}`}
              className="btn btn-outlined btn-sm inline-flex items-center gap-1.5"
            >
              <Warehouse size={14} aria-hidden />
              <span>Mở Kho dự án</span>
            </Link>
            {canDeleteProject && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                leftIcon={Trash2}
                onClick={() => setShowDeleteConfirm(true)}
              >
                Xóa dự án
              </Button>
            )}
          </div>
        )}
      />

      <MetricsStrip columns={canViewPrices ? 4 : 3} mobileColumns={1} className="project-detail-stat-grid">
        <KpiCard
          label="Quản lý"
          value={formatPmDisplayName(project.pmName)}
          hint={project.clientName?.trim() ? `CĐT: ${project.clientName}` : 'Chưa cập nhật CĐT'}
          icon={UserRound}
          tone={pmAssigned ? 'primary' : 'warning'}
        />
        {canViewPrices ? (
          <KpiCard
            label="Ngân sách vật tư"
            value={formatCurrencyVnd(project.materialBudget)}
            hint={`Đã giải ngân: ${formatCurrencyVnd(approvedImportValue)}`}
            icon={Wallet}
            tone="success"
          />
        ) : (
          <KpiCard
            label="Cam kết bàn giao"
            value={formatDateCell(project.endDate ?? undefined)}
            hint={`Bắt đầu: ${formatDateCell(project.startDate)}`}
            icon={CalendarDays}
            tone="neutral"
          />
        )}
        {canViewPrices ? (
          <KpiCard
            label="Ngân sách còn lại"
            value={formatCurrencyVnd(materialBudgetRemaining)}
            hint={budgetRemainingHint}
            icon={CircleDollarSign}
            tone={budgetRemainingTone}
          />
        ) : null}
        <KpiCard
          label="Tồn kho công trình"
          value={`${project.stockMaterialCount ?? 0} mặt hàng`}
          hint={`Tồn thực tế: ${fmtStockQty(project.stockActualQty ?? 0)}`}
          icon={Package}
          tone="info"
        />
      </MetricsStrip>

      <SectionCard noPadding>
        <div className="erp-filter-toolbar__tabs">
          <TabFilter tabs={DETAIL_TABS} activeTab={activeTab} onChange={handleTabChange} />
        </div>

        {activeTab === 'overview' ? <OperationsProjectOverviewTab project={project} /> : null}
        {activeTab === 'budget' ? (
          <ProjectBudgetTab
            project={project}
            ledger={ledger}
            onOpenEditBudget={() => formModal.openEdit(project)}
          />
        ) : null}
        {activeTab === 'procurement' ? (
          <OperationsProjectProcurementTab projectCode={project.projectCode} />
        ) : null}
        {activeTab === 'stock' ? (
          <OperationsProjectStockSummaryTab projectCode={project.projectCode} />
        ) : null}
      </SectionCard>

      <OperationsProjectFormModal
        isOpen={formModal.showForm}
        editing={formModal.editing}
        form={formModal.form}
        errors={formModal.errors}
        codeHint={formModal.codeHint}
        pending={formModal.pending}
        onChange={formModal.setForm}
        onClose={() => formModal.setShowForm(false)}
        onSave={() => { void formModal.handleSave(); }}
      />

      <ProjectDeleteDialog
        project={showDeleteConfirm ? project : null}
        onClose={() => setShowDeleteConfirm(false)}
        onDeleted={goBack}
      />
    </PageShell>
  );
}
