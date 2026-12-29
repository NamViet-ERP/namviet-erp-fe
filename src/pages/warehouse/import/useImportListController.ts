import { useEffect, useMemo, useRef, useState } from 'react';
import type { ImportBudgetExceededApiDto } from '../../../types/api/importBudgetApi';
import type { Import } from '../../../types';
import { usePermission } from '../../../hooks/usePermission';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { showToast } from '../../../components/ui/Toast';
import { saveBlob } from '../../../lib/apiClient';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import { parseImportBudgetExceeded } from '../../../lib/wms/projectBudget';
import { downloadVoucherExport } from '../../../lib/wms/voucherExportDownload';
import type { ImportApproveSettlementPayload } from './importReceiveSettlement';
import { useCanViewWmsPrices } from '../../../lib/wms/priceVisibility';
import { getVoucherTabLabels } from '../../../lib/wms/voucherStatusLabels';
import { useImports, useApproveImport, useUnapproveImport, useDeleteImport } from '../../../hooks/useImports';
import { useProjects } from '../../../hooks/useProjects';
import { DEFAULT_LIST_PAGE_SIZE } from '../../../constants/pagination';
import { importsService } from '../../../services/importsService';
import { missingReceiptEvidence } from './importUtils';

export type ImportInvoiceFilter = 'all' | 'invoiced' | 'uninvoiced';

