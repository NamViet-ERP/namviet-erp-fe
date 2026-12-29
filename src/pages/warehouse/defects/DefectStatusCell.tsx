import ApprovalActorBlock from '../../../components/shared/ApprovalActorBlock';
import Badge from '../../../components/ui/Badge';
import type { PurchaseDefectApiDto } from '../../../types/api/poDefectApi';
import { statusLabel, toStatusKey } from './defectUtils';

/** Trạng thái phiếu — thống nhất dùng ApprovalActorBlock khi đã duyệt hoặc đã xử lý. */
export default function DefectStatusCell({ row }: { row: PurchaseDefectApiDto }) {
  if (row.status !== 'approved') {
    return <Badge status={toStatusKey(row.status)} label={statusLabel(row.status)} />;
  }

  if (row.processingPhase === 'processing') {
    return <Badge status="pending" label="Đang xử lý" />;
  }

  if (row.processingPhase === 'processed') {
    return (
      <div className="nv-approval-cell nv-approval-cell--center">
        <Badge status="approved" label="Đã xử lý" />
        <ApprovalActorBlock
          name={row.processedByName}
          at={row.processedAt}
          align="center"
        />
      </div>
    );
  }

  return (
    <div className="nv-approval-cell nv-approval-cell--center">
      <Badge status="approved" label="Đã duyệt" />
      <ApprovalActorBlock
        name={row.approvedByName}
        at={row.approvedAt}
        align="center"
      />
    </div>
  );
}
