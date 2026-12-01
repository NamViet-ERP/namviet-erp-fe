import { AdminClearConfirmModal } from '../../../components/shared/AdminClearCatalogAction';
import { materialsService } from '../../../services/materialsService';

interface MaterialClearConfirmModalProps {
  isOpen: boolean;
  totalCount: number;
  onClose: () => void;
  onCleared: () => Promise<void> | void;
}

export default function MaterialClearConfirmModal({
  isOpen,
  totalCount,
  onClose,
  onCleared,
}: MaterialClearConfirmModalProps) {
  return (
    <AdminClearConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Dọn sạch toàn bộ danh mục vật tư"
      entityName="vật tư"
      totalCount={totalCount}
      unusedPolicyText="Các vật tư chưa phát sinh giao dịch sẽ được xóa hoàn toàn khỏi cơ sở dữ liệu."
      linkedPolicyText="Các vật tư đã có phát sinh giao dịch sẽ được chuyển sang trạng thái lưu trữ để bảo toàn lịch sử phiếu kho."
      onClear={() => materialsService.clearAll()}
      onCleared={onCleared}
    />
  );
}
