import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { showToast } from '../../../components/ui/Toast';
import { usePermission } from '../../../hooks/usePermission';
import { usePurchasePlan, usePurchasePlans } from '../../../hooks/usePurchasePlans';
import { useCreatePurchaseOrder } from '../../../hooks/usePurchaseOrders';
import { usePoInstallmentSettings } from '../../../hooks/usePoInstallmentSettings';
import { usePurchasePaymentDocTypes } from '../../../hooks/usePurchasePaymentDocTypes';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import { isSupplierOrderable } from '../../../lib/suppliers/supplierStatus';
import { STANDARD_PAYMENT_DOC_TYPE_FALLBACK } from '../../../services/purchasePaymentDocTypesService';
import { findSupplierByName, suppliersService, type SupplierApiDto } from '../../../services/suppliersService';
import { queryKeys } from '../../../services/queryKeys';
import { useSupplierPayableSnapshot } from '../../../hooks/useSupplierPayables';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import { addDaysIso, planKgPerUnitOf, supplierOf, unitPriceOf } from './poDetailHelpers';
import type { PoInstallmentDraft } from './PoInstallmentCreatePanels';

function resolveCanonicalSupplierName(raw: string, masterSuppliers: SupplierApiDto[]): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return findSupplierByName(masterSuppliers, trimmed)?.supplierName ?? trimmed;
}

function createInstallmentDrafts(count: number): PoInstallmentDraft[] {
  const base = Math.floor((100 / count) * 100) / 100;
  const remainder = Number((100 - base * count).toFixed(2));
  return Array.from({ length: count }, (_, index) => ({
    percent: String(Number((base + (index === 0 ? remainder : 0)).toFixed(2))),
    requiredDocTypes: [],
  }));
}

