import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { showToast } from '../../../components/ui/Toast';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { usePermission } from '../../../hooks/usePermission';
import {
  useApprovePurchasePlanL1,
  useApprovePurchasePlanL2,
  useCreatePurchasePlanRevision,
  useDeletePurchasePlan,
  usePurchasePlan,
  usePurchasePlanRevisions,
  useRejectPurchasePlan,
  useRemakePurchasePlan,
  useSubmitPurchasePlan,
  useSupplierMaterialRisks,
  useUnapprovePurchasePlan,
  useUpdatePurchasePlan,
} from '../../../hooks/usePurchasePlans';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { formatDateTimeVi } from '../../../lib/hrm/formatters';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../../lib/wms/stockTerminology';
import type {
  PurchasePlanRevisionApiDto,
  SupplierMaterialRiskPairRequest,
} from '../../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../../utils/formatCurrency';
import { findActiveOpenPlanRevision } from './planRevisionHelpers';
import { planApprovalMeta } from './planStatusHelpers';

function formatPlanMoney(v: number | null | undefined): string {
  if (v == null) return '—';
  return formatCurrencyFull(v);
}

export type PlanTotalTone = 'budget' | 'proposal' | 'purchase' | 'paid';

export function usePurchasePlanDetailController() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { has } = usePermission();

  const planQuery = usePurchasePlan(code);
  const plan = planQuery.data;
  const revisionsQuery = usePurchasePlanRevisions(code);
  const inPlaceRevisions = useMemo(() => revisionsQuery.data ?? [], [revisionsQuery.data]);
  const activeOpenRevision = useMemo(
    () => findActiveOpenPlanRevision(inPlaceRevisions),
    [inPlaceRevisions],
  );

  const updateMutation = useUpdatePurchasePlan();
  const deleteMutation = useDeletePurchasePlan();
  const submitMutation = useSubmitPurchasePlan();
  const approveL1Mutation = useApprovePurchasePlanL1();
  const approveL2Mutation = useApprovePurchasePlanL2();
  const unapproveMutation = useUnapprovePurchasePlan();
  const rejectMutation = useRejectPurchasePlan();
  const remakeMutation = useRemakePurchasePlan();
  const createRevisionMutation = useCreatePurchasePlanRevision();

  const [confirmClose, setConfirmClose] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unapproveOpen, setUnapproveOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedRevisionId, setSelectedRevisionId] = useState<number | null>(null);
  const [revisionFallback, setRevisionFallback] = useState<PurchasePlanRevisionApiDto | null>(null);
  const autoOpenedRevisionIdRef = useRef<number | null>(null);

  const rawRevisionId = searchParams.get('revisionId');
  const requestedRevisionId =
    rawRevisionId && /^\d+$/.test(rawRevisionId.trim()) ? Number(rawRevisionId.trim()) : null;

  useEffect(() => {
    autoOpenedRevisionIdRef.current = null;
  }, [code]);

  useEffect(() => {
    if (requestedRevisionId == null) {
      autoOpenedRevisionIdRef.current = null;
      return;
    }
    if (autoOpenedRevisionIdRef.current === requestedRevisionId) return;
    const matched = inPlaceRevisions.find(r => r.id === requestedRevisionId);
    if (!matched) return;
    autoOpenedRevisionIdRef.current = requestedRevisionId;
    setRevisionFallback(matched);
    setSelectedRevisionId(matched.id);
  }, [inPlaceRevisions, requestedRevisionId]);

  const selectedRevision = useMemo(() => {
    if (selectedRevisionId == null) return null;
    return inPlaceRevisions.find(r => r.id === selectedRevisionId) ?? revisionFallback;
  }, [inPlaceRevisions, revisionFallback, selectedRevisionId]);

  const openRevision = (rev: PurchasePlanRevisionApiDto) => {
    setRevisionFallback(rev);
    setSelectedRevisionId(rev.id);
  };

  const closeRevision = () => {
    setSelectedRevisionId(null);
    setRevisionFallback(null);
    if (searchParams.has('revisionId')) {
      setSearchParams(
        prev => {
          const next = new URLSearchParams(prev);
          next.delete('revisionId');
          return next;
        },
        { replace: true },
      );
    }
  };

  const handleRevisionUpdated = (rev: PurchasePlanRevisionApiDto) => {
    setRevisionFallback(rev);
    setSelectedRevisionId(rev.id);
  };

  const isAdmin = useIsAdmin();

  const isAdhoc =
    location.pathname.startsWith('/purchasing/adhoc')
    || plan?.kind === 'adhoc'
    || (code ?? '').toUpperCase().startsWith('MHPS-');
  const isFactory = plan?.targetScope === 'factory';
  const listPath = isFactory
    ? `/purchasing/factory?tab=${isAdhoc ? 'adhoc' : 'plans'}`
    : (isAdhoc ? '/purchasing/adhoc' : '/purchasing/plans');
  const detailBase = isAdhoc ? '/purchasing/adhoc' : '/purchasing/plans';
  const back = () => navigate(listPath);

  const canSubmit = has('purchasing.plans.submit');
  const canApproveL1 = has('purchasing.plans.approve_l1');
  const canApproveL2 = has('purchasing.plans.approve_l2');
  const canReject = has('purchasing.plans.reject');
  const canRemake = has('purchasing.plans.remake');
  const canUpdate = has('purchasing.plans.update');

  const lines = useMemo(() => plan?.lines ?? [], [plan?.lines]);

  const actionBusy =
    updateMutation.isPending
    || deleteMutation.isPending
    || submitMutation.isPending
    || approveL1Mutation.isPending
    || approveL2Mutation.isPending
    || unapproveMutation.isPending
    || rejectMutation.isPending
    || remakeMutation.isPending
    || createRevisionMutation.isPending;

  const runAction = async (okMsg: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      showToast('success', okMsg);
    } catch (err) {
      showApiErrorToast(err, 'Thao tác thất bại.');
    }
  };

  const riskPairs = useMemo((): SupplierMaterialRiskPairRequest[] => {
    const seen = new Set<string>();
    const pairs: SupplierMaterialRiskPairRequest[] = [];
    for (const line of lines) {
      const materialCode = line.materialCode?.trim();
      if (!materialCode) continue;
      const names = [
        line.selectedSupplierName,
        line.purchaseSupplierName,
        line.proposalSupplierName,
        ...(line.quotes ?? []).map(q => q.supplierName),
      ]
        .map(n => (n ?? '').trim())
        .filter(Boolean);
      for (const supplierName of names) {
        const key = `${materialCode.toLowerCase()}|${supplierName.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push({ materialCode, supplierName });
      }
    }
    return pairs;
  }, [lines]);

  const { data: riskRows = [] } = useSupplierMaterialRisks(riskPairs, Boolean(plan));
  const warnRisks = useMemo(() => riskRows.filter(r => r.warn), [riskRows]);

  const setPlanStatus = async (next: 'approved' | 'closed') => {
    if (!plan) return;
    const targetCode = plan.code;
    setConfirmClose(false);
    try {
      await updateMutation.mutateAsync({ code: targetCode, body: { status: next } });
      showToast(
        'success',
        next === 'approved' ? `Đã mở lại KHMH ${targetCode}.` : `Đã đóng KHMH ${targetCode}.`,
      );
    } catch (err) {
      showApiErrorToast(err, 'Không đổi được trạng thái KHMH.');
    }
  };

  const confirmReject = () => {
    if (!plan) return;
    const targetCode = plan.code;
    const reason = rejectReason.trim() || undefined;
    setRejectOpen(false);
    setRejectReason('');
    void runAction(`Đã từ chối ${targetCode}.`, () =>
      rejectMutation.mutateAsync({
        code: targetCode,
        reason,
      }),
    );
  };

  const confirmUnapprove = async () => {
    if (!plan) return;
    const targetCode = plan.code;
    setUnapproveOpen(false);
    await runAction(`Đã hủy duyệt ${targetCode}.`, () =>
      unapproveMutation.mutateAsync(targetCode),
    );
  };

  const confirmDelete = async () => {
    if (!plan) return;
    const targetCode = plan.code;
    setDeleteOpen(false);
    navigate(listPath, { replace: true });
    try {
      await deleteMutation.mutateAsync(targetCode);
      showToast('success', `Đã xóa ${targetCode}.`);
    } catch (err) {
      showApiErrorToast(err, `Không xóa được ${targetCode}.`);
    }
  };

  const handleRemake = () => {
    if (!plan) return;
    void (async () => {
      try {
        const created = await remakeMutation.mutateAsync(plan.code);
        showToast('success', `Đã lập phiếu nháp ${created.code}.`);
        navigate(`${detailBase}/${encodeURIComponent(created.code)}`);
      } catch (err) {
        showApiErrorToast(err, 'Không lập được phiếu mới.');
      }
    })();
  };

  const handleRevise = () => {
    if (!plan) return;
    if (activeOpenRevision) {
      openRevision(activeOpenRevision);
      return;
    }
    void (async () => {
      try {
        const created = await createRevisionMutation.mutateAsync({
          code: plan.code,
          body: {},
        });
        showToast('success', `Đã tạo bản nháp điều chỉnh v${created.revisionNumber}.`);
        openRevision(created);
      } catch (err) {
        showApiErrorToast(err, 'Không tạo được bản điều chỉnh kế hoạch.');
      }
    })();
  };

  const headerMeta = useMemo(() => {
    if (!plan) return [];
    const approvalMeta = planApprovalMeta(plan);
    return [
      { label: 'Mã KHMH', value: plan.code },
      {
        label: isFactory ? 'Kho nhận' : 'Dự án',
        value: isFactory ? FACTORY_WAREHOUSE_FULL_LABEL : (plan.projectName || plan.projectCode || '—'),
      },
      { label: 'Ngày tạo', value: formatDateTimeVi(plan.createdAt) ?? '—' },
      { label: 'Người tạo', value: plan.createdByName || '—' },
      ...(approvalMeta?.l1Approver
        ? [{
            label: 'Duyệt cấp 1',
            value: approvalMeta.l1ApprovedTime
              ? `${approvalMeta.l1Approver} (${approvalMeta.l1ApprovedTime})`
              : approvalMeta.l1Approver,
          }]
        : []),
      ...(approvalMeta?.l2Approver
        ? [{
            label: 'Duyệt cấp 2',
            value: approvalMeta.l2ApprovedTime
              ? `${approvalMeta.l2Approver} (${approvalMeta.l2ApprovedTime})`
              : approvalMeta.l2Approver,
          }]
        : []),
      { label: 'Ghi chú', value: plan.note || '—' },
    ];
  }, [plan, isFactory]);

  const totals = useMemo(() => {
    if (!plan) return [] as Array<{ label: string; value: string; tone: PlanTotalTone }>;
    return [
      { label: 'Dự toán', value: formatPlanMoney(plan.budgetTotal), tone: 'budget' as const },
      { label: 'Đề xuất', value: formatPlanMoney(plan.proposalTotal), tone: 'proposal' as const },
      { label: 'Mua hàng', value: formatPlanMoney(plan.purchaseTotal), tone: 'purchase' as const },
      { label: 'Tổng chi', value: formatPlanMoney(plan.paidTotal), tone: 'paid' as const },
    ];
  }, [plan]);

  return {
    code,
    plan,
    isLoading: planQuery.isLoading,
    isError: planQuery.isError,
    error: planQuery.error,
    refetch: planQuery.refetch,
    isAdhoc,
    isFactory,
    listPath,
    detailBase,
    back,
    canSubmit,
    canApproveL1,
    canApproveL2,
    canReject,
    canRemake,
    canUpdate,
    isAdmin,
    lines,
    warnRisks,
    headerMeta,
    totals,
    actionBusy,
    confirmClose,
    setConfirmClose,
    deleteOpen,
    setDeleteOpen,
    deletePending: deleteMutation.isPending,
    unapproveOpen,
    setUnapproveOpen,
    unapprovePending: unapproveMutation.isPending,
    editOpen,
    setEditOpen,
    rejectOpen,
    setRejectOpen,
    rejectReason,
    setRejectReason,
    updatePending: updateMutation.isPending,
    rejectPending: rejectMutation.isPending,
    submitPlan: () => {
      if (!plan) return;
      void runAction(`Đã gửi duyệt ${plan.code}.`, () => submitMutation.mutateAsync(plan.code));
    },
    approveL1: () => {
      if (!plan) return;
      void runAction(`Đã duyệt cấp 1 ${plan.code}.`, () => approveL1Mutation.mutateAsync(plan.code));
    },
    approveL2: () => {
      if (!plan) return;
      void runAction(`Đã duyệt cấp 2 ${plan.code}.`, () => approveL2Mutation.mutateAsync(plan.code));
    },
    setPlanStatus,
    confirmReject,
    confirmUnapprove,
    confirmDelete,
    handleRemake,
    handleRevise,
    inPlaceRevisions,
    activeOpenRevision,
    selectedRevisionId,
    selectedRevision,
    createRevisionPending: createRevisionMutation.isPending,
    openRevision,
    closeRevision,
    handleRevisionUpdated,
  };
}
