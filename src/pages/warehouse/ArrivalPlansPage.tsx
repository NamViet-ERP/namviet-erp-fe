import { useMemo, useState } from 'react';
import { CalendarClock, Check, PackagePlus, Truck } from 'lucide-react';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import KpiCard from '../../components/ui/KpiCard';
import MetricsStrip from '../../components/ui/MetricsStrip';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import Pagination from '../../components/ui/Pagination';
import SectionCard from '../../components/ui/SectionCard';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../constants/pagination';
import { useArrivalPlans } from '../../hooks/useArrivalPlans';
import { formatDateCell } from '../../lib/hrm/formatters';
import { getApiErrorMessage } from '../../lib/apiClient';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { useCanViewWmsPrices } from '../../lib/wms/priceVisibility';
import type { ArrivalPlanLineStatus } from '../../services/arrivalPlansService';
import ArrivalProjectCard from './arrivalPlans/ArrivalProjectCard';

function fmtArrivalQty(n: number) {
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

const DAY_PRESETS = [
  { days: 3, label: '3 ngày tới' },
  { days: 7, label: '7 ngày tới' },
  { days: 14, label: '14 ngày tới' },
  { days: 30, label: '30 ngày tới' },
] as const;

const STATUS_FILTERS: Array<{ value: ArrivalPlanLineStatus | 'all'; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'upcoming', label: 'Sắp về' },
  { value: 'due_today', label: 'Đến hạn' },
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'unscheduled', label: 'Chưa có ngày DK' },
];

