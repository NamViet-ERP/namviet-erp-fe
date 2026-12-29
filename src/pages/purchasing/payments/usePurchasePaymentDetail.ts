import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { DnttPreviewModel } from '../../../components/purchasing/DnttVoucherPreview';
import { formatProjectNameWithCode } from '../../../components/purchasing/ProjectAutocomplete';
import { showToast } from '../../../components/ui/Toast';
import { getSessionUser } from '../../../constants/systemUsers';
import { usePermission } from '../../../hooks/usePermission';
import { usePurchaseOrder, usePurchaseOrders } from '../../../hooks/usePurchaseOrders';
import { usePurchasePaymentDocTypes } from '../../../hooks/usePurchasePaymentDocTypes';
import { usePurchasePaymentNextStage } from '../../../hooks/usePurchasePaymentPlans';
import {
  useCancelPurchasePayment,
  useCreatePurchasePayment,
  usePayPurchasePayment,
  usePurchasePayment,
  usePurchasePayments,
  useSubmitPurchasePayment,
} from '../../../hooks/usePurchasePayments';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { formatDateCell } from '../../../lib/hrm/formatters';
import { printVoucherSheet } from '../../../lib/purchasing/printPoSheet';
import { resolvePaymentDocTypeLabel } from '../../../services/purchasePaymentDocTypesService';
import type {
  CreatePurchasePaymentVatLineRequest,
  PurchaseOrderDetailApiDto,
  PurchasePaymentApiDto,
  PurchasePaymentNextStageApiDto,
  PurchasePaymentVatScope,
} from '../../../types/api/purchasingApi';
import { formatCurrencyInput, parseCurrencyInput } from '../../../utils/formatCurrency';
import { paymentStatusLabel } from './paymentStatusHelpers';
import {
  computeEffectivePreVatAmount,
  computeVatLineRows,
  groupVatLinesByRate,
} from './vatCalculation';

export interface CannotCreateReason {
  title: string;
  detail: string;
  paymentCode: string | null;
}

export interface StageVatStatus {
  stageNumber: number;
  percent: number;
  hasPaidVat: boolean;
  isCurrent: boolean;
  isFuture: boolean;
}

