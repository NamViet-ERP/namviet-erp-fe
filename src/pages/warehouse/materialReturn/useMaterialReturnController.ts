import { useEffect, useMemo, useRef, useState } from 'react';
import { showToast } from '../../../components/ui/Toast';
import { showApiErrorToast } from '../../../lib/apiErrorToast';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import { getVoucherTabLabels } from '../../../lib/wms/voucherStatusLabels';
import { getExportReturnFormFieldErrors } from '../../../lib/wms/exportReturnFormSchema';
import { getFrozenProjectError } from '../../../lib/wms/stocktakeFreeze';
import { useFrozenProjects } from '../../../hooks/useFrozenProjects';
import { useProjects } from '../../../hooks/useProjects';
import {
  useApproveExportReturn,
  useCreateExportReturn,
  useExportReturns,
  useReturnableExports,
  useReturnableLines,
  useSubmitExportReturn,
  useUnapproveExportReturn,
  useUpdateExportReturn,
} from '../../../hooks/useExportReturns';
import { DEFAULT_LIST_PAGE_SIZE } from '../../../constants/pagination';
import { exportReturnsService, type CreateExportReturnDto } from '../../../services/exportReturnsService';
import type { ExportReturn } from '../../../types';
import { linesToFormLines, mergeEditFormLines, type ExportReturnFormLine } from './exportReturnFormTypes';