export default function ArrivalPlansPage() {
  const canViewPrices = useCanViewWmsPrices();
  const [daysAhead, setDaysAhead] = useState<number | null>(null);
  const [lineStatus, setLineStatus] = useState<ArrivalPlanLineStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [projectPage, setProjectPage] = useState(1);
  const [projectPageSize, setProjectPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);

  const { data, isLoading, isError, error } = useArrivalPlans(daysAhead, {
    lineStatus: lineStatus === 'all' ? undefined : lineStatus,
  });
  const projects = useMemo(() => data?.projects ?? [], [data?.projects]);

  const filtered = useMemo(() => {
    if (!search.trim()) return projects;
    return projects.filter(
      p =>
        matchesVietnameseSearch(search, p.projectCode, p.projectName)
        || p.lines.some(l =>
          matchesVietnameseSearch(search, l.productName, l.planCode, l.poCode, l.pendingReceiptCode),
        ),
    );
  }, [projects, search]);

  const totalLines = filtered.reduce((s, p) => s + p.lineCount, 0);
  const totalQty = filtered.reduce((s, p) => s + p.totalRemainingQty, 0);
  const totalProjectPages = Math.max(1, Math.ceil(filtered.length / projectPageSize));
  const safeProjectPage = Math.min(projectPage, totalProjectPages);
  const pagedProjects = filtered.slice(
    (safeProjectPage - 1) * projectPageSize,
    safeProjectPage * projectPageSize,
  );
  const hasActiveFilters = Boolean(search.trim() || daysAhead !== null || lineStatus !== 'all');
  const activeStatusLabel = STATUS_FILTERS.find(f => f.value === lineStatus)?.label;

  const handleResetFilters = () => {
    setSearch('');
    setDaysAhead(null);
    setLineStatus('all');
    setExpanded(null);
    setProjectPage(1);
  };

  return (
    <PageShell className="arrival-plans-page">
      <PageHeader
        title="Kế hoạch hàng về"
        subtitle="Theo dõi ngày dự kiến trên KHMH: nhập kho hoặc xuất thẳng ra công trường. Không thao tác trên tab này."
      />

      <MetricsStrip columns={3}>
        <KpiCard
          label="Dự án có hàng về"
          value={isLoading ? '—' : filtered.length}
          icon={Truck}
          tone="primary"
        />
        <KpiCard
          label="Dòng chờ nhận"
          value={isLoading ? '—' : totalLines}
          icon={CalendarClock}
          tone="warning"
        />
        <KpiCard
          label="SL còn lại"
          value={isLoading ? '—' : fmtArrivalQty(totalQty)}
          icon={PackagePlus}
          tone="success"
        />
      </MetricsStrip>

      <SectionCard noPadding>
        <FilterToolbar
          className="arrival-plans-toolbar"
          search={search}
          onSearchChange={value => {
            setSearch(value);
            setProjectPage(1);
          }}
          searchPlaceholder="Tìm dự án, mã KHMH, PO, mặt hàng…"
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetFilters}
          filters={
            <div className="arrival-plans-filters">
              <div className="arrival-plans-filter-group">
                <span className="arrival-plans-filter-label">Thời gian:</span>
                <div className="arrival-plans-day-chips" role="group" aria-label="Lọc thời gian">
                  {DAY_PRESETS.map(p => {
                    const isSelected = daysAhead === p.days;
                    return (
                      <button
                        key={p.days}
                        type="button"
                        aria-pressed={isSelected}
                        className={
                          isSelected
                            ? 'arrival-plans-day-chip arrival-plans-day-chip--check is-active'
                            : 'arrival-plans-day-chip arrival-plans-day-chip--check'
                        }
                        onClick={() => {
                          setDaysAhead(prev => (prev === p.days ? null : p.days));
                          setExpanded(null);
                          setProjectPage(1);
                        }}
                      >
                        <span className="arrival-plans-day-chip__box" aria-hidden>
                          {isSelected ? <Check size={12} strokeWidth={3} /> : null}
                        </span>
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="arrival-plans-filter-group">
                <span className="arrival-plans-filter-label">Trạng thái:</span>
                <div className="arrival-plans-day-chips" role="group" aria-label="Lọc trạng thái">
                  {STATUS_FILTERS.map(f => (
                    <button
                      key={f.value}
                      type="button"
                      aria-pressed={lineStatus === f.value}
                      className={
                        lineStatus === f.value
                          ? 'arrival-plans-day-chip is-active'
                          : 'arrival-plans-day-chip'
                      }
                      onClick={() => {
                        setLineStatus(f.value);
                        setExpanded(null);
                        setProjectPage(1);
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          }
        />

        {data && (
          <div className="arrival-plans-window text-sm text-[var(--md-on-surface-variant)] tabular-nums">
            {daysAhead === null ? (
              <span>
                Đang hiển thị toàn bộ kế hoạch hàng về (bao gồm quá hạn và chưa có ngày dự kiến)
              </span>
            ) : (
              <>
                <span>
                  Hôm nay {formatDateCell(data.asOfDate ?? data.windowTo ?? undefined)}
                  {' → '}
                  {daysAhead} ngày tới ({formatDateCell(data.windowTo ?? undefined)})
                </span>
                {(data.overdueLookbackDays ?? 0) > 0 && data.windowFrom ? (
                  <span className="ml-2 opacity-80">
                    · Kèm quá hạn tối đa {data.overdueLookbackDays} ngày
                    (từ {formatDateCell(data.windowFrom)})
                  </span>
                ) : null}
              </>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="arrival-plans-skeleton" aria-hidden>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="arrival-plans-skeleton__row" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState message={getApiErrorMessage(error, 'Không tải được kế hoạch hàng về')} icon={Truck} />
        ) : filtered.length === 0 ? (
          <EmptyState
            message={
              daysAhead === null
                ? lineStatus === 'all'
                  ? 'Không có kế hoạch hàng về nào đang chờ nhận.'
                  : `Không có dòng "${activeStatusLabel}" nào đang chờ nhận.`
                : lineStatus === 'all'
                  ? `Không có hàng về trong ${daysAhead} ngày tới (tính cả quá hạn trong ${data?.overdueLookbackDays ?? 30} ngày gần đây).`
                  : `Không có dòng "${activeStatusLabel}" trong ${daysAhead} ngày tới.`
            }
            icon={CalendarClock}
          />
        ) : (
          <>
            <ul className="arrival-plans-project-list">
              {pagedProjects.map(project => (
                <ArrivalProjectCard
                  key={project.projectCode}
                  project={project}
                  expanded={expanded === project.projectCode}
                  canViewPrices={canViewPrices}
                  onToggle={() =>
                    setExpanded(prev =>
                      prev === project.projectCode ? null : project.projectCode,
                    )
                  }
                />
              ))}
            </ul>
            <Pagination
              embedded
              currentPage={safeProjectPage}
              totalPages={totalProjectPages}
              pageSize={projectPageSize}
              totalItems={filtered.length}
              itemLabel="dự án"
              onPageChange={setProjectPage}
              onPageSizeChange={(size: ListPageSize) => {
                setProjectPageSize(size);
                setProjectPage(1);
              }}
            />
          </>
        )}
      </SectionCard>
    </PageShell>
  );
}