export function useCreatePurchaseOrderForm(onCreated: (code: string) => void) {
  const { has } = usePermission();
  const canViewPriceBook = has('purchasing.supplier_price_book.view');
  const createMutation = useCreatePurchaseOrder();
  const [sourceKind, setSourceKind] = useState<'plan' | 'adhoc'>('plan');
  const [planCode, setPlanCode] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [note, setNote] = useState('');
  const [selectedLineIds, setSelectedLineIds] = useState<number[]>([]);
  const [qtyByLine, setQtyByLine] = useState<Record<number, string>>({});
  const [unitPriceByLine, setUnitPriceByLine] = useState<Record<number, string>>({});
  const [vatPercentByLine, setVatPercentByLine] = useState<Record<number, string>>({});
  const [warrantyMonthsByLine, setWarrantyMonthsByLine] = useState<Record<number, string>>({});
  const [warrantyAnchorByLine, setWarrantyAnchorByLine] = useState<Record<number, string>>({});
  const [productSearch, setProductSearch] = useState('');
  const [installmentCount, setInstallmentCount] = useState(1);
  const [installments, setInstallments] = useState<PoInstallmentDraft[]>(
    () => createInstallmentDrafts(1),
  );

  const { data: plansPage, isLoading: plansLoading } = usePurchasePlans({
    page: 1,
    pageSize: 200,
    kind: sourceKind,
    status: 'approved',
    orderableOnly: true,
  });
  const { data: suppliersPage } = useQuery({
    queryKey: queryKeys.warehouseSuppliers.poCreate,
    queryFn: () => suppliersService.list({ page: 1, pageSize: 500 }),
  });
  const { data: activeDocTypes } = usePurchasePaymentDocTypes({ activeOnly: true });
  const { maxInstallments } = usePoInstallmentSettings();

  const activeDocTypeCodes = useMemo(() => {
    if (activeDocTypes !== undefined) {
      return activeDocTypes
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
        .map(d => d.code)
        .filter(Boolean);
    }
    return STANDARD_PAYMENT_DOC_TYPE_FALLBACK.map(d => d.value);
  }, [activeDocTypes]);

  const { data: plan, isLoading: planLoading, isError: planError, error: planErr } = usePurchasePlan(
    planCode || undefined,
  );

  const plans = plansPage?.items ?? [];
  const masterSuppliers = useMemo(() => suppliersPage?.items ?? [], [suppliersPage?.items]);
  const allLines = useMemo(() => plan?.lines ?? [], [plan?.lines]);

  const suppliers = useMemo(() => {
    const set = new Set<string>();
    for (const line of allLines) {
      if (line.remainingOrderableQty <= 0) continue;
      const s = resolveCanonicalSupplierName(supplierOf(line), masterSuppliers);
      if (s) set.add(s);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }, [allLines, masterSuppliers]);

  const supplierLines = useMemo(() => {
    if (!supplierName) return [];
    return allLines.filter(
      l => resolveCanonicalSupplierName(supplierOf(l), masterSuppliers) === supplierName && l.remainingOrderableQty > 0,
    );
  }, [allLines, masterSuppliers, supplierName]);

  const visibleSupplierLines = useMemo(() => {
    if (!productSearch.trim()) return supplierLines;
    return supplierLines.filter(l =>
      matchesVietnameseSearch(productSearch, l.productName, l.category, l.materialCode),
    );
  }, [supplierLines, productSearch]);

  const matchedSupplier = useMemo(
    () => findSupplierByName(masterSuppliers, supplierName),
    [masterSuppliers, supplierName],
  );

  const dueDatePreview = useMemo(
    () => (matchedSupplier ? addDaysIso(matchedSupplier.maxDebtDays) : null),
    [matchedSupplier],
  );
  const { data: payableSnapshot, isLoading: payableSnapshotLoading } = useSupplierPayableSnapshot(
    matchedSupplier?.id,
  );

  const allVisibleSelected = visibleSupplierLines.length > 0
    && visibleSupplierLines.every(l => selectedLineIds.includes(l.id));
  const someVisibleSelected = visibleSupplierLines.some(l => selectedLineIds.includes(l.id));

  const selectPlan = (next: string) => {
    setPlanCode(next);
    setSupplierName('');
    setSelectedLineIds([]);
    setQtyByLine({});
    setUnitPriceByLine({});
    setVatPercentByLine({});
    setWarrantyMonthsByLine({});
    setWarrantyAnchorByLine({});
    setProductSearch('');
  };

  const selectSourceKind = (next: 'plan' | 'adhoc') => {
    setSourceKind(next);
    selectPlan('');
  };

  const selectSupplier = (next: string) => {
    setSupplierName(next);
    setSelectedLineIds([]);
    setQtyByLine({});
    setUnitPriceByLine({});
    setVatPercentByLine({});
    setWarrantyMonthsByLine({});
    setWarrantyAnchorByLine({});
    setProductSearch('');
  };

  const toggleLine = (id: number, checked: boolean) => {
    setSelectedLineIds(prev => (checked ? [...prev, id] : prev.filter(x => x !== id)));
    if (checked) {
      const line = supplierLines.find(l => l.id === id);
      if (line) {
        setQtyByLine(prev => ({ ...prev, [id]: String(line.remainingOrderableQty) }));
        setUnitPriceByLine(prev => ({ ...prev, [id]: prev[id] ?? String(unitPriceOf(line)) }));
        setVatPercentByLine(prev => ({ ...prev, [id]: prev[id] ?? '0' }));
        setWarrantyMonthsByLine(prev => ({ ...prev, [id]: prev[id] ?? '0' }));
        setWarrantyAnchorByLine(prev => ({ ...prev, [id]: prev[id] ?? 'delivery' }));
      }
    }
  };

  const toggleSelectAllVisible = (checked: boolean) => {
    const visibleIds = visibleSupplierLines.map(l => l.id);
    if (checked) {
      setSelectedLineIds(prev => [...new Set([...prev, ...visibleIds])]);
      setQtyByLine(prev => {
        const next = { ...prev };
        for (const line of visibleSupplierLines) {
          next[line.id] = next[line.id] ?? String(line.remainingOrderableQty);
        }
        return next;
      });
      setUnitPriceByLine(prev => {
        const next = { ...prev };
        for (const line of visibleSupplierLines) {
          next[line.id] = next[line.id] ?? String(unitPriceOf(line));
        }
        return next;
      });
      setVatPercentByLine(prev => {
        const next = { ...prev };
        for (const line of visibleSupplierLines) {
          next[line.id] = next[line.id] ?? '0';
        }
        return next;
      });
      setWarrantyMonthsByLine(prev => {
        const next = { ...prev };
        for (const line of visibleSupplierLines) {
          next[line.id] = next[line.id] ?? '0';
        }
        return next;
      });
      setWarrantyAnchorByLine(prev => {
        const next = { ...prev };
        for (const line of visibleSupplierLines) {
          next[line.id] = next[line.id] ?? 'delivery';
        }
        return next;
      });
    } else {
      setSelectedLineIds(prev => prev.filter(id => !visibleIds.includes(id)));
    }
  };

  const changeInstallmentCount = (count: number) => {
    const nextCount = Math.max(1, Math.min(maxInstallments, Math.trunc(count) || 1));
    setInstallmentCount(nextCount);
    setInstallments(createInstallmentDrafts(nextCount));
  };

  const changeInstallmentPercent = (index: number, value: string) => {
    setInstallments(prev => prev.map((item, itemIndex) => (
      itemIndex === index ? { ...item, percent: value } : item
    )));
  };

  const addInstallmentDocType = (index: number) => {
    setInstallments(prev => prev.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const nextType = activeDocTypeCodes.find(
        type => !item.requiredDocTypes.includes(type),
      ) ?? activeDocTypeCodes[0] ?? 'OTHER';
      return { ...item, requiredDocTypes: [...item.requiredDocTypes, nextType] };
    }));
  };

  const changeInstallmentDocType = (
    installmentIndex: number,
    docIndex: number,
    value: string,
  ) => {
    setInstallments(prev => prev.map((item, itemIndex) => {
      if (itemIndex !== installmentIndex) return item;
      return {
        ...item,
        requiredDocTypes: item.requiredDocTypes.map(
          (docType, currentDocIndex) => currentDocIndex === docIndex ? value : docType,
        ),
      };
    }));
  };

  const removeInstallmentDocType = (installmentIndex: number, docIndex: number) => {
    setInstallments(prev => prev.map((item, itemIndex) => (
      itemIndex === installmentIndex
        ? {
            ...item,
            requiredDocTypes: item.requiredDocTypes.filter((_, index) => index !== docIndex),
          }
        : item
    )));
  };

  const submit = async () => {
    if (!planCode) {
      showToast('warning', sourceKind === 'adhoc'
        ? 'Vui lòng chọn phiếu mua hàng phát sinh.'
        : 'Vui lòng chọn mã KHMH.');
      return;
    }
    if (!supplierName) {
      showToast('warning', 'Vui lòng chọn nhà cung cấp theo phiếu nguồn.');
      return;
    }
    if (!matchedSupplier) {
      showToast(
        'error',
        `Không đối chiếu được NCC "${supplierName}" với danh mục. Vào Nhà cung cấp → Nhà cung cấp để tạo/sửa NCC (đúng tên + hạn công nợ).`,
      );
      return;
    }
    if (matchedSupplier.isBlacklisted) {
      showToast('error', `NCC "${supplierName}" đang blacklist, không thể tạo PO.`);
      return;
    }
    if (!isSupplierOrderable(matchedSupplier)) {
      showToast(
        'error',
        `NCC "${supplierName}" chưa được sếp duyệt. Vào Nhà cung cấp để duyệt trước khi đặt hàng.`,
      );
      return;
    }
    if (selectedLineIds.length === 0) {
      showToast('warning', 'Chọn ít nhất một dòng hàng.');
      return;
    }

    const unitPriceMap = new Map<number, number>();
    const vatPercentMap = new Map<number, number>();
    for (const id of selectedLineIds) {
      const line = supplierLines.find(l => l.id === id)!;
      const defaultPrice = unitPriceOf(line);
      const rawPrice = unitPriceByLine[id] ?? String(defaultPrice);
      const trimmedPrice = rawPrice.trim();
      if (!trimmedPrice) {
        showToast('warning', 'Vui lòng nhập đơn giá hợp lệ.');
        return;
      }
      let unitPrice: number;
      if (trimmedPrice === String(defaultPrice)) {
        unitPrice = defaultPrice;
      } else if (/^-?\d+(?:\.\d+)?$/.test(trimmedPrice)) {
        unitPrice = Number(trimmedPrice);
      } else if (!/\d/.test(trimmedPrice)) {
        unitPrice = Number.NaN;
      } else {
        unitPrice = parseCurrencyInput(trimmedPrice);
      }
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        showToast('warning', 'Đơn giá không hợp lệ.');
        return;
      }
      unitPriceMap.set(id, unitPrice);

      const rawVat = String(vatPercentByLine[id] ?? '0').trim().replace(',', '.');
      const vatPercent = rawVat === '' ? 0 : Number(rawVat);
      if (!Number.isFinite(vatPercent) || vatPercent < 0 || vatPercent > 100) {
        showToast('warning', 'Thuế suất VAT (%) mỗi dòng phải từ 0 đến 100.');
        return;
      }
      vatPercentMap.set(id, vatPercent);
    }

    const lines = selectedLineIds.map(id => {
      const line = supplierLines.find(l => l.id === id)!;
      const qty = Number(String(qtyByLine[id] ?? '').replace(/[^\d.-]/g, '')) || 0;
      return {
        planLineId: id,
        qty,
        unitPrice: unitPriceMap.get(id)!,
        vatPercent: vatPercentMap.get(id) ?? 0,
        note: line.lineNote ?? null,
        warrantyMonths: Math.max(0, Math.min(120, Number(warrantyMonthsByLine[id] ?? 0) || 0)),
        warrantyAnchorType: warrantyAnchorByLine[id] || 'delivery',
        kgPerUnit: planKgPerUnitOf(line) ?? undefined,
      };
    });

    if (lines.some(l => l.qty <= 0)) {
      showToast('warning', 'Số lượng đặt phải lớn hơn 0.');
      return;
    }

    const installmentPercents = installments.map(item => Number(item.percent));
    if (installments.length < 1) {
      showToast('warning', 'PO phải có ít nhất một đợt thanh toán.');
      return;
    }
    if (installmentPercents.some(percent => !Number.isFinite(percent) || percent <= 0 || percent > 100)) {
      showToast('warning', 'Tỷ lệ mỗi đợt phải lớn hơn 0 và không vượt quá 100%.');
      return;
    }
    const installmentTotal = installmentPercents.reduce((sum, percent) => sum + percent, 0);
    if (Math.abs(installmentTotal - 100) >= 0.001) {
      showToast('warning', 'Tổng tỷ lệ các đợt thanh toán phải bằng 100%.');
      return;
    }
    if (installments.some(item => item.requiredDocTypes.length === 0)) {
      showToast('warning', 'Mỗi đợt thanh toán phải có ít nhất một loại chứng từ bắt buộc.');
      return;
    }

    try {
      const created = await createMutation.mutateAsync({
        planCode,
        supplierId: matchedSupplier.id,
        note: note.trim() || null,
        lines,
        // BE: chỉ một trong hai — gửi chi tiết đợt (có % + chứng từ), không kèm installmentCount
        installments: installments.map((item, index) => ({
          stageNumber: index + 1,
          percent: Number(item.percent),
          requiredDocTypes: [...new Set(item.requiredDocTypes)],
        })),
      });
      showToast('success', `Đã tạo PO ${created.code}.`);
      onCreated(created.code);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không tạo được đơn hàng.'));
    }
  };

  return {
    createPending: createMutation.isPending,
    sourceKind,
    selectSourceKind,
    plans,
    plansLoading,
    plan,
    planLoading,
    planError,
    planErr,
    planCode,
    supplierName,
    suppliers,
    note,
    setNote,
    productSearch,
    setProductSearch,
    selectedLineIds,
    qtyByLine,
    setQtyByLine,
    unitPriceByLine,
    setUnitPriceByLine,
    vatPercentByLine,
    setVatPercentByLine,
    warrantyMonthsByLine,
    setWarrantyMonthsByLine,
    warrantyAnchorByLine,
    setWarrantyAnchorByLine,
    installmentCount,
    maxInstallments,
    installments,
    supplierLines,
    visibleSupplierLines,
    matchedSupplier,
    dueDatePreview,
    payableSnapshot,
    payableSnapshotLoading,
    canViewPriceBook,
    allVisibleSelected,
    someVisibleSelected,
    selectPlan,
    selectSupplier,
    toggleLine,
    toggleSelectAllVisible,
    changeInstallmentCount,
    changeInstallmentPercent,
    addInstallmentDocType,
    changeInstallmentDocType,
    removeInstallmentDocType,
    submit,
  };
}
