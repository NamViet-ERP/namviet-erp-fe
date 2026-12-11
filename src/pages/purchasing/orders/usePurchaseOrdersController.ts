import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Send, Undo2, XCircle } from 'lucide-react';
import { showToast } from '../../../components/ui/Toast';
import { DEFAULT_LIST_PAGE_SIZE, type ListPageSize } from '../../../constants/pagination';
import { useDebounce } from '../../../hooks/useDebounce';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { usePermission } from '../../../hooks/usePermission';
import { useProjects } from '../../../hooks/useProjects';
import {
  useApprovePurchaseOrderL1,
  useApprovePurchaseOrderL2,
  usePlacePurchaseOrder,
  usePurchaseOrders,
  useRejectPurchaseOrder,
  useSubmitPurchaseOrder,
  useUnapprovePurchaseOrder,
} from '../../../hooks/usePurchaseOrders';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import {
  clearPersistedFilter,
  readPersistedFilter,
  writePersistedFilter,
} from '../../../lib/persistedFilterStorage';
import type { DropdownItem } from '../../../types';
import type { PurchaseOrderApiDto, PurchaseTargetScope } from '../../../types/api/purchasingApi';

interface PurchaseOrdersPersistedFilters {
  supplierName: string;
  planCode: string;
  projectCode: string;
  approvalStatus: string;
  orderPlacementStatus: string;
  deliveryStatus: string;
  paymentStatus: string;
  paymentWarning: string;
  page: number;
  pageSize: ListPageSize;
}

