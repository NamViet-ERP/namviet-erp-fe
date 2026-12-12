import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRightLeft,
  CircleDollarSign,
  FolderKanban,
  Package,
  PackageMinus,
  PackagePlus,
  PackageX,
  Pencil,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useSession } from '../../auth/AuthProvider';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import KpiCard from '../../components/ui/KpiCard';
import MetricsStrip from '../../components/ui/MetricsStrip';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import TabFilter from '../../components/ui/TabFilter';
import TableShell from '../../components/ui/TableShell';
import HrmNotFound from '../../components/hr/HrmNotFound';
import ProjectBudgetTab from '../../components/warehouse/ProjectBudgetTab';
import ProjectWarehouseHistoryTab from '../../components/warehouse/ProjectWarehouseHistoryTab';
import { getSessionUser, isSessionAdmin } from '../../constants/systemUsers';
import {
  useProject,
  useProjectCostBreakdown,
  useProjectInventory,
  useProjectLedger,
} from '../../hooks/useProjects';
import { isSystemRoleAccount } from '../../lib/projectPersonnel';
import { hasPermission } from '../../lib/permissions';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import {
  getBudgetRemainingHint,
  getBudgetRemainingTone,
  resolveMaterialBudgetRemaining,
} from '../../lib/wms/projectBudget';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import ProjectDialogs from './projectDetail/ProjectDialogs';
import ProjectInfoTab from './projectDetail/ProjectInfoTab';
import ProjectStockTab from './projectDetail/ProjectStockTab';

type DetailTab = 'stock' | 'budget' | 'history' | 'info';

const tabs = [
  { id: 'stock', label: 'Tồn kho' },
  { id: 'budget', label: 'Dự toán' },
  { id: 'history', label: 'Lịch sử phiếu' },
  { id: 'info', label: 'Thông tin' },
];

function parseTabParam(raw: string | null): DetailTab {
  if (raw === 'stock' || raw === 'budget' || raw === 'history' || raw === 'info') {
    return raw;
  }
  return 'stock';
}

