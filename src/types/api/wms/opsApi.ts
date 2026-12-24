/**
 * WMS alerts / notifications / reports — OpenAPI aliases.
 * Regenerate: `npm run api:sync` (BE must be up).
 */
import type { components } from '../../generated/openapi';

type Schemas = components['schemas'];

export type WmsLowStockAlertApiDto = Schemas['WmsLowStockAlertDto'];
export type WmsNotificationItemApiDto = Schemas['WmsNotificationItemDto'];
export type WmsPendingNotificationsApiDto = Omit<
  Schemas['WmsPendingNotificationsDto'],
  'poShortageCount' | 'poDefectCount' | 'poCommentCount'
> & {
  poShortageCount?: number;
  poDefectCount?: number;
  poCommentCount?: number;
};
export type WmsNotificationHistoryApiDto = Schemas['WmsNotificationHistoryDto'];
export type WmsMovementSummaryApiDto = Schemas['WmsMovementSummaryDto'];
export type WmsStockReportRowApiDto = Schemas['WmsStockReportRowDto'];
export type WmsPendingVoucherRowApiDto = Schemas['WmsPendingVoucherRowDto'];
export type WmsPendingReportApiDto = Schemas['WmsPendingReportDto'];

export interface WmsAccountingStockRowDto {
  warehouseId: string;
  warehouseName: string;
  materialCode: string;
  materialName: string;
  unit: string;
  openingQty: number;
  openingValue: number;
  importQty: number;
  importValue: number;
  exportQty: number;
  exportValue: number;
  closingQty: number;
  closingValue: number;
}

export interface WmsAccountingSummaryReportDto {
  dateFrom?: string | null;
  dateTo?: string | null;
  rows: WmsAccountingStockRowDto[];
}

export interface WmsProjectXntSummaryRowDto {
  projectCode: string;
  projectName: string;
  materialCode: string;
  materialName: string;
  unit: string;
  sourceType: string;
  importWarehouseName: string;
  exportWarehouseName: string;
  openingQty: number;
  openingValue: number;
  importQty: number;
  importValue: number;
  exportQty: number;
  exportValue: number;
  closingQty: number;
  closingValue: number;
}

export interface WmsProjectXntDetailRowDto {
  projectCode: string;
  projectName: string;
  approvedDate: string;
  ticketCode: string;
  materialCode: string;
  materialName: string;
  unit: string;
  warehouseName: string;
  sourceType: string;
  importQty: number;
  importUnitPrice: number;
  importAmount: number;
  exportQty: number;
  exportUnitPrice: number;
  exportAmount: number;
  supplierName?: string | null;
  invoiceNumber?: string | null;
  exportPurpose?: string | null;
  exportPurposeLabel?: string | null;
}

export interface WmsCompanyTotalRowDto {
  materialCode: string;
  materialName: string;
  unit: string;
  generalQty: number;
  generalValue: number;
  projectQty: number;
  projectValue: number;
  factoryQty: number;
  factoryValue: number;
  totalQty: number;
  totalValue: number;
}
