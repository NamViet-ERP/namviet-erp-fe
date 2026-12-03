import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileWarning, RefreshCw } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import TableShell from '../../components/ui/TableShell';
import { showToast } from '../../components/ui/Toast';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../constants/pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { getInteractiveRowProps } from '../../lib/a11y/interactiveRow';
import { getApiErrorMessage } from '../../lib/apiClient';
import { showApiErrorToast } from '../../lib/apiErrorToast';
import { formatDateTimeVi } from '../../lib/format/dates';
import {
  adminErrorLogsService,
  type AdminErrorLogItem,
  type AdminErrorLogListParams,
} from '../../services/adminErrorLogsService';
import { queryKeys } from '../../services/queryKeys';
import type { TabItem } from '../../types';

type ErrorLogTab = 'all' | 'unresolved' | 'resolved';

function formatApiEndpoint(row: Pick<AdminErrorLogItem, 'httpMethod' | 'path' | 'httpStatus'>): string {
  const method = row.httpMethod?.trim();
  const path = row.path?.trim();
  const status = row.httpStatus != null ? `[${row.httpStatus}]` : '';
  const combined = [status, method, path].filter(Boolean).join(' ');
  return combined || '—';
}

function formatActor(row: Pick<AdminErrorLogItem, 'userName' | 'userEmail'>): string {
  const name = row.userName?.trim();
  const email = row.userEmail?.trim();
  if (name && email && name !== email) return `${name} (${email})`;
  return name || email || 'Hệ thống / Ẩn danh';
}

