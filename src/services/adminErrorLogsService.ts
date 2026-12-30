import { apiClient } from '../lib/apiClient';

const ERROR_LOGS_ENDPOINT = '/api/admin/error-logs';

export interface AdminErrorLogItem {
  id: number | string;
  traceId: string;
  errorCode?: string | null;
  statusCode?: number | null;
  httpStatus?: number | null;
  httpMethod?: string | null;
  requestPath?: string | null;
  path?: string | null;
  queryString?: string | null;
  title?: string | null;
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

function normalizeErrorLogItem(item: AdminErrorLogItem): AdminErrorLogItem {
  return {
    ...item,
    httpStatus: item.httpStatus ?? item.statusCode ?? null,
    path: item.path ?? item.requestPath ?? null,
  };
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
    const res = await apiClient.get<AdminErrorLogPagedResult>(ERROR_LOGS_ENDPOINT, {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 15,
      search: params.search?.trim() || undefined,
      isResolved: params.isResolved,
    });
    return {
      ...res,
      items: (res.items ?? []).map(normalizeErrorLogItem),
    };
  },

  async getById(id: number | string): Promise<AdminErrorLogItem> {
    const raw = await apiClient.get<AdminErrorLogItem>(
      `${ERROR_LOGS_ENDPOINT}/${encodeURIComponent(String(id))}`,
    );
    return normalizeErrorLogItem(raw);
  },

  async resolve(id: number | string, dto: ResolveAdminErrorLogDto = {}): Promise<AdminErrorLogItem> {
    const raw = await apiClient.post<AdminErrorLogItem>(
      `${ERROR_LOGS_ENDPOINT}/${encodeURIComponent(String(id))}/resolve`,
      { resolutionNote: dto.resolutionNote?.trim() || undefined },
    );
    return normalizeErrorLogItem(raw);
  },
};
