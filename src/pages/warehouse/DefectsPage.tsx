import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Check, Plus, Trash2, Undo2, XCircle } from 'lucide-react';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FilterToolbar from '../../components/ui/FilterToolbar';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import PermissionGate from '../../components/auth/PermissionGate';
import { showToast } from '../../components/ui/Toast';
import { showApiErrorToast } from '../../lib/apiErrorToast';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { DEFAULT_LIST_PAGE_SIZE } from '../../constants/pagination';
import {
  useApproveDefect,
  useCancelDefect,
  useDefects,
  useDeleteDefect,
  useUnapproveDefect,
} from '../../hooks/useDefects';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { usePermission } from '../../hooks/usePermission';
import { defectsService } from '../../services/defectsService';
import { queryKeys } from '../../services/queryKeys';
import type { PurchaseDefectApiDto } from '../../types/api/poDefectApi';
import type { DropdownItem } from '../../types';
import type { DefectTab } from './defects/defectTypes';
import { matchesTab } from './defects/defectUtils';
import DefectsTable from './defects/DefectsTable';
import DefectCreateModal from './defects/DefectCreateModal';
import DefectDetailModal from './defects/DefectDetailModal';

const VALID_DEFECT_TABS = new Set<DefectTab>(['all', 'draft', 'pending', 'approved', 'processing', 'processed', 'rejected']);

function parseDefectTab(raw: string | null): DefectTab {
  return raw && VALID_DEFECT_TABS.has(raw as DefectTab) ? (raw as DefectTab) : 'all';
}

