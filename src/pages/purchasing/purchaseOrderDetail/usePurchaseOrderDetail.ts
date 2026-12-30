import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { PoVoucherModel } from '../../../components/purchasing/PoVoucherPreview';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { showToast } from '../../../components/ui/Toast';
import {
  useApprovePurchaseOrderL1,
  useApprovePurchaseOrderL2,
  useCancelPurchaseOrder,
  useCreatePoRevision,
  usePlacePurchaseOrder,
  usePurchaseOrder,
  usePurchaseOrderRevisions,
  useRejectPurchaseOrder,
  useSubmitPurchaseOrder,
  useUnapprovePurchaseOrder,
  useUpdatePurchaseOrder,
} from '../../../hooks/usePurchaseOrders';
import type { PurchaseOrderRevisionApiDto } from '../../../types/api/purchasingApi';
import { findActivePoRevision } from './poRevisionHelpers';
import { useSuppliers } from '../../../hooks/useSuppliers';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { usePermission } from '../../../hooks/usePermission';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { printPoSheet } from '../../../lib/purchasing/printPoSheet';
import { FACTORY_WAREHOUSE_FULL_LABEL } from '../../../lib/wms/stockTerminology';
import {
  poApprovalStatus,
  poDeliveryStatus,
  poPaymentStatus,
  poPaymentWarningStatus,
  poPlacementStatus,
} from '../../../lib/purchasing/purchaseOrderStatus';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { computePoLineAmount, computeVatAmount } from './poDetailHelpers';

export type PoEditLineDraft = {
  qty: string;
  unitPrice: string;
  vatPercent: string;
  note: string;
  expectedDeliveryDate: string;
  warrantyMonths: string;
  warrantyAnchorType: string;
};

