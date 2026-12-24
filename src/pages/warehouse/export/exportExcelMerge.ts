import type { Export } from '../../../types';
import type {
  ExportParseErrorApiDto,
  ExportParseResultApiDto,
} from '../../../types/api/exportParseApi';
import type { WarehouseProjectInventoryApiDto } from '../../../types/wms';
import { fmtStockQty } from '../../../lib/wms/stockQtyFormat';
import { emptyQtyLine, type MaterialQtyLine } from '../voucher/voucherFormTypes';
import { availableExportQty } from './exportUtils';

export interface ExportExcelMergeResult {
  items: MaterialQtyLine[];
  errors: ExportParseErrorApiDto[];
  warnings: ExportParseErrorApiDto[];
  validCount: number;
  errorCount: number;
}

/**
 * Merge parsed Excel export lines into current form items, checking project available stock.
 * - Drops empty placeholder lines.
 * - Sums qty when materialCode already exists in current items.
 * - Excludes lines with no available stock in the chosen project as errors.
 * - Keeps lines exceeding available stock and records a warning.
 */
export function mergeParsedExportLines(
  currentItems: MaterialQtyLine[],
  parsed: ExportParseResultApiDto,
  projectInventory: WarehouseProjectInventoryApiDto[],
  originalItems?: Export['items'],
): ExportExcelMergeResult {
  const merged: MaterialQtyLine[] = currentItems
    .filter(it => Boolean(it.materialCode.trim()))
    .map(it => ({ ...it }));

  const errors: ExportParseErrorApiDto[] = [...parsed.errors];
  const warnings: ExportParseErrorApiDto[] = [];
  let validCount = 0;

  for (const line of parsed.lines) {
    const code = line.materialCode.trim();
    if (!code) continue;

    const totalAvailable = availableExportQty(projectInventory, code, [], -1, originalItems);
    if (totalAvailable <= 0) {
      errors.push({
        row: line.rowNumbers[0] ?? 0,
        field: code,
        message: 'Vật tư không có tồn khả dụng tại kho dự án',
      });
      continue;
    }

    validCount += 1;
    const existingIdx = merged.findIndex(it => it.materialCode === code);
    let resultingQty: number;
    if (existingIdx >= 0) {
      resultingQty = (Number(merged[existingIdx].qty) || 0) + line.qty;
      merged[existingIdx] = {
        ...merged[existingIdx],
        qty: String(resultingQty),
      };
    } else {
      resultingQty = line.qty;
      merged.push({
        materialCode: code,
        qty: String(line.qty),
      });
    }

    if (resultingQty > totalAvailable && !warnings.some(w => w.field === code)) {
      warnings.push({
        row: line.rowNumbers[0] ?? 0,
        field: code,
        message: `Vượt tồn khả dụng (còn ${fmtStockQty(totalAvailable)})`,
      });
    }
  }

  return {
    items: merged.length > 0 ? merged : [{ ...emptyQtyLine }],
    errors,
    warnings,
    validCount,
    errorCount: errors.length,
  };
}
