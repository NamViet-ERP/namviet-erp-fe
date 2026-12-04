import { useMemo, useState } from 'react';
import { CheckCircle2, FileCheck2, Lock, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import Button from '../../../components/ui/Button';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import SearchBar from '../../../components/ui/SearchBar';
import SectionCard from '../../../components/ui/SectionCard';
import StatusBadge from '../../../components/ui/StatusBadge';
import TableShell from '../../../components/ui/TableShell';
import { showToast } from '../../../components/ui/Toast';
import { usePermission } from '../../../hooks/usePermission';
import {
  useCreatePurchasePaymentDocType,
  useDeletePurchasePaymentDocType,
  usePurchasePaymentDocTypes,
  useUpdatePurchasePaymentDocType,
} from '../../../hooks/usePurchasePaymentDocTypes';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { matchesVietnameseSearch } from '../../../lib/vietnamese';
import type { PurchasePaymentDocTypeDto } from '../../../services/purchasePaymentDocTypesService';
import PurchasePaymentDocTypeModal, {
  type DocTypeFormSubmitPayload,
} from './PurchasePaymentDocTypeModal';

type StatusFilter = 'all' | 'active' | 'inactive';

const STATUS_FILTER_OPTIONS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'active', label: 'Đang dùng' },
  { id: 'inactive', label: 'Ngừng dùng' },
];

