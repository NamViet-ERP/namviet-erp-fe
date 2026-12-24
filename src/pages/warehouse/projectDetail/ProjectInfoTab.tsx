import Badge from '../../../components/ui/Badge';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { projectStatusBadge } from '../../../lib/wms/projectStatusBadge';
import {
  FACTORY_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL_LOWER,
} from '../../../lib/wms/stockTerminology';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import type { ProjectCostBreakdownDto, WarehouseProjectApiDto } from '../../../types/wms';

interface ProjectInfoTabProps {
  project: WarehouseProjectApiDto;
  materialBudgetRemaining: number;
  costBreakdown?: ProjectCostBreakdownDto;
  costBreakdownLoading?: boolean;
  canViewPrices?: boolean;
}

export default function ProjectInfoTab({
  project,
  materialBudgetRemaining,
  costBreakdown,
  costBreakdownLoading = false,
  canViewPrices = true,
}: ProjectInfoTabProps) {
  const budget = costBreakdown?.materialBudget ?? project.materialBudget;
  const remaining = costBreakdown?.remainingBudget ?? materialBudgetRemaining;

  return (
    <div className="p-5 space-y-6 text-sm">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Loại dự án</div>
          <div className="font-semibold">{project.projectType}</div>
        </div>
        <div>
          <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Trạng thái</div>
          <Badge status={projectStatusBadge(project.status)} />
        </div>
        {canViewPrices ? (
          <>
            <div>
              <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Ngân sách vật tư</div>
              <div className="font-semibold tabular-nums">{formatCurrencyFull(budget)}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Ngân sách còn lại</div>
              <div className={`font-semibold tabular-nums ${remaining < 0 ? 'text-[var(--md-error)]' : 'text-[var(--md-success)]'}`}>
                {formatCurrencyFull(remaining)}
              </div>
            </div>
          </>
        ) : null}
        <div>
          <div className="text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1">Ngày kết thúc</div>
          <div className="font-semibold tabular-nums">{formatDateCell(project.endDate ?? undefined)}</div>
        </div>
      </div>

      {canViewPrices ? (
        <div
          className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-4 space-y-3"
          aria-label="Cấu phần chi phí thực tế dự án"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--md-on-surface)] m-0">
              Cấu phần chi phí thực tế dự án
            </h3>
            {costBreakdownLoading ? (
              <span className="text-xs text-[var(--md-on-surface-variant)]">Đang tải số liệu…</span>
            ) : costBreakdown ? (
              <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                Tổng chi phí thực tế:{' '}
                <strong className="text-[var(--md-on-surface)] font-mono">
                  {formatCurrencyFull(costBreakdown.totalActualCost)}
                </strong>
              </span>
            ) : null}
          </div>

          {costBreakdownLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map(idx => (
                <div key={idx} className="hrm-table-skeleton h-16 rounded-lg" />
              ))}
            </div>
          ) : costBreakdown ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3">
                <div className="text-xs text-[var(--md-on-surface-variant)] mb-1">
                  1. Nhập / Xuất thẳng từ NCC
                </div>
                <div className="font-bold tabular-nums text-[var(--md-on-surface)]">
                  {formatCurrencyFull(costBreakdown.directMaterialImportValue)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3">
                <div className="text-xs text-[var(--md-on-surface-variant)] mb-1">
                  2. Cấp từ {FACTORY_WAREHOUSE_LABEL}
                </div>
                <div className="font-bold tabular-nums text-[var(--md-primary)]">
                  {formatCurrencyFull(costBreakdown.factoryIssuedValue)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3">
                <div className="text-xs text-[var(--md-on-surface-variant)] mb-1">
                  3. Hoàn trả về {FACTORY_WAREHOUSE_LABEL}
                </div>
                <div className="font-bold tabular-nums text-[var(--md-success)]">
                  {costBreakdown.factoryReturnedValue > 0
                    ? `-${formatCurrencyFull(costBreakdown.factoryReturnedValue)}`
                    : formatCurrencyFull(0)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3">
                <div className="text-xs text-[var(--md-on-surface-variant)] mb-1">
                  4. Dịch vụ &amp; Chi phí nghiệm thu
                </div>
                <div className="font-bold tabular-nums text-[var(--md-on-surface)]">
                  {formatCurrencyFull(costBreakdown.serviceExpenseValue)}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--md-on-surface-variant)] m-0">
              Chưa có dữ liệu phân tích chi phí dự án.
            </p>
          )}
        </div>
      ) : null}

      <div className="text-sm text-[var(--md-on-surface-variant)] text-pretty leading-relaxed">
        Kho dự án lưu tồn thực tế tại công trình. Vật tư cấp qua phiếu nhập hoặc chuyển từ {GENERAL_WAREHOUSE_LABEL_LOWER} / {FACTORY_WAREHOUSE_LABEL}; tiêu hao qua phiếu xuất;
        phần dư hoàn về {GENERAL_WAREHOUSE_LABEL_LOWER} hoặc {FACTORY_WAREHOUSE_LABEL} qua chuyển kho.
      </div>
    </div>
  );
}
