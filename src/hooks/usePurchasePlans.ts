import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  purchasePlansService,
  type PurchasePlanListParams,
} from '../services/purchasePlansService';
import { queryKeys } from '../services/queryKeys';
import type {
  CreatePurchasePlanLineRequest,
  CreatePurchasePlanRequest,
  CreatePurchasePlanRevisionRequest,
  PurchasePlanApiDto,
  PurchasePlanDetailApiDto,
  PurchasePlanImportConfirmRequest,
  PurchasePlanLineApiDto,
  PurchasePlanLineQuoteApiDto,
  PurchasePlanLineType,
  PurchasePlanPagedApiDto,
  PurchasePlanRevisionApiDto,
  PurchasePlanRevisionLineApiDto,
  SupplierMaterialRiskLookupRequest,
  UpdatePurchasePlanRequest,
  UpdatePurchasePlanRevisionLineRequest,
  UpdatePurchasePlanRevisionRequest,
} from '../types/api/purchasingApi';

const OPTIMISTIC_CREATE_PLAN_CODE = 'Đang tạo…';

type PlanListCacheData = PurchasePlanApiDto[] | PurchasePlanPagedApiDto;
type CreatePlanListSnapshot = Array<[QueryKey, PlanListCacheData]>;

type PlanCacheSnapshot = {
  detail?: PurchasePlanDetailApiDto;
  revisions?: PurchasePlanRevisionApiDto[];
  lists: Array<[QueryKey, PlanListCacheData]>;
};

function matchesPlanCode(value: unknown, code: string): boolean {
  return typeof value === 'string' && value.toLowerCase() === code.toLowerCase();
}

function isDeletedPurchasePlanQuery(queryKey: readonly unknown[], code: string): boolean {
  if (queryKey[0] !== 'purchasePlans') return false;
  if (queryKey[1] === 'variance') {
    return matchesPlanCode(queryKey[2], code);
  }
  return matchesPlanCode(queryKey[1], code);
}

function isPurchasePlanListQueryKey(queryKey: readonly unknown[]): boolean {
  if (queryKey[0] !== 'purchasePlans') return false;
  if (queryKey.length === 1) return true;
  if (queryKey[1] === 'variance' || queryKey[1] === 'supplier-material-risks') return false;
  if (queryKey.length >= 3 && queryKey[2] === 'revisions') return false;
  if (queryKey.length === 2 && typeof queryKey[1] === 'string') return false;
  return true;
}

function isPlanListCacheData(data: unknown): data is PlanListCacheData {
  if (Array.isArray(data)) return true;
  return (
    typeof data === 'object'
    && data !== null
    && 'items' in data
    && Array.isArray((data as { items?: unknown }).items)
  );
}

function patchPlanDetailCache(
  qc: QueryClient,
  code: string,
  updater: (old: PurchasePlanDetailApiDto) => PurchasePlanDetailApiDto,
) {
  qc.setQueryData<PurchasePlanDetailApiDto>(queryKeys.purchasePlans.detail(code), old =>
    old ? updater(old) : old,
  );
}

function patchPlanRevisionsCache(
  qc: QueryClient,
  code: string,
  updater: (old: PurchasePlanRevisionApiDto[]) => PurchasePlanRevisionApiDto[],
) {
  qc.setQueryData<PurchasePlanRevisionApiDto[]>(queryKeys.purchasePlans.revisions(code), old =>
    old ? updater(old) : old,
  );
}

function applyListPatch(
  data: PlanListCacheData,
  patchItems: (items: PurchasePlanApiDto[]) => PurchasePlanApiDto[],
): PlanListCacheData {
  if (Array.isArray(data)) {
    return patchItems(data);
  }
  if ('items' in data && Array.isArray(data.items)) {
    const nextItems = patchItems(data.items);
    const removedCount = data.items.length - nextItems.length;
    return {
      ...data,
      items: nextItems,
      ...(removedCount > 0 && typeof data.totalCount === 'number'
        ? { totalCount: Math.max(0, data.totalCount - removedCount) }
        : {}),
    };
  }
  return data;
}

function prependToListCache(
  data: PlanListCacheData,
  item: PurchasePlanApiDto,
): PlanListCacheData {
  if (Array.isArray(data)) {
    return [item, ...data];
  }
  if ('items' in data && Array.isArray(data.items)) {
    return {
      ...data,
      items: [item, ...data.items],
      ...(typeof data.totalCount === 'number'
        ? { totalCount: data.totalCount + 1 }
        : {}),
    };
  }
  return data;
}

function resolveLineAmount(
  qty: number,
  unitPrice?: number | null,
  kgPerUnit?: number | null,
  explicitAmount?: number | null,
): number | null {
  if (explicitAmount != null && Number.isFinite(explicitAmount)) return explicitAmount;
  if (qty > 0 && unitPrice != null && Number.isFinite(unitPrice) && unitPrice > 0) {
    const mult = kgPerUnit != null && Number.isFinite(kgPerUnit) && kgPerUnit > 0 ? qty * kgPerUnit : qty;
    return Math.round(mult * unitPrice * 100) / 100;
  }
  return null;
}