export function usePurchaseOrderDetail(code: string) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: order, isLoading, isError, error, refetch } = usePurchaseOrder(code);
  const revisionsQuery = usePurchaseOrderRevisions(code);
  const revisions = useMemo(() => revisionsQuery.data ?? [], [revisionsQuery.data]);
  const createRevisionMutation = useCreatePoRevision();
  const activeRevision = useMemo(() => findActivePoRevision(revisions), [revisions]);
  const submitMutation = useSubmitPurchaseOrder();
  const approveL1Mutation = useApprovePurchaseOrderL1();
  const approveL2Mutation = useApprovePurchaseOrderL2();
  const rejectMutation = useRejectPurchaseOrder();
  const unapproveMutation = useUnapprovePurchaseOrder();
  const placeMutation = usePlacePurchaseOrder();
  const cancelMutation = useCancelPurchaseOrder();
  const updateMutation = useUpdatePurchaseOrder();
  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canSubmit = has('purchasing.orders.submit');
  const canApproveL1 = has('purchasing.orders.approve_l1');
  const canApproveL2 = has('purchasing.orders.approve_l2');
  const canReject = has('purchasing.orders.reject');
  const canUnapprove = has('purchasing.orders.unapprove');
  const canPlace = has('purchasing.orders.place');
  const canUpdate = has('purchasing.orders.update');
  const lines = order?.lines ?? [];
  const actionBusy =
    submitMutation.isPending
    || approveL1Mutation.isPending
    || approveL2Mutation.isPending
    || rejectMutation.isPending
    || unapproveMutation.isPending
    || placeMutation.isPending
    || cancelMutation.isPending
    || updateMutation.isPending;
  const normalizedStatus = (order?.approvalStatus ?? '').trim().toLowerCase();
  const isDraft = normalizedStatus === 'draft';
  const isPendingL1 = normalizedStatus === 'pending_l1';
  const isPendingL2 = normalizedStatus === 'pending_l2';
  const isApproved = normalizedStatus === 'approved';
  const isRejected = normalizedStatus === 'rejected';
  const isPlaced = order?.orderPlacementStatus === 'placed';

  const [editing, setEditing] = useState(false);
  const [attachDirty, setAttachDirty] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [unapproveDialogOpen, setUnapproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editOrderDate, setEditOrderDate] = useState('');
  const [editSupplierId, setEditSupplierId] = useState<number | null>(null);
  const [editLines, setEditLines] = useState<Record<number, PoEditLineDraft>>({});
  const [selectedRevisionId, setSelectedRevisionId] = useState<number | null>(null);
  const [revisionFallback, setRevisionFallback] = useState<PurchaseOrderRevisionApiDto | null>(null);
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
    const matched = revisions.find(r => r.id === requestedRevisionId);
    if (!matched) return;
    autoOpenedRevisionIdRef.current = requestedRevisionId;
    setRevisionFallback(matched);
    setSelectedRevisionId(matched.id);
  }, [revisions, requestedRevisionId]);

  const selectedRevision = useMemo(() => {
    if (selectedRevisionId == null) return null;
    return revisions.find(r => r.id === selectedRevisionId) ?? revisionFallback;
  }, [revisionFallback, revisions, selectedRevisionId]);

  const openRevision = (rev: PurchaseOrderRevisionApiDto) => {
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

  const handleRevisionUpdated = (rev: PurchaseOrderRevisionApiDto) => {
    setRevisionFallback(rev);
    setSelectedRevisionId(rev.id);
  };

  const startRevision = async () => {
    if (!order) return;
    try {
      const created = await createRevisionMutation.mutateAsync({
        code: order.code,
        body: {},
      });
      showToast('success', `Đã tạo bản nháp điều chỉnh v${created.revisionNumber}.`);
      openRevision(created);
    } catch (err) {
      showApiErrorToast(err, 'Không tạo được bản điều chỉnh PO.');
    }
  };

  const suppliersQuery = useSuppliers({ all: true }, { enabled: editing });
  const supplierOptions = suppliersQuery.data?.items ?? [];

  const canCancelOrder = Boolean(
    order
    && canUpdate
    && !editing
    && (order.deliveryStatus ?? '').toLowerCase() === 'none'
    && (order.paymentStatus ?? '').toLowerCase() === 'unpaid'
    && (order.approvalStatus ?? '').toLowerCase() !== 'cancelled',
  );

  const approval = poApprovalStatus(order?.approvalStatus);
  const placement = poPlacementStatus(order?.orderPlacementStatus);
  const delivery = poDeliveryStatus(order?.deliveryStatus);
  const payment = poPaymentStatus(order?.paymentStatus);
  const paymentWarning = poPaymentWarningStatus(Boolean(order?.paymentWarning));

  const printModel: PoVoucherModel | null = useMemo(() => {
    if (!order) return null;
    const computedVatAmount = order.vatAmount ?? order.lines.reduce((sum, l) => {
      const amt = l.lineAmount ?? computePoLineAmount(l.ordered, l.poPrice, l.kgPerUnit);
      return sum + (l.vatAmount ?? computeVatAmount(amt, l.vatPercent ?? 0));
    }, 0);
    const computedTotalAfterVat = order.totalAfterVat ?? (order.totalAmount + computedVatAmount);
    return {
      code: order.code,
      supplierName: order.supplierName || '',
      supplierTaxOrContact: order.supplierTaxCode || undefined,
      projectLabel:
        order.targetScope === 'factory'
          ? FACTORY_WAREHOUSE_FULL_LABEL
          : order.projectCode || order.projectName
            ? formatProjectNameWithCode(order.projectCode, order.projectName)
            : undefined,
      planCode: order.planCode,
      orderDateLabel: formatDateCell(order.orderDate) ?? '',
      procurementStaff: order.createdByName ?? undefined,
      paymentTermsDays: order.supplierPaymentTermsDays,
      paymentDueDateLabel: order.paymentDueDate ?? undefined,
      note: order.note ?? undefined,
      totalAmount: order.totalAmount,
      vatAmount: computedVatAmount,
      totalAfterVat: computedTotalAfterVat,
      vatRate: order.totalAmount > 0 ? computedVatAmount / order.totalAmount : 0,
      lines: order.lines.map(l => ({
        name: l.name,
        model: l.spec ?? undefined,
        code: l.materialCode || l.sku || undefined,
        unit: l.unit,
        qty: l.ordered,
        unitPrice: l.poPrice,
        amount: l.lineAmount,
        expectedDeliveryDate: l.expectedDeliveryDate ?? undefined,
      })),
    };
  }, [order]);

  const printDoc = () => {
    const sheet = document.querySelector('.po-voucher-print-sheet');
    if (!(sheet instanceof HTMLElement) || !printModel) {
      showToast('error', 'Không mở được hộp thoại in. Vui lòng thử lại.');
      return;
    }
    if (!printPoSheet(sheet, ' ')) {
      showToast('error', 'Không mở được hộp thoại in. Vui lòng thử lại.');
    }
  };

  const startEdit = () => {
    if (!order) return;
    setEditNote(order.note ?? '');
    setEditOrderDate(order.orderDate ? String(order.orderDate).slice(0, 10) : '');
    setEditSupplierId(order.supplierId ?? null);
    const next: Record<number, PoEditLineDraft> = {};
    for (const line of order.lines) {
      next[line.id] = {
        qty: String(line.ordered),
        unitPrice: String(line.poPrice),
        vatPercent: String(line.vatPercent ?? 0),
        note: line.note ?? '',
        expectedDeliveryDate: line.expectedDeliveryDate
          ? String(line.expectedDeliveryDate).slice(0, 10)
          : '',
        warrantyMonths: String(line.warrantyMonths ?? 0),
        warrantyAnchorType: line.warrantyAnchorType || 'delivery',
      };
    }
    setEditLines(next);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setEditLines({});
  };

  const saveEdit = async () => {
    if (!order) return;
    for (const line of order.lines) {
      const draft = editLines[line.id];
      const rawVat = String(draft?.vatPercent ?? line.vatPercent ?? 0).trim().replace(',', '.');
      const vatPct = rawVat === '' ? 0 : Number(rawVat);
      if (!Number.isFinite(vatPct) || vatPct < 0 || vatPct > 100) {
        showToast('warning', 'Thuế suất VAT (%) mỗi dòng phải từ 0 đến 100.');
        return;
      }
    }
    const bodyLines = order.lines.map(line => {
      const draft = editLines[line.id];
      const planLineId = line.planLineId;
      if (planLineId == null) {
        throw new Error(`Dòng "${line.name}" thiếu planLineId — không thể lưu.`);
      }
      const rawVat = String(draft?.vatPercent ?? line.vatPercent ?? 0).trim().replace(',', '.');
      const vatPercent = rawVat === '' ? 0 : Number(rawVat);
      return {
        planLineId,
        qty: Number(String(draft?.qty ?? line.ordered).replace(',', '.')),
        unitPrice: draft ? parseCurrencyInput(draft.unitPrice) : line.poPrice,
        vatPercent,
        expectedDeliveryDate: draft?.expectedDeliveryDate?.trim()
          ? draft.expectedDeliveryDate.trim()
          : null,
        note: draft?.note?.trim() ? draft.note.trim() : null,
        warrantyMonths: Number(draft?.warrantyMonths ?? line.warrantyMonths ?? 0),
        warrantyAnchorType:
          draft?.warrantyAnchorType || line.warrantyAnchorType || 'delivery',
        kgPerUnit: line.kgPerUnit ?? undefined,
      };
    });
    try {
      await updateMutation.mutateAsync({
        code,
        body: {
          note: editNote.trim() || null,
          orderDate: editOrderDate.trim() || null,
          supplierId: editSupplierId ?? undefined,
          lines: bodyLines,
        },
      });
      showToast('success', `Đã cập nhật ${code}.`);
      setEditing(false);
    } catch (err) {
      showApiErrorToast(err, 'Không cập nhật được PO.');
    }
  };

  const runAction = async (
    kind: 'submit' | 'approveL1' | 'approveL2' | 'unapprove' | 'place',
  ) => {
    try {
      if (kind === 'submit') {
        await submitMutation.mutateAsync(code);
        showToast('success', `Đã gửi duyệt ${code}.`);
      } else if (kind === 'approveL1') {
        await approveL1Mutation.mutateAsync(code);
        showToast('success', `Đã duyệt cấp 1 cho ${code}.`);
      } else if (kind === 'approveL2') {
        await approveL2Mutation.mutateAsync(code);
        showToast('success', `Đã duyệt cấp 2 cho ${code}.`);
      } else if (kind === 'unapprove') {
        if (isPlaced) {
          setUnapproveDialogOpen(true);
          return;
        }
        await unapproveMutation.mutateAsync(code);
        showToast('success', `Đã hủy duyệt ${code}.`);
      } else {
        await placeMutation.mutateAsync(code);
        showToast(
          'success',
          `Đã đánh dấu đặt hàng ${code}. Kéo xuống mục Phiếu nhập kho để tạo phiếu nhập.`,
        );
        requestAnimationFrame(() => {
          document.getElementById('po-related-imports')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        });
      }
    } catch (err) {
      showApiErrorToast(err, 'Thao tác thất bại.');
    }
  };

  const confirmReject = async () => {
    try {
      await rejectMutation.mutateAsync({
        code,
        reason: rejectReason.trim() || undefined,
      });
      showToast('success', `Đã từ chối ${code}.`);
      setRejectDialogOpen(false);
      setRejectReason('');
    } catch (err) {
      showApiErrorToast(err, `Không từ chối được ${code}.`);
    }
  };

  const confirmUnapprove = async () => {
    try {
      await unapproveMutation.mutateAsync(code);
      showToast('success', `Đã hủy duyệt ${code}.`);
      setUnapproveDialogOpen(false);
    } catch (err) {
      showApiErrorToast(err, `Không hủy duyệt được ${code}.`);
    }
  };

  const confirmCancelOrder = async () => {
    if (!order) return;
    try {
      await cancelMutation.mutateAsync({
        code: order.code,
        reason: cancelReason.trim() || undefined,
      });
      showToast('success', 'Đã hủy PO và hoàn trả số lượng về KHMH.');
      setCancelDialogOpen(false);
      setCancelReason('');
    } catch (err) {
      showApiErrorToast(err, 'Không hủy được PO.');
    }
  };

  const isFactoryOrder = order?.targetScope === 'factory';
  const ordersListPath = isFactoryOrder ? '/purchasing/factory?tab=orders' : '/purchasing/orders';
  const goBackToOrders = () => navigate(ordersListPath);

  const requestBack = () => {
    if (attachDirty) {
      setLeaveConfirmOpen(true);
      return;
    }
    goBackToOrders();
  };

  const confirmLeave = () => {
    setLeaveConfirmOpen(false);
    setAttachDirty(false);
    goBackToOrders();
  };

  return {
    order,
    isLoading,
    isError,
    error,
    refetch,
    lines,
    approval,
    placement,
    delivery,
    payment,
    paymentWarning,
    printModel,
    printDoc,
    editing,
    editNote,
    setEditNote,
    editOrderDate,
    setEditOrderDate,
    editSupplierId,
    setEditSupplierId,
    supplierOptions,
    editLines,
    setEditLines,
    startEdit,
    cancelEdit,
    saveEdit,
    runAction,
    actionBusy,
    updatePending: updateMutation.isPending,
    cancelPending: cancelMutation.isPending,
    rejectPending: rejectMutation.isPending,
    canSubmit,
    canApproveL1,
    canApproveL2,
    canReject,
    canUnapprove,
    isAdmin,
    canPlace,
    canUpdate,
    canCancelOrder,
    unapproveDialogOpen,
    setUnapproveDialogOpen,
    unapprovePending: unapproveMutation.isPending,
    confirmUnapprove,
    rejectDialogOpen,
    setRejectDialogOpen,
    rejectReason,
    setRejectReason,
    confirmReject,
    cancelDialogOpen,
    setCancelDialogOpen,
    cancelReason,
    setCancelReason,
    confirmCancelOrder,
    isDraft,
    isPendingL1,
    isPendingL2,
    isApproved,
    isRejected,
    isPlaced,
    attachDirty,
    setAttachDirty,
    leaveConfirmOpen,
    setLeaveConfirmOpen,
    requestBack,
    confirmLeave,
    isFactoryOrder,
    ordersListPath,
    navigate,
    revisions,
    activeRevision,
    selectedRevision,
    selectedRevisionId,
    openRevision,
    closeRevision,
    handleRevisionUpdated,
    startRevision,
    createRevisionPending: createRevisionMutation.isPending,
  };
}
