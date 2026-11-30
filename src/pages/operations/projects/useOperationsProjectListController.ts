import { useMemo, useState } from 'react';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../../constants/pagination';
import { useDebounce } from '../../../hooks/useDebounce';
import { useProjects } from '../../../hooks/useProjects';
import {
  projectStatusLabel,
  useOperationsProjectFormModal,
  type ProjectFormState,
} from './projectFormShared';

export type { ProjectFormState };
export { projectStatusLabel };

export type ProjectStatusFilter = 'all' | 'Active' | 'Transferring' | 'Closed';

export const PROJECT_STATUS_FILTERS: { id: ProjectStatusFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'Active', label: 'Đang triển khai' },
  { id: 'Transferring', label: 'Đang chuyển giao' },
  { id: 'Closed', label: 'Đã đóng' },
];

export function useOperationsProjectListController() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);

  const formModal = useOperationsProjectFormModal();
  const debouncedSearch = useDebounce(search, 350);

  const summaryQuery = useProjects({ page: 1, pageSize: 200 }, { staleTime: 60_000 });
  const summaryData = summaryQuery.data;
  const needsFallbackCounts = (summaryData?.totalCount ?? 0) > 200;

  const canShareSummaryForList =
    !debouncedSearch.trim() && statusFilter === 'all' && page === 1 && pageSize <= 200;

  const listQuery = useProjects(
    {
      page,
      pageSize,
      search: debouncedSearch.trim() || undefined,
      status: statusFilter === 'all' ? undefined : statusFilter,
    },
    { enabled: !canShareSummaryForList },
  );

  const fallbackActive = useProjects(
    { page: 1, pageSize: 1, status: 'Active' },
    { enabled: needsFallbackCounts, staleTime: 60_000 },
  );
  const fallbackTransferring = useProjects(
    { page: 1, pageSize: 1, status: 'Transferring' },
    { enabled: needsFallbackCounts, staleTime: 60_000 },
  );
  const fallbackClosed = useProjects(
    { page: 1, pageSize: 1, status: 'Closed' },
    { enabled: needsFallbackCounts, staleTime: 60_000 },
  );

  const items = useMemo(() => {
    if (canShareSummaryForList) {
      return (summaryData?.items ?? []).slice(0, pageSize);
    }
    return listQuery.data?.items ?? [];
  }, [canShareSummaryForList, summaryData?.items, pageSize, listQuery.data?.items]);

  const totalCount = canShareSummaryForList
    ? (summaryData?.totalCount ?? 0)
    : (listQuery.data?.totalCount ?? 0);

  const totalPages = canShareSummaryForList
    ? Math.max(1, Math.ceil((summaryData?.totalCount ?? 0) / pageSize))
    : (listQuery.data?.totalPages ?? 1);

  const isLoading = canShareSummaryForList ? summaryQuery.isLoading : listQuery.isLoading;
  const hasFilters = Boolean(search.trim() || statusFilter !== 'all');

  const stats = useMemo(() => {
    if (!summaryData) {
      return {
        all: undefined,
        active: undefined,
        transferring: undefined,
        closed: undefined,
      };
    }
    if (needsFallbackCounts) {
      return {
        all: summaryData.totalCount,
        active: fallbackActive.data?.totalCount,
        transferring: fallbackTransferring.data?.totalCount,
        closed: fallbackClosed.data?.totalCount,
      };
    }
    const summaryItems = summaryData.items ?? [];
    return {
      all: summaryData.totalCount,
      active: summaryItems.filter(p => p.status === 'Active').length,
      transferring: summaryItems.filter(p => p.status === 'Transferring').length,
      closed: summaryItems.filter(p => p.status === 'Closed').length,
    };
  }, [
    summaryData,
    needsFallbackCounts,
    fallbackActive.data?.totalCount,
    fallbackTransferring.data?.totalCount,
    fallbackClosed.data?.totalCount,
  ]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleStatusFilterChange = (nextStatus: ProjectStatusFilter) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handlePageSizeChange = (size: ListPageSize) => {
    setPageSize(size);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  const openCreate = () => {
    formModal.openCreate(items.map(p => p.projectCode));
  };

  return {
    search,
    statusFilter,
    page,
    pageSize,
    showForm: formModal.showForm,
    editing: formModal.editing,
    form: formModal.form,
    errors: formModal.errors,
    codeHint: formModal.codeHint,
    items,
    totalCount,
    totalPages,
    isLoading,
    hasFilters,
    pending: formModal.pending,
    stats,
    setPage,
    setShowForm: formModal.setShowForm,
    setForm: formModal.setForm,
    handleSearchChange,
    handleStatusFilterChange,
    handlePageSizeChange,
    resetFilters,
    openCreate,
    openEdit: formModal.openEdit,
    handleSave: formModal.handleSave,
  };
}