export function usePurchaseOrdersController(targetScope: PurchaseTargetScope = 'project') {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') ?? searchParams.get('supplier') ?? '';
  const storageKey = `purchasing.orders.filters.${targetScope}.v1`;
  const initialPersisted = readPersistedFilter<PurchaseOrdersPersistedFilters>(storageKey);

  const [page, setPage] = useState(
    urlSearch ? 1 : (typeof initialPersisted?.page === 'number' && initialPersisted.page >= 1 ? initialPersisted.page : 1),
  );
  const [pageSize, setPageSize] = useState<ListPageSize>(
    (initialPersisted?.pageSize as ListPageSize | undefined) ?? DEFAULT_LIST_PAGE_SIZE,
  );
  const [supplierName, setSupplierName] = useState(urlSearch || initialPersisted?.supplierName || '');
  const prevUrlSearchRef = useRef(urlSearch);

  useEffect(() => {
    if (urlSearch !== prevUrlSearchRef.current) {
      prevUrlSearchRef.current = urlSearch;
      if (urlSearch) {
        setSupplierName(urlSearch);
        setPage(1);
      }
    }
  }, [urlSearch]);

  const [planCode, setPlanCode] = useState(initialPersisted?.planCode ?? '');
  const [projectCode, setProjectCode] = useState(initialPersisted?.projectCode ?? '');
  const [approvalStatus, setApprovalStatus] = useState(initialPersisted?.approvalStatus ?? '');
  const [orderPlacementStatus, setOrderPlacementStatus] = useState(initialPersisted?.orderPlacementStatus ?? '');
  const [deliveryStatus, setDeliveryStatus] = useState(initialPersisted?.deliveryStatus ?? '');
  const [paymentStatus, setPaymentStatus] = useState(initialPersisted?.paymentStatus ?? '');
  const [paymentWarning, setPaymentWarning] = useState(initialPersisted?.paymentWarning ?? '');

  useEffect(() => {
    const isDefault = !supplierName
      && !planCode
      && !projectCode
      && !approvalStatus
      && !orderPlacementStatus
      && !deliveryStatus
      && !paymentStatus
      && !paymentWarning
      && page === 1
      && pageSize === DEFAULT_LIST_PAGE_SIZE;
    if (isDefault) {
      clearPersistedFilter(storageKey);
      return;
    }
    writePersistedFilter<PurchaseOrdersPersistedFilters>(storageKey, {
      supplierName,
      planCode,
      projectCode,
      approvalStatus,
      orderPlacementStatus,
      deliveryStatus,
      paymentStatus,
      paymentWarning,
      page,
      pageSize,
    });
  }, [
    storageKey,
    supplierName,
    planCode,
    projectCode,
    approvalStatus,
    orderPlacementStatus,
    deliveryStatus,
    paymentStatus,
    paymentWarning,
    page,
    pageSize,
  ]);

  const submitMutation = useSubmitPurchaseOrder();
  const approveL1Mutation = useApprovePurchaseOrderL1();
  const approveL2Mutation = useApprovePurchaseOrderL2();
  const rejectMutation = useRejectPurchaseOrder();
  const unapproveMutation = useUnapprovePurchaseOrder();
  const placeMutation = usePlacePurchaseOrder();
  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canSubmit = has('purchasing.orders.submit');
  const canApproveL1 = has('purchasing.orders.approve_l1');
  const canApproveL2 = has('purchasing.orders.approve_l2');
  const canReject = has('purchasing.orders.reject');
  const canUnapprove = has('purchasing.orders.unapprove');
  const canPlace = has('purchasing.orders.place');
  const [unapproveTarget, setUnapproveTarget] = useState<PurchaseOrderApiDto | null>(null);
  const [rejectCode, setRejectCode] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const { data: projectsPage } = useProjects({ page: 1, pageSize: 200, status: 'Active' });
  const projects = useMemo(() => projectsPage?.items ?? [], [projectsPage?.items]);
  const selectedProject = useMemo(
    () => projects.find(p => p.projectCode === projectCode),
    [projects, projectCode],
  );
  const projectBudgetRemaining = selectedProject
    ? (selectedProject.materialBudgetRemaining
      ?? (selectedProject.materialBudget - (selectedProject.approvedImportValue ?? 0)))
    : 0;

  const debouncedSupplierName = useDebounce(supplierName, 350);
  const debouncedPlanCode = useDebounce(planCode, 350);

  const listParams = useMemo(() => ({
    page,
    pageSize,
    search: debouncedSupplierName.trim() || undefined,
    planCode: debouncedPlanCode.trim() || undefined,
    projectCode: projectCode.trim() || undefined,
    approvalStatus: approvalStatus || undefined,
    orderPlacementStatus: orderPlacementStatus || undefined,
    deliveryStatus: deliveryStatus || undefined,
    paymentStatus: paymentStatus || undefined,
    paymentWarning: paymentWarning === '' ? undefined : paymentWarning === 'true',
    targetScope,
  }), [
    page, pageSize, debouncedSupplierName, debouncedPlanCode, projectCode,
    approvalStatus, orderPlacementStatus, deliveryStatus, paymentStatus, paymentWarning, targetScope,
  ]);

  const { data, isLoading, isError, error } = usePurchaseOrders(listParams);
  const items = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);

  const handleSubmit = async (code: string) => {
    try {
      await submitMutation.mutateAsync(code);
      showToast('success', `Đã gửi duyệt ${code}.`);
    } catch (err) {
      showApiErrorToast(err, `Không gửi duyệt được ${code}`);
    }
  };

  const handleApproveL1 = async (code: string) => {
    try {
      await approveL1Mutation.mutateAsync(code);
      showToast('success', `Đã duyệt cấp 1 cho ${code}.`);
    } catch (err) {
      showApiErrorToast(err, `Không duyệt cấp 1 được ${code}`);
    }
  };

  const handleApproveL2 = async (code: string) => {
    try {
      await approveL2Mutation.mutateAsync(code);
      showToast('success', `Đã duyệt cấp 2 cho ${code}.`);
    } catch (err) {
      showApiErrorToast(err, `Không duyệt cấp 2 được ${code}`);
    }
  };

  const requestReject = (code: string) => {
    setRejectCode(code);
    setRejectReason('');
  };

  const confirmReject = async () => {
    if (!rejectCode) return;
    try {
      await rejectMutation.mutateAsync({ code: rejectCode, reason: rejectReason.trim() || undefined });
      showToast('success', `Đã từ chối ${rejectCode}.`);
      setRejectCode(null);
      setRejectReason('');
    } catch (err) {
      showApiErrorToast(err, `Không từ chối được ${rejectCode}`);
    }
  };

  const handleUnapprove = async (code: string) => {
    try {
      await unapproveMutation.mutateAsync(code);
      showToast('success', `Đã hủy duyệt ${code}.`);
      setUnapproveTarget(null);
    } catch (err) {
      showApiErrorToast(err, `Không hủy duyệt được ${code}`);
    }
  };

  const requestUnapprove = (row: PurchaseOrderApiDto) => {
    if (row.orderPlacementStatus === 'placed') {
      setUnapproveTarget(row);
      return;
    }
    void handleUnapprove(row.code);
  };

  const confirmUnapprove = async () => {
    if (!unapproveTarget) return;
    await handleUnapprove(unapproveTarget.code);
  };

  const handlePlace = async (code: string) => {
    try {
      await placeMutation.mutateAsync(code);
      showToast('success', `Đã đặt NCC cho ${code}.`);
    } catch (err) {
      showApiErrorToast(err, `Không thể đặt NCC cho ${code}`);
    }
  };

  const rowActions = (row: PurchaseOrderApiDto): DropdownItem[] => {
    const status = row.approvalStatus?.trim().toLowerCase();
    const isDraft = status === 'draft';
    const isPendingL1 = status === 'pending_l1';
    const isPendingL2 = status === 'pending_l2';
    const isApproved = status === 'approved';
    const isRejected = status === 'rejected';
    const isPlaced = row.orderPlacementStatus === 'placed';

    return [
      ...((isDraft || isRejected) && canSubmit
        ? [{ label: 'Gửi duyệt', icon: Send, onClick: () => { void handleSubmit(row.code); } }]
        : []),
      ...(isPendingL1 && canApproveL1
        ? [{ label: 'Duyệt cấp 1', icon: CheckCircle2, onClick: () => { void handleApproveL1(row.code); } }]
        : []),
      ...(isPendingL2 && canApproveL2
        ? [{ label: 'Duyệt cấp 2', icon: CheckCircle2, onClick: () => { void handleApproveL2(row.code); } }]
        : []),
      ...((isPendingL1 || isPendingL2) && canReject
        ? [{ label: 'Từ chối', icon: XCircle, danger: true, onClick: () => { requestReject(row.code); } }]
        : []),
      ...(canPlace && isApproved && !isPlaced
        ? [{ label: 'Xác nhận đã đặt NCC', icon: Send, onClick: () => { void handlePlace(row.code); } }]
        : []),
      ...((isApproved && canUnapprove && !isPlaced) || ((isPendingL1 || isPendingL2 || isApproved) && isAdmin)
        ? [{ label: 'Hủy duyệt', icon: Undo2, danger: isPlaced, onClick: () => { requestUnapprove(row); } }]
        : []),
    ];
  };

  const showActionsCol = items.some(row => rowActions(row).length > 0);
  const openOrder = (code: string) => navigate(`/purchasing/orders/${encodeURIComponent(code)}`);
  const navigateNewOrder = () => navigate('/purchasing/orders/new');

  const resetFilters = () => {
    setSupplierName('');
    setPlanCode('');
    setProjectCode('');
    setApprovalStatus('');
    setOrderPlacementStatus('');
    setDeliveryStatus('');
    setPaymentStatus('');
    setPaymentWarning('');
    setPage(1);
    setPageSize(DEFAULT_LIST_PAGE_SIZE);
    clearPersistedFilter(storageKey);
  };

  const hasActiveFilters = Boolean(
    supplierName.trim()
    || planCode.trim()
    || projectCode.trim()
    || approvalStatus
    || orderPlacementStatus
    || deliveryStatus
    || paymentStatus
    || paymentWarning,
  );

  const errorMessage = isError ? getApiErrorMessage(error, 'Không tải được danh sách đơn hàng.') : null;
  const pagination =
    items.length > 0 && !isLoading && !isError
      ? {
          embedded: true,
          itemLabel: 'đơn',
          currentPage: Math.min(page, totalPages),
          totalPages,
          onPageChange: setPage,
          pageSize,
          onPageSizeChange: (s: ListPageSize) => { setPageSize(s); setPage(1); },
          totalItems: totalCount,
        }
      : undefined;

  return {
    supplierName,
    setSupplierName: (v: string) => { setSupplierName(v); setPage(1); },
    planCode,
    setPlanCode: (v: string) => { setPlanCode(v); setPage(1); },
    projectCode,
    setProjectCode: (v: string) => { setProjectCode(v); setPage(1); },
    approvalStatus,
    setApprovalStatus: (v: string) => { setApprovalStatus(v); setPage(1); },
    orderPlacementStatus,
    setOrderPlacementStatus: (v: string) => { setOrderPlacementStatus(v); setPage(1); },
    deliveryStatus,
    setDeliveryStatus: (v: string) => { setDeliveryStatus(v); setPage(1); },
    paymentStatus,
    setPaymentStatus: (v: string) => { setPaymentStatus(v); setPage(1); },
    paymentWarning,
    setPaymentWarning: (v: string) => { setPaymentWarning(v); setPage(1); },
    projects,
    selectedProject,
    projectBudgetRemaining,
    items,
    isLoading,
    errorMessage,
    pagination,
    canSubmit,
    canApproveL1,
    canApproveL2,
    actionBusy: submitMutation.isPending || approveL1Mutation.isPending || approveL2Mutation.isPending,
    handleSubmit,
    handleApproveL1,
    handleApproveL2,
    unapproveTarget,
    setUnapproveTarget,
    unapproving: unapproveMutation.isPending,
    confirmUnapprove,
    rejectCode,
    setRejectCode,
    rejectReason,
    setRejectReason,
    rejecting: rejectMutation.isPending,
    confirmReject,
    showActionsCol,
    hasActiveFilters,
    resetFilters,
    rowActions,
    openOrder,
    navigateNewOrder,
  };
}