type LineAmountsInput = {
  quantity: number;
  kgPerUnit?: number | null;
  budgetUnitPrice?: number | null;
  budgetAmount?: number | null;
  proposalKgPerUnit?: number | null;
  proposalUnitPrice?: number | null;
  proposalAmount?: number | null;
  purchaseKgPerUnit?: number | null;
  purchaseUnitPrice?: number | null;
  purchaseAmount?: number | null;
  selectedUnitPrice?: number | null;
  selectedKgPerUnit?: number | null;
  selectedAmount?: number | null;
};

function computePlanStageTotals(lines: readonly LineAmountsInput[] | null | undefined) {
  let budgetTotal = 0;
  let proposalTotal = 0;
  let purchaseTotal = 0;
  for (const l of lines ?? []) {
    const qty = l.quantity ?? 0;
    budgetTotal += resolveLineAmount(qty, l.budgetUnitPrice, l.kgPerUnit, l.budgetAmount) ?? 0;
    proposalTotal += resolveLineAmount(qty, l.proposalUnitPrice, l.proposalKgPerUnit, l.proposalAmount) ?? 0;
    const selectedAmt = resolveLineAmount(qty, l.selectedUnitPrice, l.selectedKgPerUnit, l.selectedAmount);
    const purchaseAmt = resolveLineAmount(qty, l.purchaseUnitPrice, l.purchaseKgPerUnit, l.purchaseAmount);
    purchaseTotal += (selectedAmt ?? purchaseAmt) ?? 0;
  }
  return { budgetTotal, proposalTotal, purchaseTotal };
}

function doesListParamsMatchNewPlan(
  queryKey: QueryKey,
  meta: { kind: string; targetScope: string; projectCode?: string | null },
): boolean {
  if (!isPurchasePlanListQueryKey(queryKey)) return false;
  const rawParams = queryKey[1];
  const params =
    rawParams && typeof rawParams === 'object' ? (rawParams as PurchasePlanListParams) : {};
  if (params.kind && params.kind !== 'all' && params.kind !== meta.kind) return false;
  if (params.targetScope && params.targetScope !== 'all' && params.targetScope !== meta.targetScope) {
    return false;
  }
  if (params.status && params.status !== 'draft') return false;
  if (params.projectCode && params.projectCode !== (meta.projectCode ?? '')) return false;
  if (params.page != null && params.page > 1) return false;
  return true;
}

async function prepareCreatePlanOptimistic(
  qc: QueryClient,
  meta: {
    kind: string;
    targetScope: string;
    projectCode?: string | null;
    note?: string | null;
    lines?: readonly LineAmountsInput[] | null;
  },
): Promise<CreatePlanListSnapshot> {
  await Promise.all([
    qc.cancelQueries({ queryKey: queryKeys.purchasePlans.all }),
    qc.cancelQueries({ queryKey: queryKeys.factoryPurchasing.all }),
  ]);

  const listEntries = qc
    .getQueriesData<unknown>({ queryKey: queryKeys.purchasePlans.all })
    .filter(
      (entry): entry is [QueryKey, PlanListCacheData] =>
        doesListParamsMatchNewPlan(entry[0], meta) && isPlanListCacheData(entry[1]),
    );

  const { budgetTotal, proposalTotal, purchaseTotal } = computePlanStageTotals(meta.lines);
  const provisional: PurchasePlanApiDto = {
    code: OPTIMISTIC_CREATE_PLAN_CODE,
    projectCode: meta.projectCode ?? '',
    projectName: null,
    createdAt: new Date().toISOString(),
    budgetTotal,
    proposalTotal,
    purchaseTotal,
    paidTotal: 0,
    status: 'draft',
    kind: meta.kind,
    note: meta.note ?? null,
    revisionNumber: 1,
    currentRevisionNumber: 1,
    isLatestRevision: true,
    revisionCount: 1,
    targetScope: meta.targetScope,
    isUsed: false,
    lineCount: meta.lines?.length ?? 0,
  };

  for (const [key, data] of listEntries) {
    qc.setQueryData<PlanListCacheData>(key, prependToListCache(data, provisional));
  }

  return listEntries;
}

function finalizeCreatePlanSuccess(qc: QueryClient, created: PurchasePlanDetailApiDto) {
  qc.setQueryData(queryKeys.purchasePlans.detail(created.code), created);
  const listEntries = qc
    .getQueriesData<unknown>({ queryKey: queryKeys.purchasePlans.all })
    .filter(
      (entry): entry is [QueryKey, PlanListCacheData] =>
        isPurchasePlanListQueryKey(entry[0]) && isPlanListCacheData(entry[1]),
    );
  for (const [key, data] of listEntries) {
    qc.setQueryData<PlanListCacheData>(
      key,
      applyListPatch(data, items =>
        items.map(item => (item.code === OPTIMISTIC_CREATE_PLAN_CODE ? created : item)),
      ),
    );
  }
}