export function useImportListController(
  initialProjectCode?: string,
  openVoucherCode?: string,
  onClearOpenVoucherCode?: () => void,
) {
  const [activeTab, setActiveTab] = useState('all');
  const [invoiceFilter, setInvoiceFilter] = useState<ImportInvoiceFilter>('all');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_LIST_PAGE_SIZE);

  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<Import | null>(null);
  const [isEvidencePending, setIsEvidencePending] = useState(false);

  const [budgetConfirmImport, setBudgetConfirmImport] = useState<Import | null>(null);
  const [budgetExceeded, setBudgetExceeded] = useState<ImportBudgetExceededApiDto | null>(null);
  const [pendingSettlement, setPendingSettlement] = useState<ImportApproveSettlementPayload | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Import | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const selfRemovedIdRef = useRef<string | null>(null);

  const { data: imports = [], isLoading, isError, error } = useImports({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });
  const prevImportsRef = useRef(imports);
  const { data: projectsPage } = useProjects({ pageSize: 100, status: 'Active' });
  const approveMutation = useApproveImport();
  const unapproveMutation = useUnapproveImport();
  const deleteMutation = useDeleteImport();

  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canApproveImport = has('wms.imports.approve');
  const canBypassEvidence = isAdmin || has('wms.imports.approve_without_evidence');
  const canCancelPendingImport = isAdmin || has('wms.imports.cancel_pending');
  const canDeleteImport = has('wms.imports.create') || canCancelPendingImport;
  const canViewPrices = useCanViewWmsPrices();

  const projects = useMemo(() => projectsPage?.items ?? [], [projectsPage?.items]);
  const voucherTabs = getVoucherTabLabels('import');

  // Thủ kho: chỉ xem và duyệt dự kiến + thực tế (phiếu nháp/dự kiến được tạo bên Mua hàng PO).
  const warehouseImports = useMemo(
    () => imports.filter(i =>
      (i.status === 'pending' || i.status === 'approved')
      && !i.isDirectProcurement
      && (!initialProjectCode || i.project === initialProjectCode)),
    [imports, initialProjectCode],
  );

  const tabs = useMemo(() => [
    { id: 'all', label: 'Tất cả', count: warehouseImports.length },
    { id: 'pending', label: voucherTabs.pending, count: warehouseImports.filter(i => i.status === 'pending').length },
    { id: 'approved', label: voucherTabs.approved, count: warehouseImports.filter(i => i.status === 'approved').length },
  ], [warehouseImports, voucherTabs]);

  const filtered = useMemo(() => {
    let list = warehouseImports;
    if (activeTab !== 'all') list = list.filter(i => i.status === activeTab);
    if (invoiceFilter === 'invoiced') list = list.filter(i => Boolean(i.isInvoiced));
    else if (invoiceFilter === 'uninvoiced') list = list.filter(i => !i.isInvoiced);
    if (search.trim()) {
      list = list.filter(i =>
        matchesVietnameseSearch(
          search,
          i.voucherCode,
          i.supplier,
          i.referenceCode,
          i.invoiceNumber,
          i.project,
        ),
      );
    }
    return list;
  }, [warehouseImports, activeTab, invoiceFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const projectName = (code?: string) =>
    projects.find(p => p.projectCode === code)?.projectName ?? code ?? '—';

  const reloadImport = async (id: string) => {
    const refreshed = await importsService.getById(id);
    if (refreshed) {
      setSelected(prev => (prev?.id === id ? refreshed : prev));
    }
    return refreshed;
  };

  const runApprove = async (
    imp: Import,
    bypassBudget: boolean,
    settlement?: ImportApproveSettlementPayload | null,
  ) => {
    try {
      await approveMutation.mutateAsync({
        id: imp.id,
        confirmOverBudget: bypassBudget || !canViewPrices,
        lines: settlement?.lines,
        shortageReport: settlement?.shortageReport,
        defectReason: settlement?.defectReason,
      });
      showToast('success', `Đã duyệt phiếu ${imp.voucherCode}.`);
      setBudgetConfirmImport(null);
      setBudgetExceeded(null);
      setPendingSettlement(null);
      setShowDetail(false);
    } catch (err) {
      const budget = canViewPrices ? parseImportBudgetExceeded(err) : null;
      if (budget) {
        setBudgetConfirmImport(imp);
        setBudgetExceeded(budget);
        setPendingSettlement(settlement ?? null);
        return;
      }
      showApiErrorToast(err, 'Không thể duyệt phiếu');
    }
  };

  const handleApprove = async (imp: Import, settlement: ImportApproveSettlementPayload) => {
    const text = (settlement.evaluation ?? imp.receiptEvaluation ?? '').trim();
    const hasPhoto = (imp.attachments ?? []).some(a => a.kind === 'photo' || a.kind === 'defect_photo');
    const hasDoc = (imp.attachments ?? []).some(a => a.kind === 'document');

    if (missingReceiptEvidence({ canBypassEvidence, evaluation: text, hasPhoto, hasDocument: hasDoc })) {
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
        await reloadImport(imp.id);
      }
      await runApprove(imp, false, settlement);
    } catch (err) {
      showApiErrorToast(err, 'Không thể duyệt phiếu');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const isInvoicedParam =
        invoiceFilter === 'invoiced'
          ? 'true'
          : invoiceFilter === 'uninvoiced'
            ? 'false'
            : undefined;
      const ok = await downloadVoucherExport(
        '/api/imports/export',
        `FileNhapKhoMISA_${new Date().toISOString().slice(0, 10)}.xlsx`,
        {
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          status: activeTab,
          search,
          isInvoiced: isInvoicedParam,
        },
      );
      if (ok) showToast('success', 'Đã xuất file Excel MISA.');
    } catch (err) {
      showApiErrorToast(err, 'Không thể xuất file Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const openDetail = (imp: Import) => {
    selfRemovedIdRef.current = null;
    setSelected(imp);
    setShowDetail(true);
    if (typeof importsService?.getById === 'function') {
      void reloadImport(imp.id).catch(() => {
        /* keep list summary when detail refresh fails transiently */
      });
    }
  };

  useEffect(() => {
    if (!showDetail || !selected || isLoading || isError) {
      if (!isLoading && !isError) {
        prevImportsRef.current = imports;
      }
      return;
    }
    const fresh = imports.find(i => i.id === selected.id);
    if (!fresh) {
      const isSelfRemoved = selfRemovedIdRef.current === selected.id;
      selfRemovedIdRef.current = null;
      setShowDetail(false);
      setSelected(null);
      setBudgetConfirmImport(null);
      setDeleteTarget(null);
      if (!isSelfRemoved) {
        showToast(
          'warning',
          `Phiếu nhập kho ${selected.voucherCode} đã bị hủy.`,
        );
      }
      prevImportsRef.current = imports;
      return;
    }
    if (imports !== prevImportsRef.current && fresh !== selected) {
      setSelected(fresh);
    }
    prevImportsRef.current = imports;
  }, [showDetail, selected, imports, isLoading, isError]);

  const openDetailRef = useRef(openDetail);
  useEffect(() => {
    openDetailRef.current = openDetail;
  });

  const handledOpenVoucherRef = useRef<string | null>(null);
  useEffect(() => {
    if (!openVoucherCode || isLoading || imports.length === 0) return;
    if (handledOpenVoucherRef.current === openVoucherCode) return;
    const targetCode = openVoucherCode.toLowerCase();
    const match =
      warehouseImports.find(i => i.voucherCode.toLowerCase() === targetCode)
      ?? imports.find(i => i.voucherCode.toLowerCase() === targetCode);
    if (match) {
      handledOpenVoucherRef.current = openVoucherCode;
      setSearch(openVoucherCode);
      openDetailRef.current(match);
      onClearOpenVoucherCode?.();
    }
  }, [openVoucherCode, isLoading, imports, warehouseImports, onClearOpenVoucherCode]);

  const handleUploadAttachment = async (
    imp: Import,
    file: File,
    kind: 'document' | 'photo' | 'defect_photo',
  ) => {
    try {
      setIsEvidencePending(true);
      await importsService.uploadAttachment(imp.id, file, kind);
      await reloadImport(imp.id);
      showToast('success', 'Đã tải file lên phiếu nhập.');
    } catch (err) {
      showApiErrorToast(err, 'Không tải được file.');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleDeleteAttachment = async (imp: Import, attachmentId: string) => {
    try {
      setIsEvidencePending(true);
      await importsService.deleteAttachment(imp.id, attachmentId);
      await reloadImport(imp.id);
      showToast('success', 'Đã xóa file đính kèm.');
    } catch (err) {
      showApiErrorToast(err, 'Không thể xóa file.');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleDownloadAttachment = async (imp: Import, attachmentId: string, fileName: string) => {
    try {
      const blob = await importsService.downloadAttachment(imp.id, attachmentId);
      await saveBlob(blob, fileName);
    } catch (err) {
      showApiErrorToast(err, 'Không thể tải file');
    }
  };

  const handleSaveEvaluation = async (imp: Import, evaluation: string) => {
    try {
      setIsEvidencePending(true);
      await importsService.updateReceiptEvaluation(imp.id, evaluation.trim());
      await reloadImport(imp.id);
      showToast('success', 'Đã lưu đánh giá nhận hàng.');
    } catch (err) {
      showApiErrorToast(err, 'Không thể lưu đánh giá');
    } finally {
      setIsEvidencePending(false);
    }
  };

  const handleInvoiceUpdated = (updated: Import) => {
    setSelected(prev => (prev?.id === updated.id ? updated : prev));
  };

  const handleUnapprove = async (imp: Import) => {
    selfRemovedIdRef.current = imp.id;
    try {
      await unapproveMutation.mutateAsync(imp.id);
      showToast('success', `Đã hủy duyệt phiếu ${imp.voucherCode}.`);
      setShowDetail(false);
      setSelected(null);
    } catch (err) {
      selfRemovedIdRef.current = null;
      showApiErrorToast(err, `Không thể hủy duyệt phiếu ${imp.voucherCode}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const isPendingTarget = deleteTarget.status === 'pending';
    if (deleteTarget.status !== 'draft' && !(isPendingTarget && canCancelPendingImport)) {
      showToast('error', 'Chỉ phiếu nháp mới được xóa.');
      setDeleteTarget(null);
      return;
    }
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
          : 'Không xóa được phiếu nhập.',
      );
    }
  };

  return {
    activeTab, setActiveTab,
    invoiceFilter, setInvoiceFilter,
    search, setSearch,
    dateFrom, setDateFrom,
    dateTo, setDateTo,
    page, setPage,
    pageSize, setPageSize,
    showDetail, setShowDetail,
    selected,
    isEvidencePending,
    budgetConfirmImport, setBudgetConfirmImport,
    budgetExceeded, setBudgetExceeded,
    pendingSettlement,
    deleteTarget, setDeleteTarget,
    isExporting,
    isLoading, isError, error,
    approveMutation,
    unapproveMutation,
    deleteMutation,
    canApproveImport,
    canBypassEvidence,
    canDeleteImport,
    canViewPrices,
    tabs, filtered, totalPages, paginated,
    projectName,
    runApprove,
    handleApprove,
    handleUnapprove,
    handleConfirmDelete,
    handleExportExcel,
    openDetail,
    handleUploadAttachment,
    handleDeleteAttachment,
    handleDownloadAttachment,
    handleSaveEvaluation,
    handleInvoiceUpdated,
  };
}
