import type { Transfer } from '../../../types';
import type { FactoryStockItemApiDto } from '../../../types/api/purchasingApi';
import type {
  CompanyStockAvailabilityApiDto,
  WarehouseProjectInventoryApiDto,
} from '../../../types/wms';
import {
  FACTORY_WAREHOUSE_FULL_LABEL,
  FACTORY_WAREHOUSE_ID,
  FACTORY_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_ID,
  GENERAL_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL_LOWER,
} from '../../../lib/wms/stockTerminology';
import { projectInventoryAvailable } from '../../../lib/wms/stockQtyFormat';
import type { MaterialQtyLine, MaterialQtyPhaseLine } from '../voucher/voucherFormTypes';

export type TransferMode =
  | 'return'
  | 'return-factory'
  | 'cross-project'
  | 'factory-issue'
  | 'general-issue';

export const EXPORT_PURPOSE_OPTIONS = [
  { value: 'che_tao', label: 'CHẾ TẠO' },
  { value: 'lap_dat', label: 'LẮP ĐẶT' },
] as const;

export function resolveExportPurposeLabel(
  purpose?: string | null,
  purposeLabel?: string | null,
): string {
  if (purposeLabel?.trim()) return purposeLabel.trim();
  const normalized = (purpose ?? '').trim().toLowerCase();
  if (normalized === 'che_tao') return 'CHẾ TẠO';
  if (normalized === 'lap_dat') return 'LẮP ĐẶT';
  return '';
}

export function exportPurposePillClass(purpose?: string | null): string {
  const normalized = (purpose ?? '').trim().toLowerCase();
  if (normalized === 'lap_dat') return 'pur-erp__pill pur-erp__pill--warn';
  return 'pur-erp__pill pur-erp__pill--info';
}

export function transferStatusHint(
  status: Transfer['status'],
  isCrossProjectOrTransfer: boolean | Transfer,
) {
  if (status === 'draft') return 'Nháp — chưa ghi dự kiến';
  if (status === 'pending') return 'Chuyển dự kiến — có thể sửa, chờ duyệt thực tế';
  if (status === 'approved') {
    if (typeof isCrossProjectOrTransfer === 'boolean') {
      return isCrossProjectOrTransfer
        ? 'Chuyển thực tế — đã chuyển sang kho dự án đích'
        : `Chuyển thực tế — đã hoàn về ${GENERAL_WAREHOUSE_LABEL_LOWER}`;
    }
    const tf = isCrossProjectOrTransfer;
    if (isFactoryIssueTransfer(tf)) {
      return tf.isFactoryDirectIssue
        ? `Đã duyệt — xuất thẳng từ ${FACTORY_WAREHOUSE_LABEL} cho Dự án (không qua tồn Kho dự án)`
        : `Đã duyệt — chuyển từ ${FACTORY_WAREHOUSE_LABEL} vào Kho dự án`;
    }
    if (isGeneralIssueTransfer(tf)) {
      return `Đã duyệt — chuyển từ ${GENERAL_WAREHOUSE_LABEL} vào Kho dự án`;
    }
    if (isReturnToFactoryTransfer(tf)) {
      return `Chuyển thực tế — đã hoàn về ${FACTORY_WAREHOUSE_LABEL}`;
    }
    if (isCrossProjectTransfer(tf)) {
      return 'Chuyển thực tế — đã chuyển sang kho dự án đích';
    }
    return `Chuyển thực tế — đã hoàn về ${GENERAL_WAREHOUSE_LABEL_LOWER}`;
  }
  return '';
}

export function isFactoryIssueTransfer(tf: Transfer): boolean {
  return tf.fromWarehouseId === FACTORY_WAREHOUSE_ID && !tf.project?.trim();
}

export function isGeneralIssueTransfer(tf: Transfer): boolean {
  return tf.fromWarehouseId === GENERAL_WAREHOUSE_ID && !tf.project?.trim();
}

export function isCompanyIssueTransfer(tf: Transfer): boolean {
  return isFactoryIssueTransfer(tf) || isGeneralIssueTransfer(tf);
}

export function isCrossProjectTransfer(tf: Transfer): boolean {
  return !isCompanyIssueTransfer(tf) && Boolean(tf.toProject || tf.toProjectName);
}

export function isReturnToFactoryTransfer(tf: Transfer): boolean {
  return (
    !isCompanyIssueTransfer(tf)
    && !isCrossProjectTransfer(tf)
    && tf.toWarehouseId === FACTORY_WAREHOUSE_ID
  );
}