function rollbackCreatePlanLists(qc: QueryClient, snapshot?: CreatePlanListSnapshot) {
  if (!snapshot) return;
  for (const [key, data] of snapshot) {
    qc.setQueryData(key, data);
  }
}

function matchExistingPlanLine(
  req: CreatePurchasePlanLineRequest,
  existingLines: readonly PurchasePlanLineApiDto[],
  usedIds: Set<number>,
): PurchasePlanLineApiDto | undefined {
  if (req.sourcePlanLineId != null) {
    const bySource = existingLines.find(
      l => !usedIds.has(l.id) && (l.id === req.sourcePlanLineId || l.sourcePlanLineId === req.sourcePlanLineId),
    );
    if (bySource) {
      usedIds.add(bySource.id);
      return bySource;
    }
  }
  const normCode = req.materialCode?.trim().toLowerCase() ?? '';
  if (normCode) {
    const byCode = existingLines.find(
      l => !usedIds.has(l.id) && (l.materialCode?.trim().toLowerCase() ?? '') === normCode,
    );
    if (byCode) {
      usedIds.add(byCode.id);
      return byCode;
    }
  }
  const normName = req.productName.trim().toLowerCase();
  if (normName) {
    const byName = existingLines.find(
      l => !usedIds.has(l.id) && l.productName.trim().toLowerCase() === normName,
    );
    if (byName) {
      usedIds.add(byName.id);
      return byName;
    }
  }
  return undefined;
}

function convertCreateLinesToDetailLines(
  reqLines: readonly CreatePurchasePlanLineRequest[],
  existingLines: readonly PurchasePlanLineApiDto[],
): PurchasePlanLineApiDto[] {
  const usedIds = new Set<number>();
  return reqLines.map((req, idx) => {
    const existing = matchExistingPlanLine(req, existingLines, usedIds);
    const orderedQty = existing?.orderedQty ?? 0;
    const quotes: PurchasePlanLineQuoteApiDto[] = req.quotes
      ? req.quotes.map((q, qi) => ({
          id: existing?.quotes?.[qi]?.id ?? -(qi + 1),
          sortOrder: q.sortOrder ?? qi + 1,
          kgPerUnit: q.kgPerUnit ?? null,
          unitPrice: q.unitPrice ?? null,
          amount: q.amount ?? null,
          supplierName: q.supplierName ?? null,
          note: q.note ?? null,
          status: q.status ?? null,
        }))
      : (existing?.quotes ?? []);

    return {
      id: existing?.id ?? -(idx + 1),
      lineNo: idx + 1,
      lineType: (req.lineType as PurchasePlanLineType | undefined) ?? existing?.lineType ?? 'material',
      materialCode: req.materialCode ?? null,
      productName: req.productName,
      unit: req.unit,
      quantity: req.quantity,
      systemName: req.systemName ?? null,
      category: req.category ?? null,
      materialGroup: req.materialGroup ?? null,
      spec: req.spec ?? null,
      description: req.description ?? null,
      lineNote: req.lineNote ?? null,
      kgPerUnit: req.kgPerUnit ?? null,
      purchaseStatus: req.purchaseStatus ?? existing?.purchaseStatus ?? null,
      statusNote: req.statusNote ?? existing?.statusNote ?? null,
      budgetUnitPrice: req.budgetUnitPrice ?? null,
      budgetAmount: resolveLineAmount(req.quantity, req.budgetUnitPrice, req.kgPerUnit, req.budgetAmount),
      proposalKgPerUnit: req.proposalKgPerUnit ?? null,
      proposalUnitPrice: req.proposalUnitPrice ?? null,
      proposalAmount: resolveLineAmount(req.quantity, req.proposalUnitPrice, req.proposalKgPerUnit, req.proposalAmount),
      proposalSupplierName: req.proposalSupplierName ?? null,
      proposalNote: req.proposalNote ?? null,
      proposalStatus: req.proposalStatus ?? null,
      requiredDate: req.requiredDate ?? null,
      orderedDate: req.orderedDate ?? null,
      expectedDeliveryDate: req.expectedDeliveryDate ?? null,
      actualReceiptDate: req.actualReceiptDate ?? null,
      deliveryNote: req.deliveryNote ?? null,
      purchaseKgPerUnit: req.purchaseKgPerUnit ?? null,
      purchaseUnitPrice: req.purchaseUnitPrice ?? null,
      purchaseAmount: resolveLineAmount(req.quantity, req.purchaseUnitPrice, req.purchaseKgPerUnit, req.purchaseAmount),
      purchaseSupplierName: req.purchaseSupplierName ?? null,
      purchaseNote: req.purchaseNote ?? null,
      selectedUnitPrice: req.selectedUnitPrice ?? null,
      selectedKgPerUnit: req.selectedKgPerUnit ?? null,
      selectedAmount: resolveLineAmount(req.quantity, req.selectedUnitPrice, req.selectedKgPerUnit, req.selectedAmount),
      selectedSupplierName: req.selectedSupplierName ?? null,
      selectionReason: req.selectionReason ?? null,
      sourcePlanLineId: req.sourcePlanLineId ?? existing?.sourcePlanLineId ?? null,
      orderedQty,
      receivedQty: existing?.receivedQty ?? 0,
      defectQty: existing?.defectQty ?? 0,
      remainingOrderableQty: Math.max(0, req.quantity - orderedQty),
      factoryIssuedQty: existing?.factoryIssuedQty ?? 0,
      generalIssuedQty: existing?.generalIssuedQty ?? 0,
      pos: existing?.pos ?? null,
      quotes,
    };
  });
}