function todayIso(): string {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function computeCannotCreateReason(params: {
  isCreate: boolean;
  poCode: string;
  order?: PurchaseOrderDetailApiDto;
  nextStageLoading: boolean;
  nextStage?: PurchasePaymentNextStageApiDto | null;
  poPaymentsLoading: boolean;
  poPaymentsItems?: PurchasePaymentApiDto[];
}): CannotCreateReason | null {
  const { isCreate, poCode, order, nextStageLoading, nextStage, poPaymentsLoading, poPaymentsItems } = params;
  if (!isCreate || !poCode || !order || nextStageLoading || nextStage) {
    return null;
  }

  if (poPaymentsLoading) {
    return {
      title: 'Đang kiểm tra các đợt thanh toán…',
      detail: 'Hệ thống đang kiểm tra tiến độ thanh toán của đơn hàng PO.',
      paymentCode: null,
    };
  }

  if (order.approvalStatus !== 'approved') {
    return {
      title: 'PO chưa được phê duyệt',
      detail: `Đơn hàng PO đang ở trạng thái "${order.approvalStatus}". Chỉ có thể tạo DNTT cho PO đã được duyệt.`,
      paymentCode: null,
    };
  }

  const stages = (order.installments ?? []).slice().sort((a, b) => a.stageNumber - b.stageNumber);
  if (stages.length === 0) {
    return {
      title: 'PO chưa có cấu hình đợt thanh toán',
      detail: 'Đơn hàng này chưa được thiết lập các đợt thanh toán (Installments).',
      paymentCode: null,
    };
  }

  const existingPayments = (poPaymentsItems ?? []).filter(p => p.status !== 'cancelled');

  for (const stage of stages) {
    const sp = existingPayments.filter(p => p.stageNumber === stage.stageNumber);
    const isPaid = sp.some(p => p.status === 'paid');
    if (isPaid) continue;

    const pending = sp.find(p => p.status === 'draft' || p.status === 'submitted');
    if (pending) {
      const statusText = paymentStatusLabel(pending.status);
      return {
        title: `Đợt ${stage.stageNumber} đang chờ thanh toán (${pending.code} · ${statusText})`,
        detail: `Theo quy trình thanh toán tuần tự, đợt ${stage.stageNumber} (${pending.code}) cần được ghi nhận đã thanh toán trước khi có thể lập DNTT cho đợt tiếp theo.`,
        paymentCode: pending.code,
      };
    }

    const priorUnpaid = stages.find(
      s => s.stageNumber < stage.stageNumber && !existingPayments.some(p => p.stageNumber === s.stageNumber && p.status === 'paid'),
    );
    if (priorUnpaid) {
      return {
        title: `Đợt ${priorUnpaid.stageNumber} chưa hoàn tất thanh toán`,
        detail: `Cần hoàn tất thanh toán cho đợt ${priorUnpaid.stageNumber} trước khi lập DNTT cho đợt ${stage.stageNumber}.`,
        paymentCode: null,
      };
    }
  }

  const paidStagesCount = stages.filter(stage =>
    existingPayments.some(p => p.stageNumber === stage.stageNumber && p.status === 'paid'),
  ).length;

  if (paidStagesCount >= stages.length) {
    return {
      title: 'Đã hoàn tất thanh toán toàn bộ các đợt',
      detail: `Đơn hàng này đã thanh toán đủ ${paidStagesCount}/${stages.length} đợt. Không còn đợt nào cần tạo DNTT.`,
      paymentCode: null,
    };
  }

  return {
    title: 'Không còn đợt cần tạo DNTT',
    detail: 'PO chưa duyệt, chưa có đợt, đã đủ DNTT, hoặc đang chờ thanh toán đợt hiện tại.',
    paymentCode: null,
  };
}

export function usePurchasePaymentDetail() {
  const { code } = useParams<{ code: string }>();
  const [searchParams] = useSearchParams();
  const isCreate = !code || code === 'new';
  const navigate = useNavigate();
  const { has, hasAny } = usePermission();
  const canCreate = has('purchasing.payments.create');
  const canSubmit = hasAny(['purchasing.payments.submit', 'purchasing.payments.create']);
  const canPay = hasAny(['purchasing.payments.pay', 'purchasing.payments.create']);
  const canCancel = hasAny(['purchasing.payments.cancel', 'purchasing.payments.create']);
  const sessionUser = getSessionUser();

  const [poCode, setPoCode] = useState(searchParams.get('po')?.trim() || '');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [amount, setAmount] = useState('');
  const [vatPercent, setVatPercent] = useState<number | null>(0);
  const [vatAmountInput, setVatAmountInput] = useState('0');
  const [vatCustomMode, setVatCustomMode] = useState(false);
  const [vatScope, setVatScope] = useState<PurchasePaymentVatScope>('stage');
  const [selectedVatStages, setSelectedVatStages] = useState<number[]>([]);
  const [customVatBasePercentInput, setCustomVatBasePercentInput] = useState('');
  const [vatLinesExpanded, setVatLinesExpanded] = useState(false);
  const [lineVatOverrides, setLineVatOverrides] = useState<Record<number, number | null>>({});
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  const createMutation = useCreatePurchasePayment();
  const submitMutation = useSubmitPurchasePayment();
  const payMutation = usePayPurchasePayment();
  const cancelMutation = useCancelPurchasePayment();
  const paymentQuery = usePurchasePayment(isCreate ? undefined : code);
  const ordersQuery = usePurchaseOrders({ page: 1, pageSize: 200 });
  const orderQuery = usePurchaseOrder(poCode || undefined);
  const nextStageQuery = usePurchasePaymentNextStage(isCreate ? poCode || undefined : undefined);
  const docTypesQuery = usePurchasePaymentDocTypes();
  const poPaymentsQuery = usePurchasePayments(
    isCreate && poCode ? { poCode: poCode.trim(), pageSize: 50 } : undefined,
    { enabled: isCreate && Boolean(poCode.trim()) },
  );

  const orders = ordersQuery.data?.items ?? [];
  const payment = paymentQuery.data;
  const order = orderQuery.data;
  const nextStage = nextStageQuery.data;
  const docTypes = docTypesQuery.data;
  const hasPoContext = Boolean(order || payment);

  const missingDocTypes = useMemo(() => {
    if (!isCreate || !nextStage) return [] as string[];
    return nextStage.missingDocTypes;
  }, [isCreate, nextStage]);

  const missingDocTypeLabels = useMemo(
    () => missingDocTypes.map(docCode => resolvePaymentDocTypeLabel(docCode, docTypes)),
    [missingDocTypes, docTypes],
  );

  const docsGateBlocked = isCreate && Boolean(nextStage) && missingDocTypes.length > 0;
  const poHasNoApprovedImport = Boolean(
    isCreate
    && order
    && (order.lines ?? []).length > 0
    && (order.lines ?? []).every(line => (line.received ?? 0) <= 0),
  );

  const nextStageLoading = nextStageQuery.isLoading;
  const poPaymentsLoading = poPaymentsQuery.isLoading;
  const poPaymentsItems = poPaymentsQuery.data?.items;

  const cannotCreateReason = useMemo(
    () =>
      computeCannotCreateReason({
        isCreate,
        poCode,
        order,
        nextStageLoading,
        nextStage,
        poPaymentsLoading,
        poPaymentsItems,
      }),
    [isCreate, poCode, order, nextStageLoading, nextStage, poPaymentsLoading, poPaymentsItems],
  );

  const hydratedPaymentCodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (isCreate || !payment || payment.code === hydratedPaymentCodeRef.current) return;
    hydratedPaymentCodeRef.current = payment.code;
    setPoCode(payment.poCode);
    setInvoiceNo(payment.invoiceNo ?? '');
    setAmount(formatCurrencyInput(payment.amount));
    setVatPercent(payment.vatPercent ?? null);
    setVatAmountInput(formatCurrencyInput(payment.vatAmount ?? 0));
    setVatCustomMode(false);
    setVatScope(payment.vatScope ?? 'stage');
    setCustomVatBasePercentInput(payment.vatBasePercent != null ? String(payment.vatBasePercent) : '');
    setSelectedVatStages([]);
    if (payment.vatLines && payment.vatLines.length > 0) {
      const overrides: Record<number, number | null> = {};
      for (const line of payment.vatLines) {
        if (line.vatRate != null && (payment.vatPercent == null || line.vatRate !== payment.vatPercent)) {
          overrides[line.poItemId] = line.vatRate;
        }
      }
      setLineVatOverrides(overrides);
    } else {
      setLineVatOverrides({});
    }
    setVatLinesExpanded(false);
    setDueDate(payment.dueDate ? String(payment.dueDate).slice(0, 10) : '');
    setNote(payment.note ?? '');
  }, [isCreate, payment]);

  const stagePercent = nextStage?.percent ?? 100;

  const stageVatStatuses = useMemo<StageVatStatus[]>(() => {
    const installments = (order?.installments ?? [])
      .slice()
      .sort((a, b) => a.stageNumber - b.stageNumber);
    if (installments.length === 0) return [];
    const activePayments = (poPaymentsItems ?? []).filter(p => p.status !== 'cancelled');
    const paidVatStageNumbers = new Set<number>(
      activePayments.filter(p => (p.vatAmount ?? 0) > 0).map(p => p.stageNumber),
    );
    const currentStageNumber = nextStage?.stageNumber ?? null;
    return installments.map(inst => ({
      stageNumber: inst.stageNumber,
      percent: inst.percent,
      hasPaidVat: paidVatStageNumbers.has(inst.stageNumber),
      isCurrent: currentStageNumber === inst.stageNumber,
      isFuture: currentStageNumber != null && inst.stageNumber > currentStageNumber,
    }));
  }, [order?.installments, poPaymentsItems, nextStage?.stageNumber]);

  const parsedCustomVatBasePercent = useMemo(() => {
    if (vatScope !== 'custom') return null;
    const trimmed = customVatBasePercentInput.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.min(100, parsed);
  }, [vatScope, customVatBasePercentInput]);

  const hasLineOverrides = useMemo(
    () => Object.values(lineVatOverrides).some(v => v != null),
    [lineVatOverrides],
  );

  const vatLineRows = useMemo(
    () =>
      computeVatLineRows({
        lines: order?.lines ?? [],
        vatScope,
        stagePercent,
        vatBasePercent: parsedCustomVatBasePercent,
        headerVatPercent: vatPercent ?? 0,
        lineVatOverrides,
      }),
    [order?.lines, vatScope, stagePercent, parsedCustomVatBasePercent, vatPercent, lineVatOverrides],
  );

  const computedTotalVat = useMemo(
    () => vatLineRows.reduce((sum, row) => sum + row.vatAmount, 0),
    [vatLineRows],
  );

  const vatGroups = useMemo(() => {
    if (!isCreate) {
      return payment?.vatLines?.length
        ? groupVatLinesByRate(payment.vatLines, payment.vatPercent ?? vatPercent)
        : [];
    }
    return groupVatLinesByRate(vatLineRows, vatPercent);
  }, [isCreate, payment, vatPercent, vatLineRows]);

  const stagePreVatNum = useMemo(() => {
    if (isCreate) {
      return Math.round(nextStage?.preVatAmount ?? nextStage?.stageAmount ?? nextStage?.amount ?? 0);
    }
    if (payment?.preVatAmount != null) return Math.round(payment.preVatAmount);
    if (payment?.vatAmount != null) return Math.round(Math.max(0, (payment.amount ?? 0) - payment.vatAmount));
    return Math.round(payment?.amount ?? 0);
  }, [isCreate, nextStage, payment]);

  const vatBaseAmountNum = useMemo(() => {
    if (!isCreate) return stagePreVatNum;
    return computeEffectivePreVatAmount({
      vatScope,
      stagePreVatAmount: stagePreVatNum,
      poTotalAmount: order?.totalAmount ?? 0,
      vatBasePercent: parsedCustomVatBasePercent,
      vatLineRows,
    });
  }, [isCreate, stagePreVatNum, vatScope, order?.totalAmount, parsedCustomVatBasePercent, vatLineRows]);

  const poLineVatSignature = (order?.lines ?? [])
    .map(l => `${l.id}:${l.vatPercent ?? 0}`)
    .join(',');
  const nextStageVatLinesCount = nextStage?.defaultVatLines?.length ?? 0;
  const createSeedKey = isCreate && order
    ? `${poCode}|${nextStage?.stageNumber ?? ''}|${stagePreVatNum}|${nextStage?.vatPercent ?? ''}|${nextStage?.vatAmount ?? ''}|${nextStageVatLinesCount}|${poLineVatSignature}|${order.paymentDueDate ?? ''}`
    : null;
  const hydratedCreateSeedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!createSeedKey || createSeedKey === hydratedCreateSeedRef.current) return;
    hydratedCreateSeedRef.current = createSeedKey;

    const defaultLines = nextStage?.defaultVatLines ?? [];
    const effectiveLineRates = defaultLines.length > 0
      ? defaultLines.map(dl => ({
          poItemId: dl.poItemId,
          vatRate: Math.max(0, Math.min(100, Number(dl.vatRate ?? 0) || 0)),
          vatAmount: dl.vatAmount ?? 0,
        }))
      : (order?.lines ?? []).map(line => ({
          poItemId: line.id,
          vatRate: Math.max(0, Math.min(100, Number(line.vatPercent ?? 0) || 0)),
          vatAmount: null as number | null,
        }));

    const distinctRates = Array.from(
      new Set(effectiveLineRates.map(item => Math.round(item.vatRate * 100) / 100)),
    );
    const hasMixedLineRates = distinctRates.length > 1;
    const singlePositiveRate =
      distinctRates.length === 1 && distinctRates[0]! > 0 ? distinctRates[0]! : null;

    let seedVatPct: number | null;
    const seedOverrides: Record<number, number | null> = {};
    let shouldExpandLines = false;

    if (hasMixedLineRates) {
      seedVatPct = null;
      for (const item of effectiveLineRates) {
        seedOverrides[item.poItemId] = item.vatRate;
      }
      shouldExpandLines = true;
    } else if (nextStage?.vatPercent != null && nextStage.vatPercent > 0) {
      seedVatPct = nextStage.vatPercent;
    } else if (singlePositiveRate != null) {
      seedVatPct = singlePositiveRate;
    } else {
      seedVatPct = nextStage?.vatPercent ?? 0;
    }

    const seededRows = computeVatLineRows({
      lines: order?.lines ?? [],
      vatScope: 'stage',
      stagePercent,
      vatBasePercent: null,
      headerVatPercent: seedVatPct ?? 0,
      lineVatOverrides: seedOverrides,
    });
    const computedFromLines = seededRows.reduce((sum, row) => sum + row.vatAmount, 0);
    const seedVatAmt = nextStage?.vatAmount != null
      ? Math.round(nextStage.vatAmount)
      : Object.keys(seedOverrides).length > 0 || singlePositiveRate != null
        ? computedFromLines
        : Math.round((stagePreVatNum * (seedVatPct ?? 0)) / 100);

    setVatCustomMode(false);
    setVatScope('stage');
    setSelectedVatStages(nextStage ? [nextStage.stageNumber] : []);
    setCustomVatBasePercentInput(nextStage ? String(nextStage.percent) : '');
    setVatLinesExpanded(shouldExpandLines);
    setLineVatOverrides(seedOverrides);
    setVatPercent(seedVatPct);
    setVatAmountInput(formatCurrencyInput(seedVatAmt));
    setAmount(nextStage ? formatCurrencyInput(Math.round(stagePreVatNum + seedVatAmt)) : '');
    setDueDate(order?.paymentDueDate ? String(order.paymentDueDate).slice(0, 10) : todayIso());
  }, [createSeedKey, nextStage, order?.lines, order?.paymentDueDate, stagePercent, stagePreVatNum]);

  const vatAmountNum = useMemo(() => {
    if (isCreate) {
      return Math.max(0, Math.round(parseCurrencyInput(vatAmountInput)));
    }
    return Math.round(payment?.vatAmount ?? 0);
  }, [isCreate, vatAmountInput, payment?.vatAmount]);

  const vatPercentValue = isCreate ? vatPercent : (payment?.vatPercent ?? null);

  const amountNum = useMemo(() => {
    if (isCreate) {
      return stagePreVatNum > 0 ? Math.round(stagePreVatNum + vatAmountNum) : 0;
    }
    const n = parseCurrencyInput(amount);
    if (n > 0) return Math.round(n);
    return Math.round(payment?.amount ?? 0);
  }, [isCreate, stagePreVatNum, vatAmountNum, amount, payment?.amount]);

  const selectVatPreset = (preset: number | 'custom') => {
    if (preset === 'custom') {
      setVatCustomMode(true);
      return;
    }
    setVatCustomMode(false);
    setVatPercent(preset);
    if (hasLineOverrides) {
      const nextRows = computeVatLineRows({
        lines: order?.lines ?? [],
        vatScope,
        stagePercent,
        vatBasePercent: parsedCustomVatBasePercent,
        headerVatPercent: preset,
        lineVatOverrides,
      });
      const nextVat = nextRows.reduce((sum, r) => sum + r.vatAmount, 0);
      setVatAmountInput(formatCurrencyInput(nextVat));
      return;
    }
    const nextVat = Math.round((vatBaseAmountNum * preset) / 100);
    setVatAmountInput(formatCurrencyInput(nextVat));
  };

  const handleVatPercentChange = (raw: string) => {
    if (raw.trim() === '') {
      setVatPercent(null);
      if (hasLineOverrides) {
        const nextRows = computeVatLineRows({
          lines: order?.lines ?? [],
          vatScope,
          stagePercent,
          vatBasePercent: parsedCustomVatBasePercent,
          headerVatPercent: 0,
          lineVatOverrides,
        });
        setVatAmountInput(formatCurrencyInput(nextRows.reduce((sum, r) => sum + r.vatAmount, 0)));
      } else {
        setVatAmountInput('0');
      }
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const clamped = Math.min(100, parsed);
    setVatPercent(clamped);
    if (hasLineOverrides) {
      const nextRows = computeVatLineRows({
        lines: order?.lines ?? [],
        vatScope,
        stagePercent,
        vatBasePercent: parsedCustomVatBasePercent,
        headerVatPercent: clamped,
        lineVatOverrides,
      });
      setVatAmountInput(formatCurrencyInput(nextRows.reduce((sum, r) => sum + r.vatAmount, 0)));
      return;
    }
    const nextVat = Math.round((vatBaseAmountNum * clamped) / 100);
    setVatAmountInput(formatCurrencyInput(nextVat));
  };

  const handleVatAmountChange = (raw: string) => {
    setVatCustomMode(true);
    setVatPercent(null);
    setVatAmountInput(raw);
  };

  const recalculateForScope = (
    nextScope: PurchasePaymentVatScope,
    nextBasePct: number | null,
  ) => {
    const nextRows = computeVatLineRows({
      lines: order?.lines ?? [],
      vatScope: nextScope,
      stagePercent,
      vatBasePercent: nextBasePct,
      headerVatPercent: vatPercent ?? 0,
      lineVatOverrides,
    });
    const nextPreVat = computeEffectivePreVatAmount({
      vatScope: nextScope,
      stagePreVatAmount: stagePreVatNum,
      poTotalAmount: order?.totalAmount ?? 0,
      vatBasePercent: nextBasePct,
      vatLineRows: nextRows,
    });
    const nextVat = hasLineOverrides
      ? nextRows.reduce((sum, r) => sum + r.vatAmount, 0)
      : Math.round((nextPreVat * (vatPercent ?? 0)) / 100);
    setVatCustomMode(false);
    setVatAmountInput(formatCurrencyInput(nextVat));
  };

  const handleVatScopeChange = (nextScope: PurchasePaymentVatScope) => {
    setVatScope(nextScope);
    if (nextScope === 'stage') {
      const stages = nextStage ? [nextStage.stageNumber] : [];
      setSelectedVatStages(stages);
      setCustomVatBasePercentInput(nextStage ? String(nextStage.percent) : '');
      recalculateForScope('stage', null);
      return;
    }
    if (nextScope === 'full_po') {
      setSelectedVatStages(stageVatStatuses.map(s => s.stageNumber));
      setCustomVatBasePercentInput('100');
      recalculateForScope('full_po', 100);
      return;
    }
    // custom ("Gộp đợt")
    const baseStages = selectedVatStages.length > 0
      ? selectedVatStages
      : (nextStage ? [nextStage.stageNumber] : []);
    setSelectedVatStages(baseStages);
    const sumPct = Math.round(
      stageVatStatuses
        .filter(s => baseStages.includes(s.stageNumber))
        .reduce((sum, s) => sum + s.percent, 0) * 100,
    ) / 100;
    const effectivePct = baseStages.length > 0 ? sumPct : (nextStage?.percent ?? 0);
    setCustomVatBasePercentInput(String(effectivePct));
    recalculateForScope('custom', effectivePct);
  };

  const toggleVatStage = (stageNumber: number) => {
    const target = stageVatStatuses.find(s => s.stageNumber === stageNumber);
    if (!target || target.isFuture || target.isCurrent || target.hasPaidVat) return;

    const currentStageNumber = nextStage?.stageNumber ?? null;
    const exists = selectedVatStages.includes(stageNumber);
    let nextStages = exists
      ? selectedVatStages.filter(n => n !== stageNumber)
      : [...selectedVatStages, stageNumber].sort((a, b) => a - b);

    if (nextStages.length === 0 && currentStageNumber != null) {
      nextStages = [currentStageNumber];
    }
    setSelectedVatStages(nextStages);

    const sumPct = Math.round(
      stageVatStatuses
        .filter(s => nextStages.includes(s.stageNumber))
        .reduce((sum, s) => sum + s.percent, 0) * 100,
    ) / 100;

    let nextScope: PurchasePaymentVatScope;
    if (nextStages.length === 1 && nextStages[0] === currentStageNumber) {
      nextScope = 'stage';
    } else if (
      stageVatStatuses.length > 0
      && (nextStages.length === stageVatStatuses.length || sumPct >= 100)
    ) {
      nextScope = 'full_po';
    } else {
      nextScope = 'custom';
    }

    setVatScope(nextScope);
    setCustomVatBasePercentInput(String(sumPct));
    recalculateForScope(nextScope, nextScope === 'custom' ? sumPct : null);
  };

  const handleCustomVatBasePercentChange = (raw: string) => {
    setCustomVatBasePercentInput(raw);
    if (raw.trim() === '') {
      setVatScope('custom');
      recalculateForScope('custom', 0);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const clamped = Math.min(100, parsed);
    setVatScope('custom');
    recalculateForScope('custom', clamped);
  };

  const handleLineVatOverrideChange = (poItemId: number, rate: number | null) => {
    const nextOverrides = { ...lineVatOverrides };
    if (rate === null || !Number.isFinite(rate)) {
      delete nextOverrides[poItemId];
    } else {
      nextOverrides[poItemId] = Math.min(100, Math.max(0, rate));
    }
    setLineVatOverrides(nextOverrides);
    const nextRows = computeVatLineRows({
      lines: order?.lines ?? [],
      vatScope,
      stagePercent,
      vatBasePercent: parsedCustomVatBasePercent,
      headerVatPercent: vatPercent ?? 0,
      lineVatOverrides: nextOverrides,
    });
    const nextVat = nextRows.reduce((sum, r) => sum + r.vatAmount, 0);
    setVatCustomMode(false);
    setVatAmountInput(formatCurrencyInput(nextVat));
  };

  const previewModel: DnttPreviewModel = useMemo(() => {
    const lines = (order?.lines ?? []).map((l, idx) => {
      const vatLine = isCreate
        ? (vatLineRows.find(r => r.poItemId === l.id) ?? vatLineRows[idx])
        : (payment?.vatLines?.find(r => r.poItemId === l.id) ?? payment?.vatLines?.[idx]);
      return {
        name: l.name,
        code: l.materialCode || l.sku || undefined,
        unit: l.unit,
        qty: l.ordered,
        unitPrice: l.poPrice,
        amount: l.lineAmount,
        vatRate: vatLine?.vatRate ?? null,
        vatAmount: vatLine?.vatAmount ?? null,
      };
    });
    const projectLabel =
      order?.projectCode || order?.projectName
        ? formatProjectNameWithCode(order?.projectCode, order?.projectName)
        : '';
    const detailStageInstallment = !isCreate && payment?.stageNumber != null
      ? (order?.installments ?? []).find(inst => inst.stageNumber === payment.stageNumber)
      : undefined;
    const effectiveStageNumber = isCreate ? nextStage?.stageNumber : payment?.stageNumber;
    const effectiveTotalStages = isCreate ? nextStage?.totalStages : order?.installments?.length;
    const effectiveStagePercent = isCreate ? nextStage?.percent : detailStageInstallment?.percent;
    const effectiveVatBasePercent = isCreate
      ? (vatScope === 'full_po'
          ? 100
          : vatScope === 'custom'
            ? parsedCustomVatBasePercent
            : nextStage?.percent)
      : (payment?.vatBasePercent ?? (payment?.vatScope === 'full_po' ? 100 : null));
    return {
      code: payment?.code,
      dateLabel: payment?.createdAt
        ? formatDateCell(payment.createdAt.slice(0, 10))
        : formatDateCell(todayIso()),
      poCode: poCode || payment?.poCode || '',
      planCode: order?.planCode,
      supplierName: order?.supplierName || payment?.supplierName || '',
      invoiceNo: invoiceNo || undefined,
      dueDate: dueDate || undefined,
      preVatAmount: stagePreVatNum,
      poTotalAmount: order?.totalAmount,
      stageNumber: effectiveStageNumber,
      totalStages: effectiveTotalStages,
      stagePercent: effectiveStagePercent,
      vatBasePercent: effectiveVatBasePercent,
      vatPercent: vatGroups.length > 1 ? null : vatPercentValue,
      vatAmount: vatAmountNum,
      vatScope,
      vatGroups,
      amount: amountNum,
      note: note || undefined,
      projectLabel: projectLabel || undefined,
      requesterName: payment?.createdByName || sessionUser?.name || undefined,
      lines,
    };
  }, [isCreate, payment, order, nextStage, parsedCustomVatBasePercent, poCode, invoiceNo, dueDate, stagePreVatNum, vatPercentValue, vatAmountNum, vatScope, vatGroups, vatLineRows, amountNum, note, sessionUser?.name]);

  const canSave = isCreate && canCreate && Boolean(poCode.trim()) && Boolean(nextStage) && !docsGateBlocked && amountNum > 0;

  const onSave = async () => {
    if (!canCreate) {
      showToast('warning', 'Không có quyền tạo DNTT.');
      return;
    }
    if (!poCode.trim()) {
      showToast('warning', 'Chọn đơn hàng PO.');
      return;
    }
    if (!nextStage) {
      showToast('warning', cannotCreateReason?.detail || 'PO này không còn đợt cần tạo DNTT (chưa duyệt / đã đủ / đang chờ đợt hiện tại).');
      return;
    }
    if (amountNum <= 0) {
      showToast('warning', 'Số tiền phải > 0.');
      return;
    }
    if (!dueDate) {
      showToast('warning', 'Chọn hạn thanh toán.');
      return;
    }
    if (missingDocTypes.length > 0) {
      showToast(
        'warning',
        `Chưa đủ chứng từ bắt buộc đợt ${nextStage.stageNumber}: ${missingDocTypeLabels.join(', ')}.`,
      );
      return;
    }
    try {
      const shouldIncludeVatDetails =
        vatLinesExpanded || hasLineOverrides || vatScope === 'full_po' || vatScope === 'custom';
      const vatLinesPayload: CreatePurchasePaymentVatLineRequest[] | undefined =
        shouldIncludeVatDetails && vatLineRows.length > 0
          ? vatLineRows.map(row => ({
              poItemId: row.poItemId,
              vatRate: row.vatRate,
              vatAmount: row.vatAmount,
            }))
          : undefined;

      const created = await createMutation.mutateAsync({
        poCode: poCode.trim(),
        invoiceNo: invoiceNo.trim() || null,
        amount: amountNum,
        vatPercent: vatPercentValue,
        vatAmount: vatAmountNum,
        dueDate,
        note: note.trim() || null,
        ...(shouldIncludeVatDetails
          ? {
              vatScope,
              ...(vatScope === 'custom' && parsedCustomVatBasePercent != null
                ? { vatBasePercent: parsedCustomVatBasePercent }
                : {}),
              ...(vatLinesPayload ? { vatLines: vatLinesPayload } : {}),
            }
          : {}),
      });
      showToast('success', `Đã tạo ${created.code}.`);
      navigate(`/purchasing/payments/${encodeURIComponent(created.code)}`, { replace: true });
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    }
  };

  const onSubmitPayment = async () => {
    if (!payment) return;
    try {
      await submitMutation.mutateAsync(payment.code);
      showToast('success', `Đã gửi ${payment.code}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không gửi được DNTT.'));
    }
  };

  const onPayPayment = async () => {
    if (!payment) return;
    try {
      await payMutation.mutateAsync(payment.code);
      showToast('success', `Đã ghi nhận thanh toán ${payment.code}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không ghi nhận được thanh toán.'));
    }
  };

  const onCancelPayment = async () => {
    if (!payment) return;
    try {
      await cancelMutation.mutateAsync(payment.code);
      showToast('success', `Đã hủy DNTT ${payment.code}.`);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không hủy được DNTT.'));
    }
  };

  const handlePoChange = (next: string) => {
    setPoCode(next);
    setAmount('');
    setVatPercent(0);
    setVatAmountInput('0');
    setVatCustomMode(false);
    setVatScope('stage');
    setSelectedVatStages([]);
    setCustomVatBasePercentInput('');
    setVatLinesExpanded(false);
    setLineVatOverrides({});
    setDueDate('');
  };

  const back = () => navigate('/purchasing/payments');
  const printDoc = () => {
    const sheet = document.querySelector('.pur-dntt__preview-sheet');
    if (sheet instanceof HTMLElement) {
      const ok = printVoucherSheet(sheet, {
        documentTitle: payment?.code || 'Giay-de-nghi-thanh-toan',
        pageSize: 'A4 portrait',
        pageMargin: '12mm',
      });
      if (ok) return;
    }
    window.print();
  };
  const viewPayment = (targetCode: string) => navigate(`/purchasing/payments/${encodeURIComponent(targetCode)}`);

  return {
    code,
    isCreate,
    canCreate,
    canSubmit,
    canPay,
    canCancel,
    poCode,
    handlePoChange,
    invoiceNo,
    setInvoiceNo,
    amount,
    preVatAmountNum: stagePreVatNum,
    vatBaseAmountNum,
    vatPercent,
    vatAmountInput,
    vatAmountNum,
    vatCustomMode,
    vatScope,
    selectedVatStages,
    customVatBasePercentInput,
    stageVatStatuses,
    vatLinesExpanded,
    setVatLinesExpanded,
    lineVatOverrides,
    vatLineRows,
    vatGroups,
    computedTotalVat,
    selectVatPreset,
    handleVatPercentChange,
    handleVatAmountChange,
    handleVatScopeChange,
    toggleVatStage,
    handleCustomVatBasePercentChange,
    handleLineVatOverrideChange,
    dueDate,
    setDueDate,
    note,
    setNote,
    orders,
    payment,
    order,
    nextStage,
    hasPoContext,
    missingDocTypes,
    missingDocTypeLabels,
    docsGateBlocked,
    poHasNoApprovedImport,
    cannotCreateReason,
    amountNum,
    previewModel,
    canSave,
    paymentQuery,
    orderQuery,
    nextStageLoading: nextStageQuery.isLoading,
    createPending: createMutation.isPending,
    submitPending: submitMutation.isPending,
    payPending: payMutation.isPending,
    cancelPending: cancelMutation.isPending,
    onSave,
    onSubmitPayment,
    onPayPayment,
    onCancelPayment,
    back,
    printDoc,
    viewPayment,
  };
}
