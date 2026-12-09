import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  HardHat,
  RefreshCw,
  Users,
  Warehouse,
} from 'lucide-react';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import { CSKH_MODULE_ENABLED } from '../../../constants/cskh';
import { cskhProjectPath } from '../../../constants/cskhProject';
import { useCskhOpsWorkspace } from '../../../hooks/cskh/useCskhOpsWorkspace';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { formatPmDisplayName, isSystemRoleAccount } from '../../../lib/projectPersonnel';
import { projectStatusBadge } from '../../../lib/wms/projectStatusBadge';
import type { WarehouseProjectApiDto } from '../../../types/wms';
import { projectStatusLabel } from '../projects/projectFormShared';

interface OperationsProjectOverviewTabProps {
  project: WarehouseProjectApiDto;
}

function severityLabel(severity: string): string {
  if (severity === 'urgent') return 'Khẩn cấp';
  if (severity === 'medium') return 'Trung bình';
  return 'Thấp';
}

export default function OperationsProjectOverviewTab({ project }: OperationsProjectOverviewTabProps) {
  const workspace = useCskhOpsWorkspace(project.projectCode);
  const openBottlenecks = (workspace.ops?.bottlenecks ?? []).filter(b => b.status === 'open');
  const bottlenecksLoading = Boolean(
    workspace.bottlenecksQuery ? workspace.bottlenecksQuery.isLoading : workspace.isLoading,
  );
  const bottlenecksError = Boolean(
    workspace.bottlenecksQuery ? workspace.bottlenecksQuery.isError : workspace.isError,
  );
  const retryBottlenecks = () => {
    void (workspace.bottlenecksQuery?.refetch ? workspace.bottlenecksQuery.refetch() : workspace.refetch());
  };

  const keepers = project.warehouseKeepers ?? [];
  const pmIsMissing = isSystemRoleAccount(project.pmName);
  const pmDisplay = formatPmDisplayName(project.pmName);

  return (
    <div className="p-4 sm:p-5 space-y-6">
      {/* Master EPC contract details */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--md-on-surface)] flex items-center gap-2 m-0">
            <FileText size={18} className="text-[var(--md-primary)]" aria-hidden />
            <span>Thông tin hồ sơ hợp đồng dự án EPC</span>
          </h3>
          <Badge status={projectStatusBadge(project.status)} label={projectStatusLabel(project.status)} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-xl border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-4 text-sm">
          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Mã dự án</div>
            <div className="font-mono font-semibold text-[var(--md-primary)]">{project.projectCode}</div>
          </div>

          <div className="sm:col-span-2">
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Tên dự án</div>
            <div className="font-semibold text-[var(--md-on-surface)]">{project.projectName}</div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 flex items-center gap-1.5">
              <Building2 size={13} aria-hidden />
              <span>Khách hàng / CĐT</span>
            </div>
            <div className="font-medium text-[var(--md-on-surface)]">
              {project.clientName?.trim() || <span className="hrm-empty-cell">Chưa cập nhật</span>}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 flex items-center gap-1.5">
              <HardHat size={13} aria-hidden />
              <span>Quản lý</span>
            </div>
            <div>
              {pmIsMissing ? (
                <Badge status="pending" label={pmDisplay} />
              ) : (
                <span className="font-semibold text-[var(--md-on-surface)]">{pmDisplay}</span>
              )}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 flex items-center gap-1.5">
              <Users size={13} aria-hidden />
              <span>Thành viên ban chỉ huy</span>
            </div>
            <div className="font-medium text-[var(--md-on-surface)]">
              {project.scMembers?.trim() || <span className="hrm-empty-cell">Chưa phân công</span>}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 flex items-center gap-1.5">
              <Warehouse size={13} aria-hidden />
              <span>Thủ kho phụ trách</span>
            </div>
            <div className="font-medium text-[var(--md-on-surface)]">
              {keepers.length > 0
                ? keepers.map(k => k.displayName).join(', ')
                : <span className="hrm-empty-cell">Chưa phân công thủ kho</span>}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 flex items-center gap-1.5">
              <CalendarDays size={13} aria-hidden />
              <span>Ngày bắt đầu</span>
            </div>
            <div className="font-mono font-medium tabular-nums text-[var(--md-on-surface)]">
              {formatDateCell(project.startDate)}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 flex items-center gap-1.5">
              <CalendarDays size={13} aria-hidden />
              <span>Ngày kết thúc</span>
            </div>
            <div className="font-mono font-medium tabular-nums text-[var(--md-on-surface)]">
              {formatDateCell(project.endDate ?? undefined)}
            </div>
          </div>
        </div>
      </div>

      {/* Open bottlenecks summary */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle
              size={18}
              className={openBottlenecks.length > 0 ? 'text-[var(--md-error)]' : 'text-[var(--md-success)]'}
              aria-hidden
            />
            <h3 className="text-base font-semibold text-[var(--md-on-surface)] m-0">
              Điểm nghẽn đang mở
            </h3>
            {!bottlenecksLoading && !bottlenecksError ? (
              <Badge
                status={openBottlenecks.length > 0 ? 'pending' : 'approved'}
                label={openBottlenecks.length > 0 ? `${openBottlenecks.length} điểm nghẽn` : 'Thông suốt'}
              />
            ) : null}
          </div>

          {CSKH_MODULE_ENABLED ? (
            <Link
              to={cskhProjectPath(project.projectCode, 'bottlenecks')}
              className="btn btn-text btn-sm"
            >
              Quản lý điểm nghẽn
            </Link>
          ) : null}
        </div>

        {bottlenecksError ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <span className="text-[var(--md-on-surface-variant)]">
              Không thể tải danh sách điểm nghẽn mở cho dự án này.
            </span>
            <Button type="button" variant="tonal" size="sm" leftIcon={RefreshCw} onClick={retryBottlenecks}>
              Thử lại
            </Button>
          </div>
        ) : bottlenecksLoading ? (
          <div className="space-y-2">
            <div className="hrm-table-skeleton h-12 rounded-lg" />
            <div className="hrm-table-skeleton h-12 rounded-lg" />
          </div>
        ) : openBottlenecks.length === 0 ? (
          <div className="rounded-xl border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-4">
            <EmptyState
              message="Công trường không có điểm nghẽn mở nào."
              icon={CheckCircle2}
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            {openBottlenecks.map(item => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--md-outline-variant02)] bg-[var(--md-surface-container-low)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[var(--md-surface-container-high)] text-[var(--md-primary)]">
                      {item.code}
                    </span>
                    <span className="font-semibold text-sm text-[var(--md-on-surface)]">{item.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        item.severity === 'urgent'
                          ? 'bg-[var(--md-error)] text-[var(--md-on-error)]'
                          : 'bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)]'
                      }`}
                    >
                      {severityLabel(item.severity)}
                    </span>
                  </div>
                  {item.reason ? (
                    <p className="text-xs text-[var(--md-on-surface-variant)] m-0">{item.reason}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--md-on-surface-variant)] shrink-0">
                  {item.pic ? (
                    <span>
                      PIC: <strong className="text-[var(--md-on-surface)]">{item.pic}</strong>
                    </span>
                  ) : null}
                  {item.expectedAt ? (
                    <span className="font-mono tabular-nums">
                      Dự kiến xử lý: <strong className="text-[var(--md-on-surface)]">{formatDateCell(item.expectedAt)}</strong>
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