export default function ProjectDetailPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const canViewPrices = useCanViewWmsPrices();
  const rawTab = parseTabParam(searchParams.get('tab'));
  const activeTab: DetailTab = !canViewPrices && rawTab === 'budget' ? 'stock' : rawTab;
  const visibleTabs = useMemo(
    () => (canViewPrices ? tabs : tabs.filter(t => t.id !== 'budget')),
    [canViewPrices],
  );
  const handleTabChange = (nextTab: string) => {
    const valid = parseTabParam(nextTab);
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        if (valid === 'stock') next.delete('tab');
        else next.set('tab', valid);
        return next;
      },
      { replace: true },
    );
  };
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: project, isLoading, isError } = useProject(code);
  const inventoryQuery = useProjectInventory(code);
  const ledgerQuery = useProjectLedger(code);
  const costBreakdownQuery = useProjectCostBreakdown(code, canViewPrices);
  const inventory = useMemo(() => inventoryQuery.data ?? [], [inventoryQuery.data]);
  const invLoading = inventoryQuery.isLoading;
  const ledger = useMemo(() => ledgerQuery.data ?? [], [ledgerQuery.data]);

  const { user: authUser, permissions: authPermissions } = useSession();
  const sessionUser = authUser ?? getSessionUser();
  const isAdmin = isSessionAdmin(sessionUser);
  const effectivePermissions = sessionUser?.permissions ?? authPermissions ?? [];
  const canConfigureWarehouse =
    isAdmin
    || effectivePermissions.includes('*')
    || hasPermission(effectivePermissions, 'wms.warehouse_projects.update');
  const goBack = () => navigate('/warehouse/projects');

  const stockWithQty = useMemo(
    () => inventory.filter(
      r => r.actualInventoryQty !== 0
        || r.plannedImportQty !== 0
        || r.plannedExportQty !== 0
        || r.pendingDefectQty !== 0
        || r.minStockQty > 0
        || (r.issuedFromPoQty ?? 0) !== 0
        || (r.issuedFromGeneralQty ?? 0) !== 0,
    ),
    [inventory],
  );
  const belowMinRows = useMemo(
    () => inventory.filter(r => r.minStockQty > 0 && r.actualInventoryQty < r.minStockQty),
    [inventory],
  );
  const actualStockLines = useMemo(() => inventory.filter(r => r.actualInventoryQty > 0), [inventory]);
  const pendingLedgerEntries = useMemo(
    () => ledger.filter(r => r.status === 'draft' || r.status === 'pending'),
    [ledger],
  );
  const pendingStockLines = useMemo(
    () => inventory.filter(r => (r.plannedExportQty ?? 0) > 0 || (r.pendingDefectQty ?? 0) > 0),
    [inventory],
  );
  const totalActualQty = actualStockLines.reduce((s, r) => s + r.actualInventoryQty, 0);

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

  const budgetRemainingTone = project
    ? getBudgetRemainingTone(project.materialBudget, materialBudgetRemaining)
    : 'neutral';
  const budgetRemainingHint = project
    ? getBudgetRemainingHint(project.materialBudget, materialBudgetRemaining)
    : undefined;

  if (isLoading) {
    return (
      <PageShell variant="detail" className="project-detail-page">
        <div className="mb-4 space-y-2">
          <div className="hrm-table-skeleton h-7 w-72 max-w-full" />
          <div className="hrm-table-skeleton h-3.5 w-40 max-w-full" />
        </div>
        <MetricsStrip columns={3} className="mb-4">
          <KpiCard label="Tồn thực tế" tone="primary" loading />
          <KpiCard label="Giá trị đã nhập" tone="success" loading />
          <KpiCard label="Thủ kho phụ trách" tone="neutral" loading />
        </MetricsStrip>
        <SectionCard noPadding>
          <TableShell
            loading
            colSpan={7}
            header={
              <tr>
                <th className="table-header-cell">Mã vật tư</th>
                <th className="table-header-cell">Tên vật tư</th>
                <th className="table-header-cell text-right">Tồn thực tế</th>
                <th className="table-header-cell text-right">Nhập dự kiến</th>
                <th className="table-header-cell text-right">Xuất dự kiến</th>
                <th className="table-header-cell text-right">Tồn dự kiến</th>
                <th className="table-header-cell text-right">Giá trị</th>
              </tr>
            }
          />
        </SectionCard>
      </PageShell>
    );
  }

  if (isError || !project) {
    return (
      <HrmNotFound
        message="Không tìm thấy kho dự án."
        backLabel="Quay lại danh sách kho dự án"
        onBack={goBack}
      />
    );
  }

  const isClosed = project.status === 'Closed';
  const canDeleteEmptyWarehouse =
    isAdmin && (project.stockMaterialCount ?? 0) === 0 && actualStockLines.length === 0 && stockWithQty.length === 0;

  return (
    <PageShell variant="detail" className="project-detail-page">
      <PageHeader
        variant="detail"
        eyebrow="Kho vận & Tồn kho"
        onBack={goBack}
        breadcrumbs={[
          { label: 'Kho vận & Tồn kho', to: '/warehouse/dashboard-warehouse' },
          { label: 'Kho dự án', to: '/warehouse/projects' },
          { label: project.projectCode },
        ]}
        title={project.projectName}
        subtitle={`Kho công trình · Mã kho: ${project.projectCode}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/operations/project-list/${encodeURIComponent(project.projectCode)}`}
              className="btn btn-tonal btn-sm inline-flex items-center gap-1.5"
            >
              <FolderKanban size={14} aria-hidden />
              <span>Hồ sơ Dự án EPC</span>
            </Link>
            {!isClosed ? (
              <>
                {canConfigureWarehouse && (
                  <Button type="button" variant="outlined" size="sm" leftIcon={Pencil} onClick={() => setShowEdit(true)}>
                    Chỉnh sửa
                  </Button>
                )}
                <Link to="/warehouse/import" state={{ projectCode: project.projectCode }} className="btn btn-outlined btn-sm">
                  <PackagePlus size={14} /> Nhập kho
                </Link>
                <Link to="/warehouse/export" state={{ projectCode: project.projectCode }} className="btn btn-outlined btn-sm">
                  <PackageMinus size={14} /> Xuất kho
                </Link>
                <Link to="/warehouse/transfer" state={{ projectCode: project.projectCode }} className="btn btn-outlined btn-sm">
                  <ArrowRightLeft size={14} /> Hoàn trả
                </Link>
                <Button type="button" variant="outlined" size="sm" leftIcon={PackageX} onClick={() => setShowCloseConfirm(true)}>
                  Đóng kho
                </Button>
              </>
            ) : (
              <Badge status="completed" />
            )}
            {canDeleteEmptyWarehouse && (
              <Button type="button" variant="danger" size="sm" leftIcon={Trash2} onClick={() => setShowDeleteConfirm(true)}>
                Xóa kho
              </Button>
            )}
          </div>
        }
      />

      <MetricsStrip columns={canViewPrices ? 4 : 2} className="project-detail-stat-grid">
        <KpiCard label="Tồn thực tế" value={totalActualQty} hint={`${actualStockLines.length} mặt hàng`} icon={Package} tone="primary" />
        {canViewPrices && (
          <KpiCard label="Giá trị đã nhập" value={formatCurrencyFull(approvedImportValue)} hint="Phiếu nhập đã duyệt" icon={CircleDollarSign} tone="success" />
        )}
        {canViewPrices && (
          <KpiCard label="Ngân sách còn lại" value={formatCurrencyFull(materialBudgetRemaining)} hint={budgetRemainingHint} icon={Wallet} tone={budgetRemainingTone} />
        )}
        <KpiCard
          label="Thủ kho phụ trách"
          value={
            (project.warehouseKeepers?.length ?? 0) > 0
              ? project.warehouseKeepers!.map(k => k.displayName).join(', ')
              : !isSystemRoleAccount(project.pmName) ? project.pmName : '—'
          }
          icon={UserRound}
          tone="neutral"
        />
      </MetricsStrip>

      <SectionCard noPadding>
        <div className="erp-filter-toolbar__tabs">
          <TabFilter tabs={visibleTabs} activeTab={activeTab} onChange={handleTabChange} />
        </div>

        {activeTab === 'stock' && code && (
          <ProjectStockTab code={code} stockWithQty={stockWithQty} belowMinRows={belowMinRows} isLoading={invLoading} />
        )}
        {canViewPrices && activeTab === 'budget' && (
          <ProjectBudgetTab
            project={project}
            ledger={ledger}
            onOpenEditBudget={canConfigureWarehouse ? () => setShowEdit(true) : undefined}
          />
        )}
        {activeTab === 'history' && code && <ProjectWarehouseHistoryTab projectCode={code} />}
        {activeTab === 'info' && (
          <ProjectInfoTab
            project={project}
            materialBudgetRemaining={materialBudgetRemaining}
            costBreakdown={costBreakdownQuery.data}
            costBreakdownLoading={costBreakdownQuery.isLoading}
            canViewPrices={canViewPrices}
          />
        )}
      </SectionCard>

      {code && (
        <ProjectDialogs
          code={code}
          project={project}
          showCloseConfirm={showCloseConfirm}
          onCloseConfirmCancel={() => setShowCloseConfirm(false)}
          showDeleteConfirm={showDeleteConfirm}
          onDeleteConfirmCancel={() => setShowDeleteConfirm(false)}
          onDeleted={goBack}
          showEdit={canConfigureWarehouse && showEdit}
          onEditClose={() => setShowEdit(false)}
          pendingLedgerEntries={pendingLedgerEntries}
          pendingStockLines={pendingStockLines}
          actualStockLines={actualStockLines}
          totalActualQty={totalActualQty}
        />
      )}
    </PageShell>
  );
}
