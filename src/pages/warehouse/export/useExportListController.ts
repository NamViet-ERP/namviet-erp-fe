import { useEffect, useMemo, useRef, useState } from 'react';
import type { Export, Import } from '../../../types';
import { showToast } from '../../../components/ui/Toast';
import { saveBlob } from '../../../lib/apiClient';
import { getInventoryLoadErrorMessage } from '../../../lib/wms/inventoryLoadError';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import { downloadVoucherExport } from '../../../lib/wms/voucherExportDownload';
import {
  getExportFormFieldErrors,
  validateExportCreate,
  type ExportFormFieldErrors,
} from '../../../lib/wms/exportFormSchema';
import { DUPLICATE_MATERIAL_MESSAGE } from '../../../lib/wms/voucherDuplicateMaterial';
import { getFrozenProjectError } from '../../../lib/wms/stocktakeFreeze';
import { useFrozenProjects } from '../../../hooks/useFrozenProjects';
import {
  useApproveExport,
  useCreateExport,
  useDeleteExport,
  useExports,
  useSubmitExport,
  useUnapproveExport,
  useUpdateExport,
} from '../../../hooks/useExports';
import { useApproveImport, useUnapproveImport } from '../../../hooks/useImports';
import { usePermission } from '../../../hooks/usePermission';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { missingReceiptEvidence } from '../import/importUtils';
import { useCanViewWmsPrices } from '../../../lib/wms/priceVisibility';
import { getVoucherTabLabels } from '../../../lib/wms/voucherStatusLabels';
import { exportToFormLines } from '../../../lib/wms/voucherFormPopulate';
import { useMaterials } from '../../../hooks/useMaterials';
import { useProjectInventory, useProjects } from '../../../hooks/useProjects';
import { DEFAULT_LIST_PAGE_SIZE } from '../../../constants/pagination';
import { exportsService, type CreateExportDto } from '../../../services/exportsService';
import type { ExportParseErrorApiDto } from '../../../types/api/exportParseApi';
import { mergeParsedExportLines } from './exportExcelMerge';
import { importsService } from '../../../services/importsService';
import { emptyQtyLine, type MaterialQtyLine } from '../voucher/voucherFormTypes';
import { availableExportQty, inventoryRow } from './exportUtils';
import { projectInventoryAvailable } from '../../../lib/wms/stockQtyFormat';
import type { ImportApproveSettlementPayload } from '../import/importReceiveSettlement';

