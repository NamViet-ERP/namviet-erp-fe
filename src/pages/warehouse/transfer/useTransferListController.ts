import { useEffect, useMemo, useRef, useState } from 'react';
import type { Material, Transfer } from '../../../types';
import { showToast } from '../../../components/ui/Toast';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { getInventoryLoadErrorMessage } from '../../../lib/wms/inventoryLoadError';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import { downloadVoucherExport } from '../../../lib/wms/voucherExportDownload';
import {
  getTransferFormFieldErrors,
  validateTransferCreateForMode,
  type TransferFormFieldErrors,
} from '../../../lib/wms/transferFormSchema';
import { DUPLICATE_MATERIAL_MESSAGE } from '../../../lib/wms/voucherDuplicateMaterial';
import { getFrozenProjectError } from '../../../lib/wms/stocktakeFreeze';
import { useCanViewWmsPrices } from '../../../lib/wms/priceVisibility';
import { FACTORY_WAREHOUSE_ID } from '../../../lib/wms/stockTerminology';
import { useFrozenProjects } from '../../../hooks/useFrozenProjects';
import {
  useFactoryProjectPlanLines,
  useFactoryStock,
} from '../../../hooks/useFactoryPurchasing';
import {
  useApproveTransfer,
  useCreateTransfer,
  useSubmitTransfer,
  useTransfers,
  useUnapproveTransfer,
  useUpdateTransfer,
} from '../../../hooks/useTransfers';
import { getVoucherTabLabels } from '../../../lib/wms/voucherStatusLabels';
import { projectInventoryAvailable } from '../../../lib/wms/stockQtyFormat';
import { transferToFormLines } from '../../../lib/wms/voucherFormPopulate';
import { useMaterials } from '../../../hooks/useMaterials';
import { useProjectInventory, useProjects } from '../../../hooks/useProjects';
import { DEFAULT_LIST_PAGE_SIZE } from '../../../constants/pagination';
import type { CreateTransferDto } from '../../../services/transfersService';
import { emptyQtyPhaseLine } from '../voucher/voucherFormTypes';
import {
  availableFactoryQty,
  availableReturnQty,
  factoryStockRow,
  inventoryRow,
  isCrossProjectTransfer,
  isFactoryIssueTransfer,
  isReturnToFactoryTransfer,
  type MaterialQtyPhaseLine,
  type TransferMode,
} from './transferUtils';

export type TransferTypeTab = 'all' | 'factory-issue' | 'return' | 'return-factory' | 'cross-project';

