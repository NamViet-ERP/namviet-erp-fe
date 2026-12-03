import type { Transfer } from '../../../types';
import type { FactoryStockItemApiDto } from '../../../types/api/purchasingApi';
import type { WarehouseProjectInventoryApiDto } from '../../../types/wms';
import {
  FACTORY_WAREHOUSE_FULL_LABEL,
  FACTORY_WAREHOUSE_ID,
  FACTORY_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL,
  GENERAL_WAREHOUSE_LABEL_LOWER,
} from '../../../lib/wms/stockTerminology';
import { projectInventoryAvailable } from '../../../lib/wms/stockQtyFormat';
import type { MaterialQtyLine, MaterialQtyPhaseLine } from '../voucher/voucherFormTypes';

export type TransferMode = 'return' | 'return-factory' | 'cross-project' | 'factory-issue';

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
        ? 'Đã duyệt — xuất thẳng từ Kho Nhà máy ra Công trường'
        : 'Đã duyệt — xuất từ Kho Nhà máy vào Kho Dự án';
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
  return tf.fromWarehouseId === FACTORY_WAREHOUSE_ID;
}

export function isCrossProjectTransfer(tf: Transfer): boolean {
  return !isFactoryIssueTransfer(tf) && Boolean(tf.toProject || tf.toProjectName);
}

export function isReturnToFactoryTransfer(tf: Transfer): boolean {
  return (
    !isFactoryIssueTransfer(tf)
    && !isCrossProjectTransfer(tf)
    && tf.toWarehouseId === FACTORY_WAREHOUSE_ID
  );
}

export function destinationLabel(tf: Transfer): string {
  if (isFactoryIssueTransfer(tf)) {
    const target = tf.toProjectName || tf.toProject || '—';
    return tf.isFactoryDirectIssue ? `${target} (Xuất thẳng)` : target;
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
  return tf.projectName || tf.fromWarehouseName || tf.project || '—';
}

export function transferModeBadge(tf: Transfer): {
  label: string;
  pillClass: string;
} {
  if (isFactoryIssueTransfer(tf)) {
    return tf.isFactoryDirectIssue
      ? { label: 'Nhà máy → Công trường', pillClass: 'pur-erp__pill pur-erp__pill--warn' }
      : { label: 'Kho Nhà máy → Kho Dự án', pillClass: 'pur-erp__pill pur-erp__pill--info' };
  }
  if (isReturnToFactoryTransfer(tf)) {
    return { label: 'Hoàn trả Nhà máy', pillClass: 'pur-erp__pill pur-erp__pill--neutral' };
  }
  if (isCrossProjectTransfer(tf)) {
    return { label: 'Chuyển kho Dự án', pillClass: 'pur-erp__pill pur-erp__pill--neutral' };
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

export type { MaterialQtyPhaseLine };