export default function PurchasePaymentDocTypesPanel() {
  const { has } = usePermission();
  const canUpdate = has('purchasing.settings.update');

  const { data: docTypes = [], isLoading, isError, error, refetch } = usePurchasePaymentDocTypes({
    activeOnly: false,
  });
  const createMutation = useCreatePurchasePaymentDocType();
  const updateMutation = useUpdatePurchasePaymentDocType();
  const deleteMutation = useDeletePurchasePaymentDocType();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PurchasePaymentDocTypeDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PurchasePaymentDocTypeDto | null>(null);

  const filtered = useMemo(() => {
    return docTypes
      .filter(item => {
        if (statusFilter === 'active' && !item.isActive) return false;
        if (statusFilter === 'inactive' && item.isActive) return false;
        if (searchTerm.trim()) {
          return matchesVietnameseSearch(searchTerm, item.code, item.name, item.description);
        }
        return true;
      })
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  }, [docTypes, statusFilter, searchTerm]);

  const nextSortOrder = useMemo(() => {
    const maxSort = docTypes.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    return maxSort + 1;
  }, [docTypes]);

  const activeCount = useMemo(
    () => docTypes.filter(item => item.isActive).length,
    [docTypes],
  );

  const openCreateModal = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEditModal = (item: PurchasePaymentDocTypeDto) => {
    setEditTarget(item);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditTarget(null);
  };

  const handleModalSubmit = async (payload: DocTypeFormSubmitPayload) => {
    try {
      if (editTarget) {
        await updateMutation.mutateAsync({
          id: editTarget.id,
          body: {
            name: payload.name,
            description: payload.description,
            sortOrder: payload.sortOrder,
            isActive: payload.isActive,
          },
        });
        showToast('success', `Đã cập nhật loại chứng từ "${payload.name}".`);
      } else {
        const created = await createMutation.mutateAsync({
          code: payload.code,
          name: payload.name,
          description: payload.description,
          sortOrder: payload.sortOrder,
          isActive: payload.isActive,
        });
        showToast('success', `Đã thêm loại chứng từ "${created.name}".`);
      }
      closeModal();
    } catch (err) {
      showToast(
        'error',
        getApiErrorMessage(err, editTarget ? 'Không thể cập nhật loại chứng từ.' : 'Không thể thêm loại chứng từ.'),
      );
    }
  };

  const handleToggleActive = async (item: PurchasePaymentDocTypeDto) => {
    const nextActive = !item.isActive;
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        body: {
          name: item.name,
          description: item.description,
          sortOrder: item.sortOrder,
          isActive: nextActive,
        },
      });
      showToast(
        'success',
        nextActive
          ? `Đã kích hoạt lại "${item.name}".`
          : `Đã ngừng sử dụng "${item.name}".`,
      );
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể thay đổi trạng thái chứng từ.'));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showToast('success', `Đã xóa loại chứng từ "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể xóa loại chứng từ.'));
    }
  };

  const colCount = canUpdate ? 7 : 6;
  const errorMessage = isError
    ? getApiErrorMessage(error, 'Không tải được danh mục loại chứng từ thanh toán.')
    : null;
  const emptyMessage = searchTerm.trim() || statusFilter !== 'all'
    ? 'Không tìm thấy loại chứng từ khớp bộ lọc.'
    : 'Chưa có loại chứng từ thanh toán nào.';

  return (
    <>
      <SectionCard
        title="Danh mục loại chứng từ thanh toán"
        description="Cấu hình danh sách chứng từ bắt buộc theo từng đợt thanh toán trên Đơn hàng (PO) và Đề nghị thanh toán (DNTT)."
        actions={
          canUpdate ? (
            <Button
              type="button"
              variant="filled"
              size="sm"
              leftIcon={Plus}
              onClick={openCreateModal}
            >
              Thêm loại chứng từ
            </Button>
          ) : undefined
        }
        noPadding
      >
        <div className="erp-filter-toolbar">
          <div className="erp-filter-toolbar__bar px-5">
            <div className="erp-filter-toolbar__controls">
              <SearchBar
                value={searchTerm}
                onChange={setSearchTerm}
                onRefresh={() => { void refetch(); }}
                placeholder="Tìm theo mã, tên hoặc mô tả..."
                ariaLabel="Tìm loại chứng từ thanh toán"
              />
              {/* Segmented Pill Switcher */}
              <div
                role="group"
                aria-label="Lọc trạng thái loại chứng từ"
                className="inline-flex p-1 rounded-lg bg-[var(--md-surface-container-high)] border border-[var(--md-outline-variant)] text-xs"
              >
                {STATUS_FILTER_OPTIONS.map(option => {
                  const active = statusFilter === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(option.id)}
                      className={`inline-flex items-center px-3 py-1.5 rounded-md font-medium transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                          : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="erp-filter-toolbar__actions text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">
              Đang dùng: <strong className="text-[var(--md-on-surface)]">{activeCount}</strong>/{docTypes.length}
            </div>
          </div>
        </div>

        <TableShell
          colSpan={colCount}
          loading={isLoading}
          skeletonRows={5}
          error={errorMessage}
          isEmpty={filtered.length === 0}
          emptyIcon={FileCheck2}
          emptyMessage={emptyMessage}
          emptyAction={
            canUpdate && docTypes.length === 0 ? (
              <Button type="button" variant="filled" size="sm" leftIcon={Plus} onClick={openCreateModal}>
                Thêm loại chứng từ
              </Button>
            ) : undefined
          }
          header={(
            <tr>
              <th className="table-header-cell w-14 text-center">STT</th>
              <th className="table-header-cell">Mã chứng từ</th>
              <th className="table-header-cell">Tên loại chứng từ</th>
              <th className="table-header-cell">Mô tả</th>
              <th className="table-header-cell w-24 text-center">Thứ tự</th>
              <th className="table-header-cell w-32 text-center">Trạng thái</th>
              {canUpdate ? (
                <th className="table-header-cell w-44 text-center table-sticky-col-end">Thao tác</th>
              ) : null}
            </tr>
          )}
        >
          {filtered.map((item, idx) => (
            <tr key={item.id} className="table-row">
              <td className="table-cell text-center tabular-nums text-[var(--md-on-surface-variant)]">
                {idx + 1}
              </td>
              <td className="table-cell">
                <div className="inline-flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-semibold text-[var(--md-on-surface)]">
                    {item.code}
                  </span>
                  {item.isSystem ? (
                    <StatusBadge tone="info" icon={Lock} label="Hệ thống" />
                  ) : null}
                </div>
              </td>
              <td className="table-cell font-medium text-[var(--md-on-surface)]">
                {item.name}
              </td>
              <td className="table-cell text-[var(--md-on-surface-variant)]">
                {item.description || '—'}
              </td>
              <td className="table-cell text-center tabular-nums">
                {item.sortOrder}
              </td>
              <td className="table-cell text-center">
                <StatusBadge
                  tone={item.isActive ? 'success' : 'neutral'}
                  label={item.isActive ? 'Đang dùng' : 'Ngừng dùng'}
                />
              </td>
              {canUpdate ? (
                <td className="table-cell text-center table-sticky-col-end">
                  <div className="inline-flex items-center justify-center gap-1">
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      leftIcon={Pencil}
                      aria-label={`Sửa ${item.name}`}
                      title={`Sửa ${item.name}`}
                      onClick={() => openEditModal(item)}
                    >
                      Sửa
                    </Button>
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      leftIcon={item.isActive ? Power : CheckCircle2}
                      aria-label={`${item.isActive ? 'Ngừng dùng' : 'Kích hoạt'} ${item.name}`}
                      title={item.isActive ? 'Ngừng sử dụng loại chứng từ này' : 'Kích hoạt lại loại chứng từ này'}
                      disabled={updateMutation.isPending}
                      onClick={() => { void handleToggleActive(item); }}
                    >
                      {item.isActive ? 'Ngừng dùng' : 'Kích hoạt'}
                    </Button>
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      leftIcon={Trash2}
                      disabled={item.isSystem || deleteMutation.isPending}
                      aria-label={`Xóa ${item.name}`}
                      title={
                        item.isSystem
                          ? 'Loại chứng từ hệ thống mặc định không thể xóa'
                          : `Xóa ${item.name}`
                      }
                      onClick={() => setDeleteTarget(item)}
                    >
                      Xóa
                    </Button>
                  </div>
                </td>
              ) : null}
            </tr>
          ))}
        </TableShell>
      </SectionCard>

      <PurchasePaymentDocTypeModal
        key={editTarget ? `edit-${editTarget.id}` : modalOpen ? 'create-open' : 'closed'}
        isOpen={modalOpen}
        target={editTarget}
        defaultSortOrder={nextSortOrder}
        isSaving={createMutation.isPending || updateMutation.isPending}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => { void handleDeleteConfirm(); }}
        title="Xóa loại chứng từ"
        message={
          deleteTarget ? (
            <>
              Bạn có chắc muốn xóa loại chứng từ{' '}
              <strong className="confirm-dialog__emphasis">&ldquo;{deleteTarget.name}&rdquo;</strong>{' '}
              (<span className="font-mono">{deleteTarget.code}</span>)?
              <br />
              <span className="confirm-dialog__subtext">
                Nếu chứng từ đã được gắn trên PO hoặc DNTT cũ, hãy chọn &ldquo;Ngừng dùng&rdquo; thay vì xóa.
              </span>
            </>
          ) : null
        }
        confirmLabel="Xóa vĩnh viễn"
        cancelLabel="Hủy bỏ"
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