function mapPlanLinesToRevisionLines(
  lines: readonly PurchasePlanLineApiDto[] | undefined,
): PurchasePlanRevisionLineApiDto[] {
  return (lines ?? []).map((l, idx) => ({
    planLineId: l.id,
    lineNo: l.lineNo ?? idx + 1,
    lineType: l.lineType ?? 'material',
    systemName: l.systemName ?? null,
    category: l.category ?? null,
    materialGroup: l.materialGroup ?? null,
    materialCode: l.materialCode ?? null,
    productName: l.productName,
    spec: l.spec ?? null,
    description: l.description ?? null,
    unit: l.unit,
    quantity: l.quantity,
    kgPerUnit: l.kgPerUnit ?? null,
    budgetUnitPrice: l.budgetUnitPrice ?? null,
    budgetAmount: l.budgetAmount ?? null,
    proposalKgPerUnit: l.proposalKgPerUnit ?? null,
    proposalUnitPrice: l.proposalUnitPrice ?? null,
    proposalAmount: l.proposalAmount ?? null,
    proposalSupplierName: l.proposalSupplierName ?? null,
    proposalNote: l.proposalNote ?? null,
    proposalStatus: l.proposalStatus ?? null,
    purchaseKgPerUnit: l.purchaseKgPerUnit ?? null,
    purchaseUnitPrice: l.purchaseUnitPrice ?? null,
    purchaseAmount: l.purchaseAmount ?? null,
    purchaseSupplierName: l.purchaseSupplierName ?? null,
    purchaseNote: l.purchaseNote ?? null,
    selectedUnitPrice: l.selectedUnitPrice ?? null,
    selectedKgPerUnit: l.selectedKgPerUnit ?? null,
    selectedAmount: l.selectedAmount ?? null,
    selectedSupplierName: l.selectedSupplierName ?? null,
    selectionReason: l.selectionReason ?? null,
    requiredDate: l.requiredDate ?? null,
    expectedDeliveryDate: l.expectedDeliveryDate ?? null,
    lineNote: l.lineNote ?? null,
    orderedQty: l.orderedQty ?? 0,
    receivedQty: l.receivedQty ?? 0,
    defectQty: l.defectQty ?? 0,
    factoryIssuedQty: l.factoryIssuedQty ?? 0,
    generalIssuedQty: l.generalIssuedQty ?? 0,
  }));
}

function convertRevisionUpdateLines(
  reqLines: readonly UpdatePurchasePlanRevisionLineRequest[],
  existingLines: readonly PurchasePlanRevisionLineApiDto[],
): PurchasePlanRevisionLineApiDto[] {
  const usedPlanLineIds = new Set<number>();
  return reqLines.map((req, idx) => {
    const existing =
      req.planLineId != null
        ? existingLines.find(
            l => l.planLineId != null && l.planLineId === req.planLineId && !usedPlanLineIds.has(l.planLineId),
          )
        : undefined;
    if (existing?.planLineId != null) usedPlanLineIds.add(existing.planLineId);
    const budgetAmount = resolveLineAmount(req.quantity, req.budgetUnitPrice, req.kgPerUnit, null) ?? 0;
    return {
      planLineId: req.planLineId ?? null,
      lineNo: idx + 1,
      lineType: req.lineType ?? existing?.lineType ?? 'material',
      systemName: req.systemName ?? null,
      category: req.category ?? null,
      materialGroup: req.materialGroup ?? null,
      materialCode: req.materialCode ?? null,
      productName: req.productName,
      spec: req.spec ?? null,
      description: req.description ?? null,
      unit: req.unit,
      quantity: req.quantity,
      kgPerUnit: req.kgPerUnit ?? null,
      budgetUnitPrice: req.budgetUnitPrice ?? null,
      budgetAmount,
      proposalKgPerUnit: req.proposalKgPerUnit ?? null,
      proposalUnitPrice: req.proposalUnitPrice ?? null,
      proposalAmount: req.proposalAmount ?? null,
      proposalSupplierName: req.proposalSupplierName ?? null,
      proposalNote: req.proposalNote ?? null,
      proposalStatus: req.proposalStatus ?? null,
      purchaseKgPerUnit: req.purchaseKgPerUnit ?? null,
      purchaseUnitPrice: req.purchaseUnitPrice ?? null,
      purchaseAmount: req.purchaseAmount ?? null,
      purchaseSupplierName: req.purchaseSupplierName ?? null,
      purchaseNote: req.purchaseNote ?? null,
      selectedUnitPrice: req.selectedUnitPrice ?? null,
      selectedKgPerUnit: req.selectedKgPerUnit ?? null,
      selectedAmount: req.selectedAmount ?? null,
      selectedSupplierName: req.selectedSupplierName ?? null,
      selectionReason: req.selectionReason ?? null,
      requiredDate: req.requiredDate ?? null,
      expectedDeliveryDate: req.expectedDeliveryDate ?? null,
      lineNote: req.lineNote ?? null,
      orderedQty: existing?.orderedQty ?? 0,
      receivedQty: existing?.receivedQty ?? 0,
      defectQty: existing?.defectQty ?? 0,
      factoryIssuedQty: existing?.factoryIssuedQty ?? 0,
      generalIssuedQty: req.generalIssuedQty ?? existing?.generalIssuedQty ?? 0,
    };
  });
}

