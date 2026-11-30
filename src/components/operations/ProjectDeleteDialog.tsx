import ConfirmDialog from '../ui/ConfirmDialog';
import { showToast } from '../ui/Toast';
import { useDeleteProject } from '../../hooks/useProjects';
import { getApiErrorMessage } from '../../lib/apiClient';
import type { WarehouseProjectApiDto } from '../../types/wms';

interface ProjectDeleteDialogProps {
  project: Pick<WarehouseProjectApiDto, 'projectCode' | 'projectName'> | null;
  onClose: () => void;
  onDeleted?: () => void;
  context?: 'epc' | 'warehouse';
}

export default function ProjectDeleteDialog({
  project,
  onClose,
  onDeleted,
  context = 'epc',
}: ProjectDeleteDialogProps) {
  const deleteMutation = useDeleteProject();
  const isWarehouse = context === 'warehouse';

  const title = isWarehouse ? 'Xóa kho dự án' : 'Xóa dự án';
  const confirmLabel = isWarehouse ? 'Xóa kho' : 'Xóa dự án';
  const fallbackError = isWarehouse ? 'Không thể xóa kho dự án' : 'Không thể xóa dự án';

  const handleConfirm = async () => {
    if (!project) return;
    const successToast = isWarehouse
      ? `Đã xóa kho dự án ${project.projectCode}.`
      : `Đã xóa dự án ${project.projectCode}.`;
    try {
      await deleteMutation.mutateAsync(project.projectCode);
      showToast('success', successToast);
      onClose();
      onDeleted?.();
    } catch (err) {
      showToast('error', getApiErrorMessage(err, fallbackError));
    }
  };

  return (
    <ConfirmDialog
      isOpen={Boolean(project)}
      onClose={onClose}
      onConfirm={() => { void handleConfirm(); }}
      title={title}
      confirmLabel={confirmLabel}
      cancelLabel="Hủy"
      variant="danger"
      isLoading={deleteMutation.isPending}
      message={
        project ? (
          <div className="space-y-2 text-left">
            <p>
              Bạn có chắc chắn muốn xóa {isWarehouse ? 'kho dự án' : 'dự án'}{' '}
              <strong>{project.projectName}</strong> ({project.projectCode})?
            </p>
            <p className="text-[var(--md-on-surface-variant)] text-sm">
              {isWarehouse
                ? 'Thao tác này chỉ dành cho trường hợp tạo nhầm khi kho chưa có mặt hàng, chứng từ kho hay KHMH/PO phát sinh. Dữ liệu kho dự án và hồ sơ dự án trống tương ứng sẽ bị xóa.'
                : 'Thao tác này không thể hoàn tác và chỉ áp dụng khi dự án chưa phát sinh tồn kho, chứng từ kho, kiểm kê, KHMH, dự toán, đơn hàng (PO), hợp đồng hay phiếu hàng lỗi. Hồ sơ dự án EPC và kho dự án trống tương ứng sẽ bị xóa.'}
            </p>
          </div>
        ) : ''
      }
    />
  );
}