export default function AdminErrorLogsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<ErrorLogTab>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);
  const [selectedRow, setSelectedRow] = useState<AdminErrorLogItem | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  const debouncedSearch = useDebounce(search, 350);

  const listParams = useMemo<AdminErrorLogListParams>(
    () => ({
      page,
      pageSize,
      search: debouncedSearch.trim() || undefined,
      isResolved:
        activeTab === 'all'
          ? undefined
          : activeTab === 'resolved',
    }),
    [page, pageSize, debouncedSearch, activeTab],
  );

  const listQuery = useQuery({
    queryKey: queryKeys.adminErrorLogs.list(listParams),
    queryFn: () => adminErrorLogsService.list(listParams),
    placeholderData: prev => prev,
  });

  const detailQuery = useQuery({
    queryKey: queryKeys.adminErrorLogs.detail(selectedRow?.id ?? ''),
    queryFn: () => adminErrorLogsService.getById(selectedRow!.id),
    enabled: selectedRow !== null,
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, note }: { id: number | string; note: string }) =>
      adminErrorLogsService.resolve(id, { resolutionNote: note }),
    onSuccess: updated => {
      setSelectedRow(updated);
      queryClient.setQueryData(queryKeys.adminErrorLogs.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminErrorLogs.all });
      showToast('success', `Đã đánh dấu xử lý lỗi ${updated.traceId}.`);
    },
    onError: err => {
      showApiErrorToast(err, 'Không thể cập nhật trạng thái xử lý lỗi.');
    },
  });

  const rows = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, listQuery.data?.totalPages ?? 1);
  const displayPage = Math.min(page, totalPages);
  const summary = listQuery.data?.summary;

  const tabs: TabItem[] = [
    { id: 'all', label: 'Tất cả', count: summary?.total },
    { id: 'unresolved', label: 'Chưa xử lý', count: summary?.unresolved },
    { id: 'resolved', label: 'Đã xử lý', count: summary?.resolved },
  ];

  const hasFilters = Boolean(search.trim() || activeTab !== 'all');

  const openDetail = (row: AdminErrorLogItem) => {
    setSelectedRow(row);
    setResolutionNote(row.resolutionNote ?? '');
  };

  const closeDetail = () => {
    setSelectedRow(null);
    setResolutionNote('');
  };

  const detailRecord = detailQuery.data ?? selectedRow;

  const handleResolveSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!detailRecord || detailRecord.isResolved) return;
    resolveMutation.mutate({ id: detailRecord.id, note: resolutionNote });
  };

  const emptyMessage = listQuery.isError
    ? getApiErrorMessage(listQuery.error, 'Không tải được nhật ký lỗi hệ thống.')
    : hasFilters
      ? 'Không có nhật ký lỗi phù hợp bộ lọc.'
      : 'Chưa ghi nhận lỗi hệ thống nào.';

  const pagination =
    totalCount > 0 && !listQuery.isPending
      ? {
          embedded: true,
          itemLabel: 'bản ghi lỗi',
          currentPage: displayPage,
          totalPages,
          pageSize,
          totalItems: totalCount,
          onPageChange: setPage,
          onPageSizeChange: (nextSize: ListPageSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
        }
      : undefined;

  return (
    <PageShell variant="list" className="hrm-page admin-error-logs-page">
      <PageHeader
        eyebrow="Hệ thống"
        title="Nhật ký lỗi hệ thống"
        subtitle="Tra cứu mã lỗi, traceId và theo dõi xử lý sự cố phát sinh từ API."
        actions={
          <Button
            type="button"
            variant="outlined"
            leftIcon={RefreshCw}
            loading={listQuery.isFetching}
            onClick={() => void listQuery.refetch()}
          >
            Làm mới
          </Button>
        }
      />

      <SectionCard noPadding>
        <FilterToolbar
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={next => {
            setActiveTab(next as ErrorLogTab);
            setPage(1);
          }}
          search={search}
          onSearchChange={val => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Tìm mã tra cứu ERR-..., mã lỗi, đường dẫn, người dùng..."
          onRefresh={() => void listQuery.refetch()}
          hasActiveFilters={hasFilters}
          onReset={() => {
            setActiveTab('all');
            setSearch('');
            setPage(1);
          }}
        />

        <TableShell
          stickyPageHeader
          flushTop
          colSpan={7}
          loading={listQuery.isPending}
          isEmpty={listQuery.isError || rows.length === 0}
          emptyMessage={emptyMessage}
          emptyIcon={FileWarning}
          pagination={pagination}
          header={
            <tr>
              <th className="table-header-cell whitespace-nowrap">Thời gian</th>
              <th className="table-header-cell whitespace-nowrap">Mã tra cứu (TraceId)</th>
              <th className="table-header-cell whitespace-nowrap">Mã lỗi</th>
              <th className="table-header-cell">Đường dẫn API</th>
              <th className="table-header-cell">Người dùng</th>
              <th className="table-header-cell">Thông báo</th>
              <th className="table-header-cell whitespace-nowrap">Trạng thái</th>
            </tr>
          }
        >
          {rows.map(row => (
            <tr
              key={String(row.id)}
              className="table-row hrm-table-row--interactive"
              onClick={() => openDetail(row)}
              {...getInteractiveRowProps(() => openDetail(row), `Xem chi tiết lỗi ${row.traceId}`)}
              title="Xem chi tiết lỗi"
            >
              <td className="table-cell whitespace-nowrap tabular-nums">
                {formatDateTimeVi(row.createdAt) ?? row.createdAt}
              </td>
              <td className="table-cell whitespace-nowrap">
                <span className="admin-error-logs-trace-pill">{row.traceId}</span>
              </td>
              <td className="table-cell whitespace-nowrap">
                {row.errorCode ? (
                  <code className="admin-error-logs-code-pill">{row.errorCode}</code>
                ) : (
                  <span className="admin-users-empty">—</span>
                )}
              </td>
              <td className="table-cell">
                <div className="admin-error-logs-path" title={formatApiEndpoint(row)}>
                  {formatApiEndpoint(row)}
                </div>
              </td>
              <td className="table-cell">{formatActor(row)}</td>
              <td className="table-cell">
                <div className="admin-error-logs-message" title={row.userMessage}>
                  {row.userMessage || '—'}
                </div>
              </td>
              <td className="table-cell whitespace-nowrap">
                <Badge
                  status={row.isResolved ? 'approved' : 'pending'}
                  label={row.isResolved ? 'Đã xử lý' : 'Chưa xử lý'}
                />
              </td>
            </tr>
          ))}
        </TableShell>
      </SectionCard>

      <Modal
        isOpen={selectedRow !== null}
        onClose={closeDetail}
        size="lg"
        title="Chi tiết nhật ký lỗi"
        titleAdornment={
          detailRecord ? (
            <Badge
              status={detailRecord.isResolved ? 'approved' : 'pending'}
              label={detailRecord.isResolved ? 'Đã xử lý' : 'Chưa xử lý'}
            />
          ) : null
        }
        subtitle={detailRecord?.traceId}
        footer={
          <div className="md-dialog__footer-actions">
            <Button type="button" variant="outlined" onClick={closeDetail}>
              Đóng
            </Button>
          </div>
        }
      >
        {detailQuery.isError && !detailRecord ? (
          <EmptyState
            icon={FileWarning}
            message={getApiErrorMessage(detailQuery.error, 'Không tải được chi tiết nhật ký lỗi.')}
          />
        ) : detailRecord ? (
          <div className="admin-error-logs-detail">
            <div className="md-detail-grid">
              <div>
                <div className="md-detail-field__label">Mã tra cứu</div>
                <div className="md-detail-field__value admin-error-logs-mono">{detailRecord.traceId}</div>
              </div>
              <div>
                <div className="md-detail-field__label">Mã lỗi</div>
                <div className="md-detail-field__value admin-error-logs-mono">
                  {detailRecord.errorCode || '—'}
                </div>
              </div>
              <div>
                <div className="md-detail-field__label">Thời gian</div>
                <div className="md-detail-field__value tabular-nums">
                  {formatDateTimeVi(detailRecord.createdAt) ?? detailRecord.createdAt}
                </div>
              </div>
              <div>
                <div className="md-detail-field__label">Người dùng</div>
                <div className="md-detail-field__value">{formatActor(detailRecord)}</div>
              </div>
              <div className="md-detail-field--wide">
                <div className="md-detail-field__label">Đường dẫn API</div>
                <div className="md-detail-field__value admin-error-logs-mono">
                  {formatApiEndpoint(detailRecord)}
                  {detailRecord.queryString ? detailRecord.queryString : ''}
                </div>
              </div>
            </div>

            <div className="admin-error-logs-block">
              <span className="admin-error-logs-block__label">Thông báo người dùng (userMessage)</span>
              <div className="admin-error-logs-block__surface">{detailRecord.userMessage || '—'}</div>
            </div>

            {detailRecord.technicalDetail && (
              <div className="admin-error-logs-block">
                <span className="admin-error-logs-block__label">Chi tiết kỹ thuật (technicalDetail)</span>
                <div className="admin-error-logs-block__surface admin-error-logs-mono">
                  {detailRecord.technicalDetail}
                </div>
              </div>
            )}

            {detailRecord.constraintName && (
              <div className="admin-error-logs-block">
                <span className="admin-error-logs-block__label">Ràng buộc CSDL (constraintName)</span>
                <div className="admin-error-logs-block__surface admin-error-logs-mono">
                  {detailRecord.constraintName}
                </div>
              </div>
            )}

            {detailRecord.stackTrace && (
              <div className="admin-error-logs-block">
                <span className="admin-error-logs-block__label">Stack Trace</span>
                <pre className="admin-error-logs-stack">{detailRecord.stackTrace}</pre>
              </div>
            )}

            {detailRecord.isResolved ? (
              <div className="admin-error-logs-block">
                <span className="admin-error-logs-block__label">Ghi chú xử lý (resolutionNote)</span>
                <div className="admin-error-logs-block__surface">
                  <div>{detailRecord.resolutionNote?.trim() || 'Đã xác nhận xử lý.'}</div>
                  {(detailRecord.resolvedByName || detailRecord.resolvedAt) && (
                    <div className="admin-users-empty mt-1">
                      Xử lý bởi {detailRecord.resolvedByName || 'Admin'}
                      {detailRecord.resolvedAt
                        ? ` · ${formatDateTimeVi(detailRecord.resolvedAt) ?? detailRecord.resolvedAt}`
                        : ''}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleResolveSubmit} className="admin-error-logs-resolve-form">
                <label htmlFor="error-log-resolution-note" className="form-label">
                  Ghi chú xử lý
                </label>
                <textarea
                  id="error-log-resolution-note"
                  rows={3}
                  value={resolutionNote}
                  onChange={e => setResolutionNote(e.target.value)}
                  placeholder="Nhập nguyên nhân gốc rễ hoặc cách đã khắc phục..."
                  className="form-input"
                  disabled={resolveMutation.isPending}
                />
                <div className="admin-error-logs-resolve-actions">
                  <Button
                    type="submit"
                    variant="filled"
                    leftIcon={CheckCircle2}
                    loading={resolveMutation.isPending}
                  >
                    Đánh dấu đã xử lý
                  </Button>
                </div>
              </form>
            )}
          </div>
        ) : null}
      </Modal>
    </PageShell>
  );
}