function rollbackPlanCaches(qc: QueryClient, code: string, snapshot?: PlanCacheSnapshot) {
  if (!snapshot) return;
  if ('detail' in snapshot) {
    qc.setQueryData(queryKeys.purchasePlans.detail(code), snapshot.detail);
  }
  if ('revisions' in snapshot) {
    qc.setQueryData(queryKeys.purchasePlans.revisions(code), snapshot.revisions);
  }
  for (const [key, data] of snapshot.lists) {
    qc.setQueryData(key, data);
  }
}

async function preparePlanOptimistic(
  qc: QueryClient,
  code: string,
  options: {
    patchDetail?: (
      old: PurchasePlanDetailApiDto,
      revisions: PurchasePlanRevisionApiDto[] | undefined,
    ) => PurchasePlanDetailApiDto;
    patchListItems?: (
      items: PurchasePlanApiDto[],
      revisions: PurchasePlanRevisionApiDto[] | undefined,
    ) => PurchasePlanApiDto[];
    patchRevisions?: (old: PurchasePlanRevisionApiDto[]) => PurchasePlanRevisionApiDto[];
  },
): Promise<PlanCacheSnapshot> {
  const detailKey = queryKeys.purchasePlans.detail(code);
  const revisionsKey = queryKeys.purchasePlans.revisions(code);
  await Promise.all([
    qc.cancelQueries({ queryKey: detailKey }),
    qc.cancelQueries({ queryKey: revisionsKey }),
    qc.cancelQueries({ queryKey: queryKeys.purchasePlans.all }),
    qc.cancelQueries({ queryKey: queryKeys.factoryPurchasing.all }),
  ]);

  const prevDetail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
  const prevRevisions = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revisionsKey);
  const listEntries = qc
    .getQueriesData<unknown>({ queryKey: queryKeys.purchasePlans.all })
    .filter(
      (entry): entry is [QueryKey, PlanListCacheData] =>
        isPurchasePlanListQueryKey(entry[0]) && isPlanListCacheData(entry[1]),
    );

  const snapshot: PlanCacheSnapshot = {
    detail: prevDetail,
    revisions: prevRevisions,
    lists: listEntries,
  };

  if (options.patchDetail) {
    const patchDetail = options.patchDetail;
    patchPlanDetailCache(qc, code, old => patchDetail(old, prevRevisions));
  }
  if (options.patchListItems) {
    const patchListItems = options.patchListItems;
    for (const [key, data] of listEntries) {
      qc.setQueryData<PlanListCacheData>(
        key,
        applyListPatch(data, items => patchListItems(items, prevRevisions)),
      );
    }
  }
  if (options.patchRevisions) {
    patchPlanRevisionsCache(qc, code, options.patchRevisions);
  }

  return snapshot;
}

function patchMatchingPlanItem(
  items: PurchasePlanApiDto[],
  code: string,
  updater: (item: PurchasePlanApiDto) => PurchasePlanApiDto,
): PurchasePlanApiDto[] {
  return items.map(item => (matchesPlanCode(item.code, code) ? updater(item) : item));
}

function updatePlanRevisionItem(
  revisions: PurchasePlanRevisionApiDto[],
  revisionId: number,
  updater: (rev: PurchasePlanRevisionApiDto) => PurchasePlanRevisionApiDto,
): PurchasePlanRevisionApiDto[] {
  return revisions.map(rev => (rev.id === revisionId ? updater(rev) : rev));
}

export function usePurchasePlans(
  params: PurchasePlanListParams = {},
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: [...queryKeys.purchasePlans.all, params] as const,
    queryFn: () => purchasePlansService.list(params),
    enabled: options?.enabled,
    staleTime: options?.staleTime,
  });
}

export function usePurchasePlan(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchasePlans.detail(code ?? ''),
    queryFn: () => purchasePlansService.getByCode(code as string),
    enabled: Boolean(code),
  });
}