export function useTransferListController(
  initialProjectCode?: string,
  openVoucherCode?: string,
  onClearOpenVoucherCode?: () => void,
) {
  const [transferTypeTab, setTransferTypeTab] = useState<TransferTypeTab>('all');
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_LIST_PAGE_SIZE);
  const [showCreate, setShowCreate] = useState(Boolean(initialProjectCode));
  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<Transfer | null>(null);
  const [editing, setEditing] = useState<Transfer | null>(null);
  const selfRemovedIdRef = useRef<string | null>(null);

  const [projectCode, setProjectCode] = useState(initialProjectCode ?? '');
  const [toProjectCode, setToProjectCode] = useState('');
  const [transferMode, setTransferMode] = useState<TransferMode>('return');
  const [isFactoryDirectIssue, setIsFactoryDirectIssue] = useState(false);
  const [note, setNote] = useState('');
  const [items, setItems] = useState<MaterialQtyPhaseLine[]>([{ ...emptyQtyPhaseLine }]);
  const [createErrors, setCreateErrors] = useState<TransferFormFieldErrors>({});

  const canViewPrices = useCanViewWmsPrices();

  const { data: transfers = [], isLoading, isError, error } = useTransfers({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });
  const prevTransfersRef = useRef(transfers);
  const {
    data: materialsPage,
    isError: isMaterialsError,
    error: materialsError,
  } = useMaterials({ all: true });
  const { data: projectsPage } = useProjects({ pageSize: 100, status: 'Active' });
  const {
    data: projectInventory = [],
    isError: isInventoryError,
    error: inventoryError,
  } = useProjectInventory(
    transferMode !== 'factory-issue' ? (projectCode || undefined) : undefined,
  );
  const { data: factoryStock = [] } = useFactoryStock(showCreate && transferMode === 'factory-issue');
  const {
    data: factoryProjectPlanLines = [],
    isLoading: factoryPlanLinesLoading,
  } = useFactoryProjectPlanLines(
    toProjectCode || undefined,
    showCreate && transferMode === 'factory-issue',
  );

  const createMutation = useCreateTransfer();
  const updateMutation = useUpdateTransfer();
  const approveMutation = useApproveTransfer();
  const unapproveMutation = useUnapproveTransfer();
  const submitMutation = useSubmitTransfer();
  const frozenByProjectCode = useFrozenProjects();

  useEffect(() => {
    if (!showCreate) return;
    if (transferMode === 'factory-issue') {
      const destErr = getFrozenProjectError(frozenByProjectCode, toProjectCode);
      if (!destErr) return;
      setCreateErrors(prev => ({ ...prev, toProjectCode: destErr }));
      return;
    }
    const sourceErr = getFrozenProjectError(frozenByProjectCode, projectCode);
    const destErr = transferMode === 'cross-project'
      ? getFrozenProjectError(frozenByProjectCode, toProjectCode)
      : undefined;
    if (!sourceErr && !destErr) return;
    setCreateErrors(prev => ({
      ...prev,
      ...(sourceErr ? { projectCode: sourceErr } : {}),
      ...(destErr ? { toProjectCode: destErr } : {}),
    }));
  }, [showCreate, frozenByProjectCode, projectCode, toProjectCode, transferMode]);

  const materials = useMemo(() => materialsPage?.items ?? [], [materialsPage?.items]);
  const projects = useMemo(() => projectsPage?.items ?? [], [projectsPage?.items]);

  const inventoryLoadError = useMemo(
    () =>
      getInventoryLoadErrorMessage(
        isMaterialsError,
        materialsError,
        isInventoryError,
        inventoryError,
      ),
    [isMaterialsError, materialsError, isInventoryError, inventoryError],
  );

  const targetProjects = useMemo(
    () => (transferMode === 'factory-issue'
      ? projects
      : projects.filter(p => p.projectCode !== projectCode)),
    [projects, projectCode, transferMode],
  );

  const stockMaterials = useMemo((): Material[] => {
    if (transferMode === 'factory-issue') {
      const byCode = new Map(materials.map(m => [m.materialCode, m]));
      return factoryStock
        .filter(s => (s.availableQty ?? 0) > 0)
        .map(s => {
          const existing = byCode.get(s.materialCode);
          if (existing) return existing;
          return {
            materialCode: s.materialCode,
            materialName: s.materialName,
            categoryId: 0,
            categoryName: '',
            categoryPath: {},
            unit: s.unit,
            isConsumable: true,
            isActive: true,
          };
        });
    }
    if (!projectCode) return materials;
    const codes = new Set(
      projectInventory
        .filter(r => projectInventoryAvailable(r) > 0)
        .map(r => r.materialCode),
    );
    return materials.filter(m => codes.has(m.materialCode));
  }, [materials, projectInventory, projectCode, transferMode, factoryStock]);

  const factoryIssueTransfers = useMemo(
    () => transfers.filter(t => isFactoryIssueTransfer(t)),
    [transfers],
  );
  const returnToFactoryTransfers = useMemo(
    () => transfers.filter(t => isReturnToFactoryTransfer(t)),
    [transfers],
  );
  const returnTransfers = useMemo(
    () => transfers.filter(t => !isFactoryIssueTransfer(t) && !isCrossProjectTransfer(t) && !isReturnToFactoryTransfer(t)),
    [transfers],
  );
  const crossProjectTransfers = useMemo(
    () => transfers.filter(t => isCrossProjectTransfer(t)),
    [transfers],
  );
  const typeFiltered = useMemo(() => {
    if (transferTypeTab === 'factory-issue') return factoryIssueTransfers;
    if (transferTypeTab === 'return') return returnTransfers;
    if (transferTypeTab === 'return-factory') return returnToFactoryTransfers;
    if (transferTypeTab === 'cross-project') return crossProjectTransfers;
    return transfers;
  }, [transferTypeTab, factoryIssueTransfers, returnTransfers, returnToFactoryTransfers, crossProjectTransfers, transfers]);

  const typeTabs = [
    { id: 'all', label: 'Tất cả', count: transfers.length },
    { id: 'factory-issue', label: 'Xuất từ Nhà máy', count: factoryIssueTransfers.length },
    { id: 'return', label: 'Hoàn trả kho trung tâm', count: returnTransfers.length },
    { id: 'return-factory', label: 'Hoàn trả Nhà máy', count: returnToFactoryTransfers.length },
    { id: 'cross-project', label: 'Chuyển kho dự án', count: crossProjectTransfers.length },
  ];

  const voucherTabs = getVoucherTabLabels('transfer');
  const tabs = [
    { id: 'all', label: 'Tất cả', count: typeFiltered.length },
    { id: 'draft', label: voucherTabs.draft, count: typeFiltered.filter(t => t.status === 'draft').length },
    { id: 'pending', label: voucherTabs.pending, count: typeFiltered.filter(t => t.status === 'pending').length },
    { id: 'approved', label: voucherTabs.approved, count: typeFiltered.filter(t => t.status === 'approved').length },
  ];

  const filtered = useMemo(() => {
    let list = typeFiltered;
    if (activeTab !== 'all') list = list.filter(t => t.status === activeTab);
    if (search.trim()) {
      list = list.filter(t =>
        matchesVietnameseSearch(
          search,
          t.voucherCode,
          t.projectName ?? t.fromWarehouseName,
          t.project,
          t.toProjectName ?? t.toProject,
          t.toWarehouseName,
        ),
      );
    }
    return list;
  }, [typeFiltered, activeTab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const materialUnit = (code: string) => {
    if (transferMode === 'factory-issue') {
      const f = factoryStockRow(factoryStock, code);
      if (f?.unit) return f.unit;
    } else {
      const inv = inventoryRow(projectInventory, code);
      if (inv?.unit) return inv.unit;
    }
    return materials.find(m => m.materialCode === code)?.unit ?? '—';
  };

  const resetForm = () => {
    setEditing(null);
    setProjectCode('');
    setToProjectCode('');
    setTransferMode('return');
    setIsFactoryDirectIssue(false);
    setNote('');
    setItems([{ ...emptyQtyPhaseLine }]);
    setCreateErrors({});
  };

  const buildDto = (status: 'draft' | 'pending'): CreateTransferDto | null => {
    const validItems = items.filter(it => it.materialCode && Number(it.qty) > 0);
    const overflow = validItems.some((it, idx) => {
      const max = transferMode === 'factory-issue'
        ? availableFactoryQty(factoryStock, it.materialCode, items, idx)
        : availableReturnQty(projectInventory, it.materialCode, items, idx);
      return Number(it.qty) > max;
    });
    const fieldErrors = getTransferFormFieldErrors(
      projectCode,
      toProjectCode,
      transferMode,
      items,
      overflow,
      frozenByProjectCode,
    );
    if (Object.keys(fieldErrors).length > 0) {
      setCreateErrors(fieldErrors);
      return null;
    }
    setCreateErrors({});

    const validation = validateTransferCreateForMode(
      transferMode,
      projectCode.trim(),
      toProjectCode.trim(),
      validItems,
    );
    if (!validation.success) {
      showToast('error', validation.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ');
      return null;
    }

    const mappedItems = validItems.map(it => {
      const mat = materials.find(m => m.materialCode === it.materialCode);
      const inv = inventoryRow(projectInventory, it.materialCode);
      const fRow = factoryStockRow(factoryStock, it.materialCode);
      return {
        productId: it.materialCode,
        sku: it.materialCode,
        name: mat?.materialName ?? fRow?.materialName ?? inv?.materialName ?? it.materialCode,
        qty: Number(it.qty),
        unit: fRow?.unit ?? inv?.unit ?? mat?.unit ?? '',
        constructionPhase: it.constructionPhase.trim() || undefined,
        ...(transferMode === 'factory-issue' && it.purchasePlanLineId
          ? { purchasePlanLineId: it.purchasePlanLineId }
          : {}),
      };
    });

    if (transferMode === 'factory-issue') {
      return {
        voucherCode: '',
        date: new Date().toLocaleDateString('vi-VN'),
        fromWarehouseId: FACTORY_WAREHOUSE_ID,
        toWarehouseId: '',
        items: mappedItems,
        status,
        createdBy: '',
        note,
        project: '',
        toProject: toProjectCode.trim(),
        isFactoryDirectIssue,
      };
    }

    return {
      voucherCode: '',
      date: new Date().toLocaleDateString('vi-VN'),
      fromWarehouseId: '',
      toWarehouseId: transferMode === 'return-factory' ? FACTORY_WAREHOUSE_ID : '',
      items: mappedItems,
      status,
      createdBy: '',
      note,
      project: projectCode.trim(),
      toProject: transferMode === 'cross-project' ? toProjectCode.trim() : undefined,
      isFactoryDirectIssue: false,
    };
  };

  const handleCreate = async (status: 'draft' | 'pending') => {
    const dto = buildDto(status);
    if (!dto) return;
    try {
      const created = await createMutation.mutateAsync(dto);
      showToast(
        'success',
        status === 'draft'
          ? `Phiếu nháp ${created.voucherCode} — chưa chốt dự kiến.`
          : `Phiếu ${created.voucherCode} — chuyển dự kiến, chờ duyệt thực tế.`,
      );
      setShowCreate(false);
      resetForm();
    } catch (err) {
      showApiErrorToast(err, 'Không thể tạo phiếu chuyển kho');
    }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    const status = editing.status === 'draft' ? 'draft' : 'pending';
    const dto = buildDto(status);
    if (!dto) return;
    try {
      await updateMutation.mutateAsync({ id: editing.id, dto: { ...dto, status: editing.status } });
      showToast('success', `Đã cập nhật phiếu ${editing.voucherCode}.`);
      setShowCreate(false);
      resetForm();
    } catch (err) {
      showApiErrorToast(err, 'Không thể cập nhật phiếu chuyển kho');
    }
  };

  const openEdit = (tf: Transfer) => {
    setEditing(tf);
    if (isFactoryIssueTransfer(tf)) {
      setTransferMode('factory-issue');
      setProjectCode('');
      setToProjectCode(tf.toProject ?? '');
      setIsFactoryDirectIssue(Boolean(tf.isFactoryDirectIssue));
    } else if (isReturnToFactoryTransfer(tf)) {
      setTransferMode('return-factory');
      setProjectCode(tf.project ?? '');
      setToProjectCode('');
      setIsFactoryDirectIssue(false);
    } else if (isCrossProjectTransfer(tf)) {
      setTransferMode('cross-project');
      setProjectCode(tf.project ?? '');
      setToProjectCode(tf.toProject ?? '');
      setIsFactoryDirectIssue(false);
    } else {
      setTransferMode('return');
      setProjectCode(tf.project ?? '');
      setToProjectCode('');
      setIsFactoryDirectIssue(false);
    }
    setNote(tf.note);
    setItems(transferToFormLines(tf.items));
    setCreateErrors({});
    setShowCreate(true);
  };

  const handleSubmit = async (tf: Transfer) => {
    try {
      await submitMutation.mutateAsync(tf.id);
      showToast('success', `Đã duyệt dự kiến phiếu ${tf.voucherCode}`);
    } catch (err) {
      showApiErrorToast(err, 'Không thể chốt phiếu');
    }
  };

  const handleApprove = async (tf: Transfer) => {
    try {
      await approveMutation.mutateAsync(tf.id);
      showToast('success', `Thủ kho đã duyệt kho phiếu ${tf.voucherCode}.`);
    } catch (err) {
      showApiErrorToast(err, 'Không thể duyệt phiếu');
    }
  };

  const handleUnapprove = async (tf: Transfer) => {
    selfRemovedIdRef.current = tf.id;
    try {
      await unapproveMutation.mutateAsync(tf.id);
      showToast('success', `Đã hủy duyệt phiếu ${tf.voucherCode}.`);
      setShowDetail(false);
      setSelected(null);
    } catch (err) {
      selfRemovedIdRef.current = null;
      showApiErrorToast(err, `Không thể hủy duyệt phiếu ${tf.voucherCode}`);
    }
  };

  const openDetail = (tf: Transfer) => {
    selfRemovedIdRef.current = null;
    setSelected(tf);
    setShowDetail(true);
  };

  useEffect(() => {
    if (!showDetail || !selected || isLoading || isError) {
      if (!isLoading && !isError) {
        prevTransfersRef.current = transfers;
      }
      return;
    }
    const fresh = transfers.find(t => t.id === selected.id);
    if (!fresh) {
      const isSelfRemoved = selfRemovedIdRef.current === selected.id;
      selfRemovedIdRef.current = null;
      setShowDetail(false);
      setSelected(null);
      if (!isSelfRemoved) {
        showToast(
          'warning',
          `Phiếu điều chuyển ${selected.voucherCode} đã bị hủy.`,
        );
      }
      prevTransfersRef.current = transfers;
      return;
    }
    if (transfers !== prevTransfersRef.current && fresh !== selected) {
      setSelected(fresh);
    }
    prevTransfersRef.current = transfers;
  }, [showDetail, selected, transfers, isLoading, isError]);

  const openDetailRef = useRef(openDetail);
  useEffect(() => {
    openDetailRef.current = openDetail;
  });

  const handledOpenVoucherRef = useRef<string | null>(null);
  useEffect(() => {
    if (!openVoucherCode || isLoading || transfers.length === 0) return;
    if (handledOpenVoucherRef.current === openVoucherCode) return;
    const match = transfers.find(
      tf => tf.voucherCode.toLowerCase() === openVoucherCode.toLowerCase(),
    );
    if (match) {
      handledOpenVoucherRef.current = openVoucherCode;
      setSearch(openVoucherCode);
      openDetailRef.current(match);
      onClearOpenVoucherCode?.();
    }
  }, [openVoucherCode, isLoading, transfers, onClearOpenVoucherCode]);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const ok = await downloadVoucherExport(
        '/api/transfers/export',
        `phieu-chuyen-${new Date().toISOString().slice(0, 10)}.xlsx`,
        {
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          status: activeTab,
          search,
        },
      );
      if (ok) showToast('success', 'Đã xuất danh sách phiếu chuyển');
    } catch (err) {
      showApiErrorToast(err, 'Không thể xuất Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const handleProjectCodeChange = (code: string) => {
    setProjectCode(code);
    setCreateErrors(e => ({ ...e, projectCode: getFrozenProjectError(frozenByProjectCode, code) }));
  };

  const handleToProjectCodeChange = (code: string) => {
    setToProjectCode(code);
    setCreateErrors(e => ({ ...e, toProjectCode: getFrozenProjectError(frozenByProjectCode, code) }));
  };

  const handleItemsChange = (next: MaterialQtyPhaseLine[]) => {
    setItems(next);
    setCreateErrors(e => {
      const cleared = { ...e, items: undefined };
      delete cleared.lineErrors;
      return cleared;
    });
  };

  const handleDuplicateMaterialAttempt = (lineIndex: number) => {
    setCreateErrors(e => ({
      ...e,
      lineErrors: { ...e.lineErrors, [lineIndex]: { materialCode: DUPLICATE_MATERIAL_MESSAGE } },
    }));
  };

  return {
    transferTypeTab, setTransferTypeTab,
    activeTab, setActiveTab,
    search, setSearch,
    dateFrom, setDateFrom,
    dateTo, setDateTo,
    isExporting,
    page, setPage,
    pageSize, setPageSize,
    showCreate, setShowCreate,
    showDetail, setShowDetail,
    selected, editing,
    projectCode, toProjectCode, transferMode, setTransferMode,
    isFactoryDirectIssue, setIsFactoryDirectIssue,
    note, setNote, items, createErrors,
    canViewPrices,
    isLoading, isError, error,
    projects, targetProjects, stockMaterials, projectInventory, inventoryLoadError,
    factoryStock, factoryProjectPlanLines, factoryPlanLinesLoading,
    frozenByProjectCode,
    createMutation, updateMutation, approveMutation, unapproveMutation, submitMutation,
    typeTabs, tabs, filtered, totalPages, paginated,
    materialUnit, resetForm,
    handleCreate, handleUpdate, openEdit, handleSubmit, handleApprove, handleUnapprove, openDetail,
    handleExportExcel, handleProjectCodeChange, handleToProjectCodeChange,
    handleItemsChange, handleDuplicateMaterialAttempt,
  };
}
