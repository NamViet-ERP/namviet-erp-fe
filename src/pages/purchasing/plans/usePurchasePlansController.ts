import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { showToast } from '../../../components/ui/Toast';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../../constants/pagination';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { usePermission } from '../../../hooks/usePermission';
import {
  useApprovePurchasePlanL1,
  useApprovePurchasePlanL2,
  useDeletePurchasePlan,
  usePurchasePlans,
  useRejectPurchasePlan,
  useRemakePurchasePlan,
  useSubmitPurchasePlan,
  useUnapprovePurchasePlan,
  useUpdatePurchasePlan,
} from '../../../hooks/usePurchasePlans';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import type { PurchasePlanKind, PurchaseTargetScope } from '../../../types/api/purchasingApi';

const VALID_PLAN_TABS = new Set(['all', 'draft', 'pending_l1', 'pending_l2', 'approved', 'rejected', 'closed', 'superseded']);

function parsePlanStatusTab(raw: string | null): string {
  return raw && VALID_PLAN_TABS.has(raw) ? raw : 'all';
}

export function usePurchasePlansController(
  kind: PurchasePlanKind,
  targetScope: PurchaseTargetScope = 'project',
) {
  const isAdhoc = kind === 'adhoc';
  const isFactory = targetScope === 'factory';
  const title = isFactory
    ? (isAdhoc ? 'Phát sinh Kho vật tư phụ' : 'KHMH Kho vật tư phụ')
    : (isAdhoc ? 'Mua hàng phát sinh' : 'Kế hoạch mua hàng');
  const codeLabel = isAdhoc ? 'Mã phiếu' : 'Mã KHMH';
  const detailBase = isAdhoc ? '/purchasing/adhoc' : '/purchasing/plans';

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parsePlanStatusTab(searchParams.get('status') ?? searchParams.get('tab'));
  const setActiveTab = useCallback((nextTab: string) => {
    const valid = parsePlanStatusTab(nextTab);
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        next.delete('tab');
        if (valid === 'all') next.delete('status');
        else next.set('status', valid);
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);
  const { has, hasAny } = usePermission();
  const isAdmin = useIsAdmin();
  const canUpdate = isFactory
    ? hasAny(['purchasing.factory.update', 'purchasing.plans.update'])
    : has('purchasing.plans.update');
  const canSubmit = isFactory
    ? hasAny(['purchasing.factory.update', 'purchasing.plans.submit'])
    : has('purchasing.plans.submit');
  const canApproveL1 = has('purchasing.plans.approve_l1');
  const canApproveL2 = has('purchasing.plans.approve_l2');
  const canReject = has('purchasing.plans.reject');
  const canRemake = has('purchasing.plans.remake');

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE);
  const [createOpen, setCreateOpen] = useState(false);
  const [editCode, setEditCode] = useState<string | null>(null);
  const [deleteCode, setDeleteCode] = useState<string | null>(null);
  const [closeCode, setCloseCode] = useState<string | null>(null);
  const [unapproveCode, setUnapproveCode] = useState<string | null>(null);
  const [rejectCode, setRejectCode] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showVariance, setShowVariance] = useState(false);
  const [showAllRevisions, setShowAllRevisions] = useState(false);

  const deleteMutation = useDeletePurchasePlan();
  const updateMutation = useUpdatePurchasePlan();
  const submitMutation = useSubmitPurchasePlan();
  const approveL1Mutation = useApprovePurchasePlanL1();
  const approveL2Mutation = useApprovePurchasePlanL2();
  const unapproveMutation = useUnapprovePurchasePlan();
  const rejectMutation = useRejectPurchasePlan();
  const remakeMutation = useRemakePurchasePlan();

  const status = activeTab === 'all' ? '' : activeTab;

  const listParams = useMemo(() => ({
    page,
    pageSize,
    status: status || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    search: search.trim() || undefined,
    kind,
    targetScope,
    groupByRoot: activeTab === 'all' && !showAllRevisions ? true : undefined,
  }), [page, pageSize, status, dateFrom, dateTo, search, kind, targetScope, activeTab, showAllRevisions]);

  const { data, isLoading, isError, error } = usePurchasePlans(listParams);
  const statsBase = useMemo(() => ({ page: 1, pageSize: 1, kind, targetScope }), [kind, targetScope]);
  const { data: statsAll } = usePurchasePlans({ ...statsBase, groupByRoot: true });
  const { data: statsDraft } = usePurchasePlans({ ...statsBase, status: 'draft' });
  const { data: statsPendingL1 } = usePurchasePlans({ ...statsBase, status: 'pending_l1' });
  const { data: statsPendingL2 } = usePurchasePlans({ ...statsBase, status: 'pending_l2' });
  const { data: statsApproved } = usePurchasePlans({ ...statsBase, status: 'approved' });

  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const pendingCount = (statsPendingL1?.totalCount ?? 0) + (statsPendingL2?.totalCount ?? 0);
  const hasFilters = Boolean(status || dateFrom || dateTo || search.trim());

  const emptyMessage = useMemo(() => {
    if (hasFilters) return `Không tìm thấy ${title.toLowerCase()} khớp bộ lọc hiện tại.`;
    return isAdhoc
      ? 'Chưa có phiếu mua hàng phát sinh. Tạo phiếu mới theo dự án.'
      : 'Chưa có kế hoạch mua hàng. Tạo KHMH mới hoặc import Excel.';
  }, [hasFilters, isAdhoc, title]);

  const resetFilters = () => {
    setActiveTab('all');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setShowAllRevisions(false);
    setPage(1);
  };

  const navigateDetail = (code: string) => {
    navigate(`${detailBase}/${encodeURIComponent(code)}`);
  };

  const navigatePendingRevision = (code: string, revisionId: number) => {
    navigate(`${detailBase}/${encodeURIComponent(code)}?revisionId=${revisionId}`);
  };

  const setPlanStatus = async (code: string, next: 'approved' | 'closed') => {
    setCloseCode(null);
    try {
      await updateMutation.mutateAsync({ code, body: { status: next } });
      showToast('success', next === 'approved' ? `Đã mở lại ${code}.` : `Đã đóng ${code}.`);
    } catch (err) {
      showApiErrorToast(err, 'Không đổi được trạng thái.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteCode) return;
    const targetCode = deleteCode;
    setDeleteCode(null);
    try {
      await deleteMutation.mutateAsync(targetCode);
      showToast('success', `Đã xóa ${targetCode}.`);
    } catch (err) {
      showApiErrorToast(err, 'Không xóa được phiếu.');
    }
  };

  const confirmUnapprove = async () => {
    if (!unapproveCode) return;
    const targetCode = unapproveCode;
    setUnapproveCode(null);
    try {
      await unapproveMutation.mutateAsync(targetCode);
      showToast('success', `Đã hủy duyệt ${targetCode}.`);
    } catch (err) {
      showApiErrorToast(err, `Không hủy duyệt được ${targetCode}.`);
    }
  };

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      showToast('success', label);
    } catch (err) {
      showApiErrorToast(err, 'Thao tác thất bại.');
    }
  };

  const confirmReject = () => {
    if (!rejectCode) return;
    const targetCode = rejectCode;
    const reason = rejectReason.trim() || undefined;
    setRejectCode(null);
    setRejectReason('');
    void runAction(`Đã từ chối ${targetCode}.`, () =>
      rejectMutation.mutateAsync({
        code: targetCode,
        reason,
      }),
    );
  };

  const handleRemake = async (code: string) => {
    try {
      const created = await remakeMutation.mutateAsync(code);
      showToast('success', `Đã lập phiếu nháp ${created.code}.`);
      navigateDetail(created.code);
    } catch (err) {
      showApiErrorToast(err, 'Không lập được phiếu mới.');
    }
  };

  const errorMessage = isError
    ? getApiErrorMessage(error, `Không tải được danh sách ${title.toLowerCase()}.`)
    : null;

  const pagination =
    items.length > 0 && !isLoading && !isError
      ? {
          embedded: true,
          itemLabel: isAdhoc ? 'phiếu' : 'KHMH',
          currentPage: page,
          totalPages,
          onPageChange: setPage,
          pageSize,
          onPageSizeChange: (s: ListPageSize) => { setPageSize(s); setPage(1); },
          totalItems: totalCount,
        }
      : undefined;

  return {
    isAdhoc,
    title,
    codeLabel,
    detailBase,
    canUpdate,
    canSubmit,
    canApproveL1,
    canApproveL2,
    canReject,
    canRemake,
    isAdmin,
    activeTab,
    setActiveTab,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    search,
    setSearch,
    page,
    setPage,
    pageSize,
    setPageSize,
    createOpen,
    setCreateOpen,
    editCode,
    setEditCode,
    deleteCode,
    setDeleteCode,
    closeCode,
    setCloseCode,
    unapproveCode,
    setUnapproveCode,
    rejectCode,
    setRejectCode,
    rejectReason,
    setRejectReason,
    showVariance,
    setShowVariance,
    showAllRevisions,
    setShowAllRevisions,
    deleteMutation,
    updateMutation,
    submitMutation,
    approveL1Mutation,
    approveL2Mutation,
    unapproveMutation,
    rejectMutation,
    items,
    totalCount,
    totalPages,
    isLoading,
    errorMessage,
    pagination,
    statsAll,
    statsDraft,
    statsApproved,
    pendingCount,
    hasFilters,
    emptyMessage,
    resetFilters,
    navigateDetail,
    navigatePendingRevision,
    setPlanStatus,
    confirmDelete,
    confirmUnapprove,
    confirmReject,
    runAction,
    handleRemake,
  };
}