export function useCreatePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePurchasePlanRequest) => purchasePlansService.create(body),
    onMutate: body =>
      prepareCreatePlanOptimistic(qc, {
        kind: body.kind ?? 'plan',
        targetScope: body.targetScope ?? 'project',
        projectCode: body.projectCode,
        note: body.note,
        lines: body.lines,
      }),
    onSuccess: created => finalizeCreatePlanSuccess(qc, created),
    onError: (_err, _vars, ctx) => rollbackCreatePlanLists(qc, ctx),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

export function useUpdatePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: UpdatePurchasePlanRequest }) =>
      purchasePlansService.update(code, body),
    onMutate: ({ code, body }) => {
      const hasLines = Array.isArray(body.lines);
      const totals = hasLines ? computePlanStageTotals(body.lines) : null;
      return preparePlanOptimistic(qc, code, {
        patchDetail: old => {
          const nextLines = hasLines
            ? convertCreateLinesToDetailLines(body.lines!, old.lines)
            : old.lines;
          return {
            ...old,
            ...(body.note !== undefined ? { note: body.note } : {}),
            ...(body.status !== undefined && body.status !== null ? { status: body.status } : {}),
            ...(totals
              ? {
                  lines: nextLines,
                  budgetTotal: totals.budgetTotal,
                  proposalTotal: totals.proposalTotal,
                  purchaseTotal: totals.purchaseTotal,
                  lineCount: nextLines.length,
                }
              : {}),
          };
        },
        patchListItems: items =>
          patchMatchingPlanItem(items, code, item => ({
            ...item,
            ...(body.note !== undefined ? { note: body.note } : {}),
            ...(body.status !== undefined && body.status !== null ? { status: body.status } : {}),
            ...(totals
              ? {
                  budgetTotal: totals.budgetTotal,
                  proposalTotal: totals.proposalTotal,
                  purchaseTotal: totals.purchaseTotal,
                  lineCount: body.lines!.length,
                }
              : {}),
          })),
      });
    },
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_data, _err, vars) => invalidatePlan(qc, vars.code),
  });
}

export function useDeletePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.delete(code),
    onMutate: code =>
      preparePlanOptimistic(qc, code, {
        patchListItems: items => items.filter(item => !matchesPlanCode(item.code, code)),
      }),
    onError: (_err, code, ctx) => rollbackPlanCaches(qc, code, ctx),
    onSettled: async (_data, error, code) => {
      if (error) {
        await qc.invalidateQueries({
          queryKey: queryKeys.purchasePlans.all,
          predicate: q => q.queryKey[1] !== 'supplier-material-risks',
        });
        qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
        qc.invalidateQueries({ queryKey: queryKeys.purchaseEstimates.all });
        return;
      }
      await qc.cancelQueries({
        predicate: q => isDeletedPurchasePlanQuery(q.queryKey, code),
      });
      await qc.invalidateQueries({
        predicate: q => isDeletedPurchasePlanQuery(q.queryKey, code),
        refetchType: 'none',
      });
      qc.removeQueries({
        predicate: q => isDeletedPurchasePlanQuery(q.queryKey, code),
        type: 'inactive',
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.purchasePlans.all,
        predicate: q =>
          !isDeletedPurchasePlanQuery(q.queryKey, code) &&
          q.queryKey[1] !== 'supplier-material-risks',
      });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
      qc.invalidateQueries({ queryKey: queryKeys.purchaseEstimates.all });
    },
  });
}

export function usePurchasePlanImportTemplate() {
  return useMutation({
    mutationFn: () => purchasePlansService.downloadImportTemplate(),
  });
}

export function usePurchasePlanImportPreview() {
  return useMutation({
    mutationFn: ({ projectCode, file }: { projectCode: string; file: File }) =>
      purchasePlansService.importPreview(projectCode, file),
  });
}

export function usePurchasePlanImportConfirm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PurchasePlanImportConfirmRequest) => purchasePlansService.importConfirm(body),
    onMutate: body => {
      const validLines = (body.lines ?? []).filter(l => l.isValid !== false);
      return prepareCreatePlanOptimistic(qc, {
        kind: 'plan',
        targetScope: body.targetScope ?? 'project',
        projectCode: body.projectCode,
        note: body.note,
        lines: validLines,
      });
    },
    onSuccess: created => finalizeCreatePlanSuccess(qc, created),
    onError: (_err, _vars, ctx) => rollbackCreatePlanLists(qc, ctx),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
      qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
    },
  });
}

function invalidatePlan(qc: QueryClient, code: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.all });
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.detail(code) });
  qc.invalidateQueries({ queryKey: queryKeys.factoryPurchasing.all });
}

export function useSubmitPurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.submit(code),
    onMutate: code =>
      preparePlanOptimistic(qc, code, {
        patchDetail: old => ({ ...old, status: 'pending_l1' }),
        patchListItems: items =>
          patchMatchingPlanItem(items, code, item => ({ ...item, status: 'pending_l1' })),
      }),
    onError: (_err, code, ctx) => rollbackPlanCaches(qc, code, ctx),
    onSettled: (_d, _err, code) => invalidatePlan(qc, code),
  });
}