export default function DefectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseDefectTab(searchParams.get('tab'));
  const detailId = searchParams.get('id') || null;
  const setActiveTab = (nextTab: DefectTab) => {
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'all') next.delete('tab');
        else next.set('tab', nextTab);
        return next;
      },
      { replace: true },
    );
  };
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_LIST_PAGE_SIZE);
  const [showCreate, setShowCreate] = useState(false);
  const [createEpoch, setCreateEpoch] = useState(0);
  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<PurchaseDefectApiDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseDefectApiDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<PurchaseDefectApiDto | null>(null);
  const [unapproveTarget, setUnapproveTarget] = useState<PurchaseDefectApiDto | null>(null);

  const { has } = usePermission();
  const isAdmin = useIsAdmin();
  const canCreate = has('wms.defects.create');
  const canApprove = has('wms.defects.approve');

  const queryClient = useQueryClient();
  const listQuery = useDefects();
  const approveMutation = useApproveDefect();
  const unapproveMutation = useUnapproveDefect();
  const deleteMutation = useDeleteDefect();
  const cancelMutation = useCancelDefect();

  const activeSelected = useMemo(
    () => (selected ? listQuery.data?.find(r => r.ticketCode === selected.ticketCode) ?? selected : null),
    [listQuery.data, selected],
  );

  const handleSelectedChange = useCallback(
    (row: PurchaseDefectApiDto | null) => {
      setSelected(row);
      if (row) {
        queryClient.setQueryData<PurchaseDefectApiDto[]>(queryKeys.defects.all, prev =>
          prev ? prev.map(item => (item.ticketCode === row.ticketCode ? row : item)) : prev,
        );
      }
    },
    [queryClient],
  );

  const filtered = useMemo(() => {
    let rows = listQuery.data ?? [];
    if (activeTab !== 'all') rows = rows.filter(r => matchesTab(r, activeTab));
    if (search.trim()) {
      rows = rows.filter(r =>
        matchesVietnameseSearch(
          search,
          r.ticketCode,
          r.poCode,
          r.planCode,
          r.projectCode,
          r.supplierName,
        ),
      );
    }
    return rows;
  }, [listQuery.data, activeTab, search]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const tabCounts = useMemo(() => {
    const all = listQuery.data ?? [];
    return {
      all: all.length,
      draft: all.filter(r => matchesTab(r, 'draft')).length,
      pending: all.filter(r => matchesTab(r, 'pending')).length,
      approved: all.filter(r => matchesTab(r, 'approved')).length,
      processing: all.filter(r => matchesTab(r, 'processing')).length,
      processed: all.filter(r => matchesTab(r, 'processed')).length,
      rejected: all.filter(r => matchesTab(r, 'rejected')).length,
    };
  }, [listQuery.data]);

  useEffect(() => {
    if (!detailId) {
      setShowDetail(false);
      setSelected(null);
      return;
    }
    if (selected?.ticketCode === detailId && showDetail) return;
    let cancelled = false;
    void defectsService.getById(detailId).then(fresh => {
      if (cancelled) return;
      handleSelectedChange(fresh);
      setShowDetail(true);
    }).catch(err => {
      if (cancelled) return;
      showApiErrorToast(err, 'Không tải được phiếu');
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.delete('id');
        return next;
      }, { replace: true });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailId]);

  const openDetail = async (row: PurchaseDefectApiDto) => {
    try {
      const fresh = await defectsService.getById(row.ticketCode);
      handleSelectedChange(fresh);
      setShowDetail(true);
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.set('id', row.ticketCode);
        return next;
      });
    } catch (err) {
      showApiErrorToast(err, 'Không tải được phiếu');
    }
  };

  const closeDetail = () => {
    setShowDetail(false);
    setSelected(null);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('id');
      return next;
    });
  };

  const handleApproveRow = async (row: PurchaseDefectApiDto) => {
    try {
      await approveMutation.mutateAsync(row.ticketCode);
      showToast('success', `Đã duyệt ${row.ticketCode} - cập nhật PO/KHMH, không cộng tồn.`);
      if (selected?.ticketCode === row.ticketCode) {
        const fresh = await defectsService.getById(row.ticketCode);
        handleSelectedChange(fresh);
      }
    } catch (err) {
      showApiErrorToast(err, 'Không duyệt được');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.ticketCode);
      showToast('success', `Đã xóa ${deleteTarget.ticketCode}.`);
      if (selected?.ticketCode === deleteTarget.ticketCode) {
        closeDetail();
      }
      setDeleteTarget(null);
    } catch (err) {
      showApiErrorToast(err, 'Không xóa được phiếu');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      const updated = await cancelMutation.mutateAsync(cancelTarget.ticketCode);
      showToast('success', `Đã hủy ${cancelTarget.ticketCode}.`);
      if (selected?.ticketCode === cancelTarget.ticketCode) {
        handleSelectedChange(updated);
      }
      setCancelTarget(null);
    } catch (err) {
      showApiErrorToast(err, 'Không hủy được phiếu');
    }
  };

  const handleConfirmUnapprove = async () => {
    if (!unapproveTarget) return;
    try {
      const updated = await unapproveMutation.mutateAsync(unapproveTarget.ticketCode);
      showToast('success', `Đã hủy duyệt ${unapproveTarget.ticketCode}.`);
      if (selected?.ticketCode === unapproveTarget.ticketCode) {
        handleSelectedChange(updated);
      }
      setUnapproveTarget(null);
    } catch (err) {
      showApiErrorToast(err, `Không hủy duyệt được ${unapproveTarget.ticketCode}`);
    }
  };

  const buildRowActions = (row: PurchaseDefectApiDto): DropdownItem[] => {
    const items: DropdownItem[] = [];
    if (canApprove && row.status === 'pending') {
      items.push({ label: 'Duyệt', icon: Check, onClick: () => void handleApproveRow(row) });
    }
    if (isAdmin && row.status === 'approved') {
      items.push({ label: 'Hủy duyệt', icon: Undo2, onClick: () => setUnapproveTarget(row), danger: true });
    }
    if (canCreate && row.status === 'pending') {
      items.push({ label: 'Hủy phiếu', icon: XCircle, onClick: () => setCancelTarget(row), danger: true });
    }
    if (canCreate && row.status === 'draft') {
      items.push({ label: 'Xóa phiếu', icon: Trash2, onClick: () => setDeleteTarget(row), danger: true });
    }
    return items;
  };

  const defectTabs = [
    { id: 'all', label: 'Tất cả', count: tabCounts.all },
    { id: 'draft', label: 'Nháp', count: tabCounts.draft },
    { id: 'pending', label: 'Chờ duyệt', count: tabCounts.pending },
    { id: 'approved', label: 'Đã duyệt', count: tabCounts.approved },
    { id: 'processing', label: 'Đang xử lý', count: tabCounts.processing },
    { id: 'processed', label: 'Đã xử lý', count: tabCounts.processed },
    { id: 'rejected', label: 'Đã hủy', count: tabCounts.rejected },
  ];

  return (
    <PageShell>
      <PageHeader
        title="Hàng lỗi và Bảo hành"
        subtitle="Ghi nhận hàng lỗi từ PO hoặc từ tồn kho — duyệt xong xử lý nguyên nhân, phản hồi NCC và hướng bảo hành."
        actions={(
          <PermissionGate permission="wms.defects.create">
            <Button
              type="button"
              variant="filled"
              leftIcon={Plus}
              onClick={() => {
                setCreateEpoch(e => e + 1);
                setShowCreate(true);
              }}
            >
              Tạo phiếu hàng lỗi
            </Button>
          </PermissionGate>
        )}
      />

      <SectionCard noPadding>
        <FilterToolbar
          tabs={defectTabs}
          activeTab={activeTab}
          onTabChange={id => { setActiveTab(id as DefectTab); setPage(1); }}
          search={search}
          onSearchChange={v => { setSearch(v); setPage(1); }}
          searchPlaceholder="Tìm mã HL, PO, KHMH, dự án…"
        />

        <DefectsTable
          isLoading={listQuery.isLoading}
          isError={listQuery.isError}
          error={listQuery.error}
          onRetry={() => { void listQuery.refetch(); }}
          rows={paged}
          buildRowActions={buildRowActions}
          onOpenDetail={row => { void openDetail(row); }}
          pagination={
            filtered.length > 0 && !listQuery.isLoading
              ? {
                  itemLabel: 'phiếu HL',
                  currentPage: page,
                  totalPages: Math.max(1, Math.ceil(filtered.length / pageSize) || 1),
                  totalItems: filtered.length,
                  onPageChange: setPage,
                  pageSize,
                  onPageSizeChange: size => { setPageSize(size); setPage(1); },
                }
              : undefined
          }
        />
      </SectionCard>

      <DefectCreateModal
        key={createEpoch}
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
      />

      <DefectDetailModal
        isOpen={showDetail}
        selected={activeSelected}
        onClose={closeDetail}
        onHide={() => setShowDetail(false)}
        onSelectedChange={handleSelectedChange}
        onRequestCancel={row => setCancelTarget(row)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Xóa phiếu hàng lỗi"
        message={deleteTarget ? `Xóa phiếu nháp ${deleteTarget.ticketCode}? Thao tác không hoàn tác.` : ''}
        confirmLabel="Xóa phiếu"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(unapproveTarget)}
        onClose={() => setUnapproveTarget(null)}
        onConfirm={() => void handleConfirmUnapprove()}
        title={`Hủy duyệt ${unapproveTarget?.ticketCode ?? ''}?`}
        message={
          unapproveTarget
            ? `Xác nhận hủy duyệt ${unapproveTarget.ticketCode}? Tồn kho và số lượng trên PO/KHMH sẽ được hoàn tác về trạng thái trước khi duyệt.`
            : ''
        }
        confirmLabel="Xác nhận hủy duyệt"
        cancelLabel="Đóng"
        variant="danger"
        isLoading={unapproveMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => void handleConfirmCancel()}
        title="Hủy phiếu hàng lỗi"
        message={cancelTarget ? `Hủy phiếu chờ duyệt ${cancelTarget.ticketCode}? Phiếu chuyển sang Đã hủy, không trừ tồn.` : ''}
        confirmLabel="Hủy phiếu"
        variant="danger"
        isLoading={cancelMutation.isPending}
      />
    </PageShell>
  );
}
