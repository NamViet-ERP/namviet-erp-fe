import { apiClient } from '../lib/apiClient';
import { downloadReportExport } from '../lib/wms/reportExportDownload';
import type {
  WmsAccountingSummaryReportDto,
  WmsCompanyTotalRowDto,
  WmsMovementSummaryApiDto,
  WmsPendingReportApiDto,
  WmsProjectXntDetailRowDto,
  WmsProjectXntSummaryRowDto,
  WmsStockReportRowApiDto,
} from '../types/api/wms/opsApi';

export type {
  WmsMovementSummaryApiDto,
  WmsStockReportRowApiDto,
  WmsPendingVoucherRowApiDto,
  WmsPendingReportApiDto,
  WmsAccountingStockRowDto,
  WmsAccountingSummaryReportDto,
  WmsCompanyTotalRowDto,
  WmsProjectXntSummaryRowDto,
  WmsProjectXntDetailRowDto,
  WmsProjectXntDetailRowApiDto,
} from '../types/api/wms/opsApi';

const ENDPOINT = '/api/warehouse/reports';

export interface AccountingProjectReportParams {
  dateFrom?: string;
  dateTo?: string;
  projectCode?: string;
  sourceType?: string;
}

export const reportsService = {
  movementSummary(params: { dateFrom?: string; dateTo?: string } = {}) {
    return apiClient.get<WmsMovementSummaryApiDto>(`${ENDPOINT}/movement-summary`, {
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
    });
  },

  stock(projectCode?: string) {
    return apiClient.get<WmsStockReportRowApiDto[]>(`${ENDPOINT}/stock`, {
      projectCode: projectCode || undefined,
    });
  },

  pending() {
    return apiClient.get<WmsPendingReportApiDto>(`${ENDPOINT}/pending`);
  },

  accountingSummary(params: { dateFrom?: string; dateTo?: string } = {}) {
    return apiClient.get<WmsAccountingSummaryReportDto>(`${ENDPOINT}/accounting-summary`, {
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
    });
  },

  companyTotal(params: { dateFrom?: string; dateTo?: string } = {}) {
    return apiClient.get<WmsCompanyTotalRowDto[]>(`${ENDPOINT}/company-total`, {
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
    });
  },

  projectXntSummary(params: AccountingProjectReportParams = {}) {
    return apiClient.get<WmsProjectXntSummaryRowDto[]>(`${ENDPOINT}/project-summary`, {
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
      projectCode: params.projectCode || undefined,
      sourceType: params.sourceType || undefined,
    });
  },

  projectXntDetail(params: AccountingProjectReportParams = {}) {
    return apiClient.get<WmsProjectXntDetailRowDto[]>(`${ENDPOINT}/project-detail`, {
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
      projectCode: params.projectCode || undefined,
      sourceType: params.sourceType || undefined,
    });
  },

  downloadMovementSummary(params: { dateFrom?: string; dateTo?: string } = {}) {
    return downloadReportExport(`${ENDPOINT}/export/movement-summary`, 'bao-cao-nhap-xuat.xlsx', {
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    });
  },

  downloadStock(projectCode?: string) {
    return downloadReportExport(`${ENDPOINT}/export/stock`, 'bao-cao-ton-kho.xlsx', {
      projectCode,
    });
  },

  downloadPending() {
    return downloadReportExport(`${ENDPOINT}/export/pending`, 'bao-cao-cho-duyet.xlsx');
  },

  downloadAccountingWorkbook(params: AccountingProjectReportParams = {}) {
    return downloadReportExport(
      `${ENDPOINT}/export/accounting-workbook`,
      'bao-cao-xnt-ke-toan.xlsx',
      {
        dateFrom: params.dateFrom || undefined,
        dateTo: params.dateTo || undefined,
        projectCode: params.projectCode || undefined,
        sourceType: params.sourceType || undefined,
      },
    );
  },
};