export function useApprovePurchasePlanL1() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.approveL1(code),
    onMutate: code =>
      preparePlanOptimistic(qc, code, {
        patchDetail: old => ({ ...old, status: 'pending_l2' }),
        patchListItems: items =>
          patchMatchingPlanItem(items, code, item => ({ ...item, status: 'pending_l2' })),
      }),
    onError: (_err, code, ctx) => rollbackPlanCaches(qc, code, ctx),
    onSettled: (_d, _err, code) => invalidatePlan(qc, code),
  });
}

export function useApprovePurchasePlanL2() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.approveL2(code),
    onMutate: code =>
      preparePlanOptimistic(qc, code, {
        patchDetail: old => ({ ...old, status: 'approved' }),
        patchListItems: items =>
          patchMatchingPlanItem(items, code, item => ({ ...item, status: 'approved' })),
      }),
    onError: (_err, code, ctx) => rollbackPlanCaches(qc, code, ctx),
    onSettled: (_d, _err, code) => invalidatePlan(qc, code),
  });
}

export function useUnapprovePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.unapprove(code),
    onMutate: code =>
      preparePlanOptimistic(qc, code, {
        patchDetail: old => ({ ...old, status: 'draft' }),
        patchListItems: items =>
          patchMatchingPlanItem(items, code, item => ({ ...item, status: 'draft' })),
      }),
    onError: (_err, code, ctx) => rollbackPlanCaches(qc, code, ctx),
    onSettled: (_d, _err, code) => {
      invalidatePlan(qc, code);
      qc.invalidateQueries({ queryKey: queryKeys.purchaseOrders.all });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useRejectPurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, reason }: { code: string; reason?: string }) =>
      purchasePlansService.reject(code, { reason }),
    onMutate: ({ code, reason }) =>
      preparePlanOptimistic(qc, code, {
        patchDetail: old => ({
          ...old,
          status: 'rejected',
          rejectReason: reason !== undefined ? reason : old.rejectReason,
        }),
        patchListItems: items =>
          patchMatchingPlanItem(items, code, item => ({
            ...item,
            status: 'rejected',
            rejectReason: reason !== undefined ? reason : item.rejectReason,
          })),
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_d, _err, vars) => invalidatePlan(qc, vars.code),
  });
}

export function useRemakePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.remake(code),
    onSuccess: (created, sourceCode) => {
      invalidatePlan(qc, sourceCode);
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.detail(created.code) });
    },
  });
}

export function useRevisePurchasePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => purchasePlansService.revise(code),
    onSuccess: (created, sourceCode) => {
      invalidatePlan(qc, sourceCode);
      qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.detail(created.code) });
    },
  });
}

function invalidatePlanRevisions(qc: QueryClient, code: string) {
  qc.invalidateQueries({ queryKey: queryKeys.purchasePlans.revisions(code) });
  invalidatePlan(qc, code);
}

export function usePurchasePlanRevisions(code: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchasePlans.revisions(code ?? ''),
    queryFn: () => purchasePlansService.listRevisions(code as string),
    enabled: Boolean(code),
  });
}