export function useExportListController(
  initialProjectCode?: string,
  openVoucherCode?: string,
  onClearOpenVoucherCode?: () => void,
) {
  const [activeTab, setActiveTab] = useState('all');
  const [kindTab, setKindTab] = useState('all');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_LIST_PAGE_SIZE);
  const [showCreate, setShowCreate] = useState(Boolean(initialProjectCode));
  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<Export | null>(null);
  const [directImport, setDirectImport] = useState<Import | null>(null);
  const [showDirectDetail, setShowDirectDetail] = useState(false);
  const [isEvidencePending, setIsEvidencePending] = useState(false);
  const [editing, setEditing] = useState<Export | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Export | null>(null);
  const selfRemovedIdRef = useRef<string | null>(null);
  const selfRemovedDirectIdRef = useRef<string | null>(null);
  const directExportIdRef = useRef<string | null>(null);
  const prevDirectExportRef = useRef<Export | null>(null);

  const [projectCode, setProjectCode] = useState(initialProjectCode ?? '');
  const [voucherCode, setVoucherCode] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<MaterialQtyLine[]>([{ ...emptyQtyLine }]);
  const [createErrors, setCreateErrors] = useState<ExportFormFieldErrors>({});
  const [isImportParsing, setIsImportParsing] = useState(false);
  const [importErrors, setImportErrors] = useState<ExportParseErrorApiDto[]>([]);
  const [importWarnings, setImportWarnings] = useState<ExportParseErrorApiDto[]>([]);
  const [importSummary, setImportSummary] = useState<{ validCount: number; errorCount: number } | null>(null);

  const { data: exports = [], isLoading, isError, error } = useExports({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });
  const prevExportsRef = useRef(exports);
  const prevDirectExportsRef = useRef(exports);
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
  } = useProjectInventory(projectCode || undefined);
  const createMutation = useCreateExport();
  const frozenByProjectCode = useFrozenProjects();
  const updateMutation = useUpdateExport();
  const approveMutation = useApproveExport();
  const unapproveMutation = useUnapproveExport();
  const submitMutation = useSubmitExport();
  const deleteMutation = useDeleteExport();
  const approveImportMutation = useApproveImport();
  const unapproveImportMutation = useUnapproveImport();
  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canDeleteDraftExport = isAdmin || has('wms.exports.create');
  const canCancelPendingExport = isAdmin || has('wms.exports.cancel_pending');
  const canDeleteExport = canDeleteDraftExport || canCancelPendingExport;
  const canApproveImport = has('wms.imports.approve') || has('wms.exports.approve');
  const canUpdateDirectEvidence =
    isAdmin
    || has('wms.exports.update')
    || has('wms.exports.approve')
    || has('wms.imports.approve')
    || has('wms.imports.update');
  const canBypassEvidence =
    isAdmin || has('wms.exports.approve_without_evidence') || has('wms.imports.approve_without_evidence');
  const canViewPrices = useCanViewWmsPrices();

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

  const stockMaterials = useMemo(() => {
    if (!projectCode) return materials;
    const editingItems = editing && editing.project === projectCode ? editing.items : [];
    const editingItemCodes = new Set(editingItems.map(it => it.sku || it.productId));
    const codes = new Set(
      projectInventory
        .filter(r => {
          const originalQty = editingItemCodes.has(r.materialCode)
            ? editingItems
                .filter(it => (it.sku || it.productId) === r.materialCode)
                .reduce((sum, it) => sum + (Number(it.qty) || 0), 0)
            : 0;
          return projectInventoryAvailable(r) + originalQty > 0;
        })
        .map(r => r.materialCode),
    );
    return materials.filter(m => codes.has(m.materialCode) || editingItemCodes.has(m.materialCode));
  }, [materials, projectInventory, projectCode, editing]);

  const voucherTabs = getVoucherTabLabels('export');
  const stockExports = useMemo(() => exports.filter(e => !e.isDirectProcurement), [exports]);
  const directExports = useMemo(() => exports.filter(e => e.isDirectProcurement), [exports]);
  const kindFiltered = kindTab === 'direct' ? directExports : kindTab === 'stock' ? stockExports : exports;
  const kindTabs = [
    { id: 'all', label: 'Tất cả', count: exports.length },
    { id: 'stock', label: 'Xuất từ kho', count: stockExports.length },
    { id: 'direct', label: 'Xuất thẳng', count: directExports.length },
  ];
  const tabs = [
    { id: 'all', label: 'Tất cả', count: kindFiltered.length },
    { id: 'draft', label: voucherTabs.draft, count: kindFiltered.filter(e => e.status === 'draft').length },
    { id: 'pending', label: voucherTabs.pending, count: kindFiltered.filter(e => e.status === 'pending').length },
    { id: 'approved', label: voucherTabs.approved, count: kindFiltered.filter(e => e.status === 'approved').length },
  ];

  const filtered = useMemo(() => {
    let list = kindFiltered;
    if (activeTab !== 'all') list = list.filter(e => e.status === activeTab);
    if (search.trim()) {
      list = list.filter(e =>
        matchesVietnameseSearch(
          search,
          e.voucherCode,
          e.projectName ?? e.warehouseName,
          e.project,
          e.soCode,
        ),
      );
    }
    return list;
  }, [kindFiltered, activeTab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const materialUnit = (code: string) => {
    const inv = inventoryRow(projectInventory, code);
    if (inv?.unit) return inv.unit;
    return materials.find(m => m.materialCode === code)?.unit ?? '—';
  };

  const clearImportFeedback = () => {
    setImportErrors([]);
    setImportWarnings([]);
    setImportSummary(null);
  };

  const resetForm = () => {
    setEditing(null);
    setProjectCode('');
    setVoucherCode('');
    setNote('');
    setItems([{ ...emptyQtyLine }]);
    setCreateErrors({});
    clearImportFeedback();
  };

  const buildDto = (status: 'draft' | 'pending'): CreateExportDto | null => {
    const validItems = items.filter(it => it.materialCode && Number(it.qty) > 0);
    const editingItems = editing && editing.project === projectCode ? editing.items : undefined;
    const overflow = validItems.some((it, idx) => {
      const max = availableExportQty(projectInventory, it.materialCode, items, idx, editingItems);
      return Number(it.qty) > max;
    });
    const fieldErrors = getExportFormFieldErrors(
      projectCode,
      items,
      overflow,
      frozenByProjectCode,
      editing ? undefined : voucherCode,
    );
    if (Object.keys(fieldErrors).length > 0) {
      setCreateErrors(fieldErrors);
      return null;
    }
    setCreateErrors({});

    const validation = validateExportCreate(projectCode.trim(), validItems);
    if (!validation.success) {
      showToast('error', validation.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ');
      return null;
    }

    const mappedItems = validItems.map(it => {
      const mat = materials.find(m => m.materialCode === it.materialCode);
      const inv = inventoryRow(projectInventory, it.materialCode);
      const trimmedNotes = it.notes?.trim() ?? '';
      return {
        productId: it.materialCode,
        sku: it.materialCode,
        name: mat?.materialName ?? inv?.materialName ?? it.materialCode,
        qty: Number(it.qty),
        unit: inv?.unit ?? mat?.unit ?? '',
        notes: trimmedNotes || null,
      };
    });

    return {
      voucherCode: editing ? editing.voucherCode : voucherCode.trim(),
      date: new Date().toLocaleDateString('vi-VN'),
      soCode: editing?.soCode ?? '',
      customer: '',
      warehouseId: '',
      items: mappedItems,
      status,
      createdBy: '',
      note,
      project: projectCode.trim(),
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
          : `Phiếu ${created.voucherCode} — xuất dự kiến, chờ duyệt thực tế.`,
      );
      setShowCreate(false);
      resetForm();
    } catch (err) {
      showApiErrorToast(err, 'Không thể tạo phiếu xuất');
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
      showApiErrorToast(err, 'Không thể cập nhật phiếu xuất');
    }
  };

  const openEdit = (exp: Export) => {
    setEditing(exp);
    setProjectCode(exp.project ?? '');
    setVoucherCode(exp.voucherCode);
    setNote(exp.note);
    setItems(exportToFormLines(exp.items));
    setCreateErrors({});
    clearImportFeedback();
    setShowCreate(true);
  };

  const handleSubmit = async (exp: Export) => {
    try {
      await submitMutation.mutateAsync(exp.id);
      showToast('success', `Đã duyệt dự kiến phiếu ${exp.voucherCode}`);
    } catch (err) {
      showApiErrorToast(err, 'Không thể chốt phiếu');
    }
  };

  const openDetail = async (exp: Export) => {
    if (exp.isDirectProcurement) {
      const linked = exp.linkedTicketCode?.trim();
      if (!linked) {
        selfRemovedIdRef.current = null;
        setSelected(exp);
        setShowDetail(true);
        return;
      }
      try {
        const imp = await importsService.getById(linked);
        selfRemovedDirectIdRef.current = null;
        directExportIdRef.current = exp.id;
        prevDirectExportRef.current = exp;
        setDirectImport(imp);
        setShowDirectDetail(true);
        setShowDetail(false);
        setSelected(null);
      } catch (err) {
        showApiErrorToast(err, 'Không tải được phiếu xuất thẳng');
      }
      return;
    }
    selfRemovedIdRef.current = null;
    setSelected(exp);
    setShowDetail(true);
  };

  useEffect(() => {
    if (!showDetail || !selected || isLoading || isError) {
      if (!isLoading && !isError) {
        prevExportsRef.current = exports;
      }
      return;
    }
    const fresh = exports.find(e => e.id === selected.id);
    if (!fresh) {
      const isSelfRemoved = selfRemovedIdRef.current === selected.id;
      selfRemovedIdRef.current = null;
      setShowDetail(false);
      setSelected(null);
      if (!isSelfRemoved) {
        showToast(
          'warning',
          `Phiếu xuất kho ${selected.voucherCode} đã bị hủy.`,
        );
      }
      prevExportsRef.current = exports;
      return;
    }
    if (exports !== prevExportsRef.current && fresh !== selected) {
      setSelected(fresh);
    }
    prevExportsRef.current = exports;
  }, [showDetail, selected, exports, isLoading, isError]);

  useEffect(() => {
    if (!showDirectDetail || !directImport || isLoading || isError) {
      if (!isLoading && !isError) {
        prevDirectExportsRef.current = exports;
      }
      return;
    }
    const matching = exports.find(
      e =>
        e.isDirectProcurement
        && (e.id === directExportIdRef.current
          || e.linkedTicketCode === directImport.id
          || e.linkedTicketCode === directImport.voucherCode),
    );
    if (!matching) {
      const isSelfRemoved = selfRemovedDirectIdRef.current === directImport.id;
      selfRemovedDirectIdRef.current = null;
      directExportIdRef.current = null;
      prevDirectExportRef.current = null;
      setShowDirectDetail(false);
      setDirectImport(null);
      if (!isSelfRemoved) {
        showToast(
          'warning',
          `Phiếu nhập kho ${directImport.voucherCode} đã bị hủy.`,
        );
      }
      prevDirectExportsRef.current = exports;
      return;
    }
    if (exports !== prevDirectExportsRef.current && matching !== prevDirectExportRef.current) {
      prevDirectExportRef.current = matching;
      const targetImportId = directImport.id;
      void importsService
        .getById(targetImportId)
        .then(next => {
          setDirectImport(prev => (prev?.id === next.id ? next : prev));
        })
        .catch(() => {
          /* keep current detail on transient error */
        });
    }
    prevDirectExportsRef.current = exports;
  }, [showDirectDetail, directImport, exports, isLoading, isError]);

  const handleApprove = async (exp: Export) => {
    if (exp.isDirectProcurement) {
      await openDetail(exp);
      return;
    }
    try {
      await approveMutation.mutateAsync(exp.id);
      showToast('success', `Thủ kho đã duyệt kho phiếu ${exp.voucherCode}`);
      setShowDetail(false);
      setSelected(null);
    } catch (err) {
      showApiErrorToast(err, 'Không thể duyệt phiếu');
    }
  };

  const handleUnapprove = async (exp: Export) => {
    selfRemovedIdRef.current = exp.id;
    try {
      await unapproveMutation.mutateAsync(exp.id);
      showToast('success', `Đã hủy duyệt phiếu ${exp.voucherCode}.`);
      setShowDetail(false);
      setSelected(null);
    } catch (err) {
      selfRemovedIdRef.current = null;
      showApiErrorToast(err, `Không thể hủy duyệt phiếu ${exp.voucherCode}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (
      deleteTarget.isDirectProcurement
      || (deleteTarget.status !== 'draft' && deleteTarget.status !== 'pending')
    ) {
      showToast('error', 'Chỉ phiếu nháp hoặc dự kiến mới được xóa.');
      setDeleteTarget(null);
      return;
    }
    if (deleteTarget.status === 'draft' && !canDeleteDraftExport) {
      showToast('error', 'Bạn không có quyền xóa phiếu nháp.');
      setDeleteTarget(null);
      return;
    }
    if (deleteTarget.status === 'pending' && !canCancelPendingExport) {
      showToast('error', 'Bạn không có quyền hủy phiếu dự kiến.');
      setDeleteTarget(null);
      return;
    }
    const isPendingTarget = deleteTarget.status === 'pending';
    selfRemovedIdRef.current = deleteTarget.id;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showToast(
        'success',
        isPendingTarget
          ? `Đã hủy phiếu dự kiến ${deleteTarget.voucherCode}.`
          : `Đã xóa ${deleteTarget.voucherCode}.`,
      );
      if (selected?.id === deleteTarget.id) {
        setShowDetail(false);
        setSelected(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      selfRemovedIdRef.current = null;
      showApiErrorToast(
        err,
        isPendingTarget
          ? `Không hủy được phiếu dự kiến ${deleteTarget.voucherCode}.`
          : 'Không xóa được phiếu xuất.',
      );
    }
  };

  const handleDirectUnapprove = async (imp: Import) => {
    selfRemovedDirectIdRef.current = imp.id;
    try {
      await unapproveImportMutation.mutateAsync(imp.id);
      showToast('success', `Đã hủy duyệt xuất thẳng ${imp.voucherCode}.`);
      setShowDirectDetail(false);
      setDirectImport(null);
    } catch (err) {
      selfRemovedDirectIdRef.current = null;
      showApiErrorToast(err, `Không thể hủy duyệt xuất thẳng ${imp.voucherCode}`);
    }
  };

  const projectName = (code?: string) =>
    projects.find(p => p.projectCode === code)?.projectName ?? code ?? '—';

  const reloadDirectImport = async (id: string) => {
    const next = await importsService.getById(id);
    setDirectImport(next);
    return next;
  };

  const handleDirectApprove = async (imp: Import, settlement: ImportApproveSettlementPayload) => {
    const text = settlement.evaluation.trim();
    const hasPhoto = (imp.attachments ?? []).some(a => a.kind === 'photo');
    const hasDocument = (imp.attachments ?? []).some(a => a.kind === 'document');
    if (missingReceiptEvidence({ canBypassEvidence, evaluation: text, hasPhoto, hasDocument })) {
      showToast(
        'error',
        !text
          ? 'Thiếu đánh giá nhận hàng. Nhập trên chi tiết phiếu trước khi duyệt.'
          : !hasPhoto
            ? 'Thiếu ảnh nhận hàng. Tải ảnh trên chi tiết phiếu trước khi duyệt.'
            : 'Thiếu file chứng từ. Tải file trên chi tiết phiếu trước khi duyệt.',
      );
      return;
    }
    try {
      if ((imp.receiptEvaluation ?? '').trim() !== text) {
        setIsEvidencePending(true);
        await importsService.updateReceiptEvaluation(imp.id, text);
        await reloadDirectImport(imp.id);
      }
      await approveImportMutation.mutateAsync({
        id: imp.id,
        lines: settlement.lines,
        shortageReport: settlement.shortageReport,
        defectReason: settlement.defectReason,
      });
      setShowDirectDetail(false);
      setDirectImport(null);
      showToast('success', `Đã duyệt xuất thẳng ${imp.voucherCode}`);
    } catch (err) {
      showApiErrorToast(err, 'Không thể duyệt xuất thẳng');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleDirectUpload = async (
    imp: Import,
    file: File,
    kind: 'document' | 'photo' | 'defect_photo',
  ) => {
    setIsEvidencePending(true);
    try {
      await importsService.uploadAttachment(imp.id, file, kind);
      await reloadDirectImport(imp.id);
    } catch (err) {
      showApiErrorToast(err, 'Không tải được file.');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleDirectDeleteAttachment = async (imp: Import, attachmentId: string) => {
    setIsEvidencePending(true);
    try {
      await importsService.deleteAttachment(imp.id, attachmentId);
      await reloadDirectImport(imp.id);
    } catch (err) {
      showApiErrorToast(err, 'Không xóa được file.');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleDirectDownload = async (imp: Import, attachmentId: string, fileName: string) => {
    const blob = await importsService.downloadAttachment(imp.id, attachmentId);
    await saveBlob(blob, fileName);
  };

  const handleDirectSaveEvaluation = async (imp: Import, evaluation: string) => {
    await importsService.updateReceiptEvaluation(imp.id, evaluation);
    await reloadDirectImport(imp.id);
  };

  const openDetailRef = useRef(openDetail);
  useEffect(() => {
    openDetailRef.current = openDetail;
  });

  const handledOpenVoucherRef = useRef<string | null>(null);
  useEffect(() => {
    if (!openVoucherCode || isLoading || exports.length === 0) return;
    if (handledOpenVoucherRef.current === openVoucherCode) return;
    const match = exports.find(
      e => e.voucherCode.toLowerCase() === openVoucherCode.toLowerCase(),
    );
    if (match) {
      handledOpenVoucherRef.current = openVoucherCode;
      setSearch(openVoucherCode);
      void openDetailRef.current(match);
      onClearOpenVoucherCode?.();
    }
  }, [openVoucherCode, isLoading, exports, onClearOpenVoucherCode]);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const ok = await downloadVoucherExport(
        '/api/exports/export',
        `phieu-xuat-${new Date().toISOString().slice(0, 10)}.xlsx`,
        {
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          status: activeTab,
          search,
        },
      );
      if (ok) showToast('success', 'Đã xuất danh sách phiếu xuất');
    } catch (err) {
      showApiErrorToast(err, 'Không thể xuất Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const handleProjectCodeChange = (code: string) => {
    setProjectCode(code);
    clearImportFeedback();
    setCreateErrors(e => ({
      ...e,
      projectCode: getFrozenProjectError(frozenByProjectCode, code),
    }));
  };

  const handleDownloadImportTemplate = async () => {
    try {
      await exportsService.downloadImportTemplate();
    } catch (err) {
      showApiErrorToast(err, 'Không thể tải file mẫu phiếu xuất');
    }
  };

  const handleImportExcelFile = async (file: File) => {
    if (!projectCode) return;
    setIsImportParsing(true);
    try {
      const parsed = await exportsService.parseImportFile(file);
      const editingItems = editing && editing.project === projectCode ? editing.items : undefined;
      const merged = mergeParsedExportLines(items, parsed, projectInventory, editingItems);
      handleItemsChange(merged.items);
      setImportErrors(merged.errors);
      setImportWarnings(merged.warnings);
      setImportSummary({ validCount: merged.validCount, errorCount: merged.errorCount });
    } catch (err) {
      showApiErrorToast(err, 'Không thể đọc file Excel phiếu xuất');
    } finally {
      setIsImportParsing(false);
    }
  };

  const handleItemsChange = (next: MaterialQtyLine[]) => {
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
      lineErrors: {
        ...e.lineErrors,
        [lineIndex]: { materialCode: DUPLICATE_MATERIAL_MESSAGE },
      },
    }));
  };

  return {
    activeTab, setActiveTab,
    kindTab, setKindTab,
    search, setSearch,
    dateFrom, setDateFrom,
    dateTo, setDateTo,
    isExporting,
    page, setPage,
    pageSize, setPageSize,
    showCreate, setShowCreate,
    showDetail, setShowDetail,
    selected,
    directImport, setDirectImport,
    showDirectDetail, setShowDirectDetail,
    isEvidencePending,
    editing,
    deleteTarget, setDeleteTarget,
    projectCode, voucherCode, setVoucherCode, note, setNote, items, createErrors,
    isImportParsing, importErrors, importWarnings, importSummary,
    isLoading, isError, error,
    projects, stockMaterials, projectInventory, inventoryLoadError,
    frozenByProjectCode,
    createMutation, updateMutation, approveMutation, unapproveMutation, submitMutation, deleteMutation,
    approveImportMutation, unapproveImportMutation,
    canDeleteDraftExport, canCancelPendingExport, canDeleteExport, canApproveImport, canUpdateDirectEvidence, canBypassEvidence, canViewPrices,
    kindTabs, tabs, filtered, totalPages, paginated,
    materialUnit, resetForm, projectName,
    handleCreate, handleUpdate, openEdit, handleSubmit, handleApprove, handleUnapprove, handleConfirmDelete, openDetail,
    handleDirectApprove, handleDirectUnapprove, handleDirectUpload, handleDirectDeleteAttachment,
    handleDirectDownload, handleDirectSaveEvaluation, handleExportExcel,
    handleDownloadImportTemplate, handleImportExcelFile,
    handleProjectCodeChange, handleItemsChange, handleDuplicateMaterialAttempt,
  };
}