export function useMaterialReturnController(initialProjectCode?: string) {
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_LIST_PAGE_SIZE);
  const [showCreate, setShowCreate] = useState(Boolean(initialProjectCode));
  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<ExportReturn | null>(null);
  const [editing, setEditing] = useState<ExportReturn | null>(null);
  const selfRemovedIdRef = useRef<string | null>(null);

  const [projectCode, setProjectCode] = useState(initialProjectCode ?? '');
  const [sourceExportId, setSourceExportId] = useState('');
  const [note, setNote] = useState('');
  const [formLines, setFormLines] = useState<ExportReturnFormLine[]>([]);
  const [createPhotoFiles, setCreatePhotoFiles] = useState<File[]>([]);
  const [createErrors, setCreateErrors] = useState<ReturnType<typeof getExportReturnFormFieldErrors>>({});

  const { data: projectsPage } = useProjects({ pageSize: 100, status: 'Active' });
  const projects = useMemo(() => projectsPage?.items ?? [], [projectsPage?.items]);
  const frozenByProjectCode = useFrozenProjects();
  const excludeReturnId = editing?.id;

  const {
    data: returnableExports = [],
    isLoading: exportsLoading,
  } = useReturnableExports(showCreate ? projectCode || undefined : undefined, excludeReturnId);

  const {
    data: returnableLines = [],
    isLoading: linesLoading,
    isError: linesError,
  } = useReturnableLines(
    showCreate && sourceExportId ? sourceExportId : undefined,
    excludeReturnId,
  );

  const {
    data: exportReturns = [],
    isLoading: returnsLoading,
    isError: returnsError,
    error: returnsQueryError,
  } = useExportReturns({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });
  const prevExportReturnsRef = useRef(exportReturns);

  const createMutation = useCreateExportReturn();
  const updateMutation = useUpdateExportReturn();
  const approveMutation = useApproveExportReturn();
  const unapproveMutation = useUnapproveExportReturn();
  const submitMutation = useSubmitExportReturn();

  useEffect(() => {
    if (!showCreate || !sourceExportId || linesLoading) return;
    if (linesError) {
      setFormLines([]);
      return;
    }
    if (editing) {
      setFormLines(mergeEditFormLines(returnableLines, editing.items));
      return;
    }
    setFormLines(linesToFormLines(returnableLines));
  }, [showCreate, sourceExportId, returnableLines, linesLoading, linesError, editing]);

  const voucherTabs = getVoucherTabLabels('exportReturn');
  const tabs = useMemo(() => [
    { id: 'all', label: 'Tất cả', count: exportReturns.length },
    { id: 'draft', label: voucherTabs.draft, count: exportReturns.filter(r => r.status === 'draft').length },
    { id: 'pending', label: voucherTabs.pending, count: exportReturns.filter(r => r.status === 'pending').length },
    { id: 'approved', label: voucherTabs.approved, count: exportReturns.filter(r => r.status === 'approved').length },
  ], [exportReturns, voucherTabs]);

  const filtered = useMemo(() => {
    let list = exportReturns;
    if (activeTab !== 'all') list = list.filter(r => r.status === activeTab);
    if (search.trim()) {
      list = list.filter(r =>
        matchesVietnameseSearch(
          search,
          r.voucherCode,
          r.sourceExportCode,
          r.projectName,
          r.project,
        ),
      );
    }
    return list;
  }, [exportReturns, activeTab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const resetForm = () => {
    setEditing(null);
    setProjectCode(initialProjectCode ?? '');
    setSourceExportId('');
    setNote('');
    setFormLines([]);
    setCreatePhotoFiles([]);
    setCreateErrors({});
  };

  const buildDto = (status: 'draft' | 'pending', requireNote: boolean): CreateExportReturnDto | null => {
    const validLines = formLines.filter(l => l.sku && Number(l.returnQty) > 0);
    const qtyOverflow = validLines.some(l => Number(l.returnQty) > l.remainingQty);
    const fieldErrors = getExportReturnFormFieldErrors(
      projectCode,
      sourceExportId,
      validLines.map(l => ({ sku: l.sku, returnQty: l.returnQty, remainingQty: l.remainingQty })),
      qtyOverflow,
      frozenByProjectCode,
      requireNote ? note : undefined,
    );
    if (Object.keys(fieldErrors).length > 0) {
      setCreateErrors(fieldErrors);
      return null;
    }
    setCreateErrors({});

    return {
      voucherCode: '',
      date: new Date().toLocaleDateString('vi-VN'),
      sourceExportId,
      project: projectCode.trim(),
      items: validLines.map(line => ({
        productId: line.sku,
        sku: line.sku,
        name: line.name,
        qty: Number(line.returnQty),
        unit: line.unit,
      })),
      status,
      createdBy: '',
      note,
    };
  };

  const handleCreate = async (status: 'draft' | 'pending') => {
    const dto = buildDto('draft', true);
    if (!dto) return;
    if (status === 'pending' && createPhotoFiles.length === 0) {
      showToast('error', 'Chốt hoàn trả dự kiến cần ít nhất 1 ảnh minh chứng.');
      return;
    }
    try {
      const created = await createMutation.mutateAsync(dto);
      for (const file of createPhotoFiles) {
        await exportReturnsService.uploadAttachment(created.id, file, 'photo');
      }
      if (status === 'pending') {
        await submitMutation.mutateAsync(created.id);
        showToast('success', `Phiếu ${created.voucherCode} — hoàn trả dự kiến, chờ duyệt thực tế.`);
      } else {
        showToast('success', `Phiếu nháp ${created.voucherCode} — chưa chốt dự kiến.`);
      }
      setShowCreate(false);
      resetForm();
    } catch (err) {
      showApiErrorToast(err, 'Không tạo được phiếu hoàn trả.');
    }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    const status = editing.status === 'draft' ? 'draft' : 'pending';
    const dto = buildDto(status, true);
    if (!dto) return;
    try {
      await updateMutation.mutateAsync({ id: editing.id, dto: { ...dto, status: editing.status } });
      showToast('success', `Đã cập nhật phiếu ${editing.voucherCode}.`);
      setShowCreate(false);
      resetForm();
    } catch (err) {
      showApiErrorToast(err, 'Không cập nhật được phiếu hoàn trả.');
    }
  };

  const openDetail = async (row: ExportReturn) => {
    selfRemovedIdRef.current = null;
    setSelected(row);
    setShowDetail(true);
    try {
      const fresh = await exportReturnsService.getById(row.id);
      setSelected(prev => (prev?.id === row.id ? fresh : prev));
    } catch {
      /* giữ bản list nếu tải chi tiết lỗi */
    }
  };

  useEffect(() => {
    if (!showDetail || !selected || returnsLoading || returnsError) {
      if (!returnsLoading && !returnsError) {
        prevExportReturnsRef.current = exportReturns;
      }
      return;
    }
    const fresh = exportReturns.find(r => r.id === selected.id);
    if (!fresh) {
      const isSelfRemoved = selfRemovedIdRef.current === selected.id;
      selfRemovedIdRef.current = null;
      setShowDetail(false);
      setSelected(null);
      if (!isSelfRemoved) {
        showToast(
          'warning',
          `Phiếu hoàn trả ${selected.voucherCode} đã bị hủy.`,
        );
      }
      prevExportReturnsRef.current = exportReturns;
      return;
    }
    if (exportReturns !== prevExportReturnsRef.current && fresh !== selected) {
      setSelected(fresh);
    }
    prevExportReturnsRef.current = exportReturns;
  }, [showDetail, selected, exportReturns, returnsLoading, returnsError]);

  const openEdit = (row: ExportReturn) => {
    setEditing(row);
    setProjectCode(row.project ?? '');
    setSourceExportId(row.sourceExportId);
    setNote(row.note);
    setFormLines([]);
    setCreateErrors({});
    setShowCreate(true);
  };

  const handleSubmit = async (row: ExportReturn) => {
    try {
      await submitMutation.mutateAsync(row.id);
      showToast('success', 'Đã chốt dự kiến phiếu hoàn trả.');
      setShowDetail(false);
    } catch (err) {
      showApiErrorToast(err, 'Không chốt được phiếu hoàn trả.');
    }
  };

  const handleApprove = async (row: ExportReturn) => {
    try {
      await approveMutation.mutateAsync(row.id);
      showToast('success', 'Đã duyệt phiếu hoàn trả — vật tư đã về kho dự án.');
      setShowDetail(false);
    } catch (err) {
      showApiErrorToast(err, 'Không duyệt được phiếu hoàn trả.');
    }
  };

  const handleUnapprove = async (row: ExportReturn) => {
    selfRemovedIdRef.current = row.id;
    try {
      await unapproveMutation.mutateAsync(row.id);
      showToast('success', `Đã hủy duyệt phiếu hoàn trả ${row.voucherCode}.`);
      setShowDetail(false);
      setSelected(null);
    } catch (err) {
      selfRemovedIdRef.current = null;
      showApiErrorToast(err, `Không hủy duyệt được phiếu ${row.voucherCode}.`);
    }
  };

  const handleProjectCodeChange = (code: string) => {
    setProjectCode(code);
    setCreateErrors(e => ({ ...e, projectCode: getFrozenProjectError(frozenByProjectCode, code) }));
  };

  const reloadSelected = async () => {
    if (!selected) return;
    const fresh = await exportReturnsService.getById(selected.id);
    setSelected(fresh);
  };

  return {
    activeTab, setActiveTab,
    search, setSearch,
    dateFrom, setDateFrom,
    dateTo, setDateTo,
    page, setPage,
    pageSize, setPageSize,
    showCreate, setShowCreate,
    showDetail, setShowDetail,
    selected, editing,
    projectCode, sourceExportId, setSourceExportId,
    note, setNote, formLines, setFormLines,
    createPhotoFiles, setCreatePhotoFiles, createErrors,
    projects, frozenByProjectCode,
    returnableExports, exportsLoading, linesLoading,
    returnsLoading, returnsError, returnsQueryError,
    createMutation, updateMutation, approveMutation, unapproveMutation, submitMutation,
    tabs, filtered, totalPages, paginated,
    resetForm, handleCreate, handleUpdate, openDetail, openEdit,
    handleSubmit, handleApprove, handleUnapprove, handleProjectCodeChange, reloadSelected,
  };
}
