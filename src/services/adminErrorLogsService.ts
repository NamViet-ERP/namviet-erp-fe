import { apiClient } from '../lib/apiClient';

const ERROR_LOGS_ENDPOINT = '/api/admin/error-logs';

export interface AdminErrorLogItem {
  id: number | string;
  traceId: string;
  errorCode?: string | null;
  httpStatus?: number | null;
  httpMethod?: string | null;
  path?: string | null;
  queryString?: string | null;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  userMessage: string;
  technicalDetail?: string | null;
  exceptionType?: string | null;
  constraintName?: string | null;
  stackTrace?: string | null;
  isResolved: boolean;
  resolvedAt?: string | null;
  resolvedByName?: string | null;
  resolutionNote?: string | null;
  createdAt: string;
}

export interface AdminErrorLogListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  isResolved?: boolean;
}

export interface AdminErrorLogListSummary {
  total: number;
  unresolved: number;
  resolved: number;
}

export interface AdminErrorLogPagedResult {
  items: AdminErrorLogItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary?: AdminErrorLogListSummary;
}

export interface ResolveAdminErrorLogDto {
  resolutionNote?: string;
}

export const adminErrorLogsService = {
  async list(params: AdminErrorLogListParams = {}): Promise<AdminErrorLogPagedResult> {
    return apiClient.get<AdminErrorLogPagedResult>(ERROR_LOGS_ENDPOINT, {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 15,
      search: params.search?.trim() || undefined,
      isResolved: params.isResolved,
    });
  },

  async getById(id: number | string): Promise<AdminErrorLogItem> {
    return apiClient.get<AdminErrorLogItem>(`${ERROR_LOGS_ENDPOINT}/${encodeURIComponent(String(id))}`);
  },

  async resolve(id: number | string, dto: ResolveAdminErrorLogDto = {}): Promise<AdminErrorLogItem> {
    return apiClient.patch<AdminErrorLogItem>(
      `${ERROR_LOGS_ENDPOINT}/${encodeURIComponent(String(id))}/resolve`,
      { resolutionNote: dto.resolutionNote?.trim() || undefined },
    );
  },
};