export function useCreatePurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body?: CreatePurchasePlanRevisionRequest }) =>
      purchasePlansService.createRevision(code, body),
    onMutate: async ({ code, body }): Promise<PlanCacheSnapshot> => {
      const detailKey = queryKeys.purchasePlans.detail(code);
      const revisionsKey = queryKeys.purchasePlans.revisions(code);
      await Promise.all([
        qc.cancelQueries({ queryKey: detailKey }),
        qc.cancelQueries({ queryKey: revisionsKey }),
        qc.cancelQueries({ queryKey: queryKeys.purchasePlans.all }),
        qc.cancelQueries({ queryKey: queryKeys.factoryPurchasing.all }),
      ]);

      const prevDetail = qc.getQueryData<PurchasePlanDetailApiDto>(detailKey);
      const prevRevisions = qc.getQueryData<PurchasePlanRevisionApiDto[]>(revisionsKey);
      const existingRevs = prevRevisions ?? [];
      const maxRev = existingRevs.reduce(
        (max, r) => Math.max(max, r.revisionNumber),
        prevDetail?.currentRevisionNumber ?? prevDetail?.revisionNumber ?? 1,
      );
      const provisional: PurchasePlanRevisionApiDto = {
        id: -Date.now(),
        planCode: code,
        revisionNumber: maxRev + 1,
        status: 'draft',
        reason: body?.reason ?? '',
        note: body && 'note' in body ? ((body as { note?: string | null }).note ?? null) : null,
        budgetTotal: prevDetail?.budgetTotal ?? 0,
        previousBudgetTotal: prevDetail?.budgetTotal ?? 0,
        lines: mapPlanLinesToRevisionLines(prevDetail?.lines),
        diffLines: [],
        createdAt: new Date().toISOString(),
      };
      qc.setQueryData<PurchasePlanRevisionApiDto[]>(revisionsKey, [...existingRevs, provisional]);
      return {
        detail: prevDetail,
        revisions: prevRevisions,
        lists: [],
      };
    },
    onSuccess: (created, vars) => {
      qc.setQueryData<PurchasePlanRevisionApiDto[]>(
        queryKeys.purchasePlans.revisions(vars.code),
        old => {
          const list = old ?? [];
          if (list.some(r => r.id < 0)) {
            return list.map(r => (r.id < 0 ? created : r));
          }
          return list.some(r => r.id === created.id)
            ? list.map(r => (r.id === created.id ? created : r))
            : [...list, created];
        },
      );
    },
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_rev, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function useUpdatePurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      revisionId,
      body,
    }: {
      code: string;
      revisionId: number;
      body: UpdatePurchasePlanRevisionRequest;
    }) => purchasePlansService.updateRevision(code, revisionId, body),
    onMutate: ({ code, revisionId, body }) =>
      preparePlanOptimistic(qc, code, {
        patchRevisions: old =>
          updatePlanRevisionItem(old, revisionId, rev => {
            if (!Array.isArray(body.lines)) {
              return {
                ...rev,
                reason: body.reason !== undefined ? body.reason : rev.reason,
                note: body.note !== undefined ? body.note : rev.note,
              };
            }
            const nextLines = convertRevisionUpdateLines(body.lines, rev.lines);
            const nextBudgetTotal = nextLines.reduce((sum, l) => sum + (l.budgetAmount ?? 0), 0);
            return {
              ...rev,
              reason: body.reason !== undefined ? body.reason : rev.reason,
              note: body.note !== undefined ? body.note : rev.note,
              lines: nextLines,
              budgetTotal: nextBudgetTotal,
            };
          }),
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_rev, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function useSubmitPurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.submitRevision(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePlanOptimistic(qc, code, {
        patchRevisions: old =>
          updatePlanRevisionItem(old, revisionId, rev => ({ ...rev, status: 'pending_l1' })),
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_rev, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function useApproveL1PurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.approveRevisionL1(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePlanOptimistic(qc, code, {
        patchRevisions: old =>
          updatePlanRevisionItem(old, revisionId, rev => ({ ...rev, status: 'pending_l2' })),
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_rev, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function useApproveL2PurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.approveRevisionL2(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePlanOptimistic(qc, code, {
        patchRevisions: old =>
          updatePlanRevisionItem(old, revisionId, rev => ({ ...rev, status: 'approved' })),
        patchDetail: (oldDetail, revisions) => {
          const target = revisions?.find(r => r.id === revisionId);
          if (!target) return oldDetail;
          return {
            ...oldDetail,
            currentRevisionNumber: target.revisionNumber,
            budgetTotal: target.budgetTotal,
          };
        },
        patchListItems: (items, revisions) => {
          const target = revisions?.find(r => r.id === revisionId);
          if (!target) return items;
          return patchMatchingPlanItem(items, code, item => ({
            ...item,
            currentRevisionNumber: target.revisionNumber,
            budgetTotal: target.budgetTotal,
          }));
        },
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_rev, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function useRejectPurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId, reason }: { code: string; revisionId: number; reason?: string | null }) =>
      purchasePlansService.rejectRevision(code, revisionId, reason),
    onMutate: ({ code, revisionId, reason }) =>
      preparePlanOptimistic(qc, code, {
        patchRevisions: old =>
          updatePlanRevisionItem(old, revisionId, rev => ({
            ...rev,
            status: 'rejected',
            rejectReason: reason !== undefined ? reason : rev.rejectReason,
          })),
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_rev, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function useDeletePurchasePlanRevision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, revisionId }: { code: string; revisionId: number }) =>
      purchasePlansService.deleteRevision(code, revisionId),
    onMutate: ({ code, revisionId }) =>
      preparePlanOptimistic(qc, code, {
        patchRevisions: old => old.filter(rev => rev.id !== revisionId),
      }),
    onError: (_err, vars, ctx) => rollbackPlanCaches(qc, vars.code, ctx),
    onSettled: (_res, _err, vars) => invalidatePlanRevisions(qc, vars.code),
  });
}

export function usePurchasePlanVariance(params: { planCode?: string; projectCode?: string } = {}) {
  return useQuery({
    queryKey: queryKeys.purchasePlans.variance(params.planCode, params.projectCode),
    queryFn: () => purchasePlansService.getVariance(params),
  });
}

export function useSupplierMaterialRisks(
  pairs: SupplierMaterialRiskLookupRequest['pairs'],
  enabled = true,
) {
  const body: SupplierMaterialRiskLookupRequest = { pairs };
  return useQuery({
    queryKey: [...queryKeys.purchasePlans.all, 'supplier-material-risks', pairs] as const,
    queryFn: () => purchasePlansService.lookupSupplierMaterialRisks(body),
    enabled: enabled && pairs.length > 0,
    staleTime: 30_000,
  });
}