export function destinationLabel(tf: Transfer): string {
  if (isFactoryIssueTransfer(tf)) {
    const target = tf.toProjectName || tf.toProject || '—';
    return tf.isFactoryDirectIssue ? `${target} (Xuất thẳng)` : target;
  }
  if (isGeneralIssueTransfer(tf)) {
    return tf.toProjectName || tf.toProject || '—';
  }
  if (tf.toProjectName) return tf.toProjectName;
  if (tf.toProject) return tf.toProject;
  if (tf.toWarehouseId === FACTORY_WAREHOUSE_ID) {
    return tf.toWarehouseName || FACTORY_WAREHOUSE_LABEL;
  }
  return tf.toWarehouseName || GENERAL_WAREHOUSE_LABEL;
}

export function transferProjectLabel(tf: Transfer): string {
  if (isFactoryIssueTransfer(tf)) {
    return tf.fromWarehouseName || FACTORY_WAREHOUSE_FULL_LABEL;
  }
  if (isGeneralIssueTransfer(tf)) {
    return tf.fromWarehouseName || GENERAL_WAREHOUSE_LABEL;
  }
  return tf.projectName || tf.fromWarehouseName || tf.project || '—';
}

export function transferModeBadge(tf: Transfer): {
  label: string;
  pillClass: string;
} {
  if (isFactoryIssueTransfer(tf)) {
    return tf.isFactoryDirectIssue
      ? { label: `${FACTORY_WAREHOUSE_LABEL} → Công trường`, pillClass: 'pur-erp__pill pur-erp__pill--warn' }
      : { label: `${FACTORY_WAREHOUSE_LABEL} → Kho dự án`, pillClass: 'pur-erp__pill pur-erp__pill--info' };
  }
  if (isGeneralIssueTransfer(tf)) {
    return { label: `${GENERAL_WAREHOUSE_LABEL} → Kho dự án`, pillClass: 'pur-erp__pill pur-erp__pill--ok' };
  }
  if (isReturnToFactoryTransfer(tf)) {
    return { label: `Hoàn trả ${FACTORY_WAREHOUSE_LABEL}`, pillClass: 'pur-erp__pill pur-erp__pill--neutral' };
  }
  if (isCrossProjectTransfer(tf)) {
    return { label: 'Chuyển sang Kho dự án khác', pillClass: 'pur-erp__pill pur-erp__pill--neutral' };
  }
  return { label: `Hoàn trả ${GENERAL_WAREHOUSE_LABEL}`, pillClass: 'pur-erp__pill pur-erp__pill--neutral' };
}

export function inventoryRow(
  inventory: WarehouseProjectInventoryApiDto[],
  materialCode: string,
) {
  return inventory.find(r => r.materialCode === materialCode);
}

export function availableReturnQty(
  inventory: WarehouseProjectInventoryApiDto[],
  materialCode: string,
  items: MaterialQtyLine[],
  lineIdx: number,
) {
  const row = inventoryRow(inventory, materialCode);
  if (!row) return 0;
  const base = projectInventoryAvailable(row);
  const usedInForm = items.reduce((sum, it, i) => {
    if (i === lineIdx || it.materialCode !== materialCode) return sum;
    return sum + (Number(it.qty) || 0);
  }, 0);
  return Math.max(0, base - usedInForm);
}

export function factoryStockRow(
  factoryStock: FactoryStockItemApiDto[],
  materialCode: string,
) {
  return factoryStock.find(r => r.materialCode === materialCode);
}

export function availableFactoryQty(
  factoryStock: FactoryStockItemApiDto[],
  materialCode: string,
  items: MaterialQtyLine[],
  lineIdx: number,
) {
  const row = factoryStockRow(factoryStock, materialCode);
  if (!row) return 0;
  const usedInForm = items.reduce((sum, it, i) => {
    if (i === lineIdx || it.materialCode !== materialCode) return sum;
    return sum + (Number(it.qty) || 0);
  }, 0);
  return Math.max(0, (row.availableQty ?? 0) - usedInForm);
}

export function generalAvailabilityRow(
  availability: CompanyStockAvailabilityApiDto[],
  materialCode: string,
) {
  const normalized = materialCode.trim().toUpperCase();
  if (!normalized) return undefined;
  return availability.find(r => r.materialCode.trim().toUpperCase() === normalized);
}

export function availableGeneralQty(
  availability: CompanyStockAvailabilityApiDto[],
  materialCode: string,
  items: MaterialQtyLine[],
  lineIdx: number,
) {
  const row = generalAvailabilityRow(availability, materialCode);
  if (!row) return 0;
  const usedInForm = items.reduce((sum, it, i) => {
    if (i === lineIdx || it.materialCode !== materialCode) return sum;
    return sum + (Number(it.qty) || 0);
  }, 0);
  return Math.max(0, (row.generalAvailableQty ?? 0) - usedInForm);
}

export type { MaterialQtyPhaseLine };
