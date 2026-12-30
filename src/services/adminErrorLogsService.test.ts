import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/apiClient';
import { adminErrorLogsService, type AdminErrorLogItem } from './adminErrorLogsService';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('adminErrorLogsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes BE statusCode and requestPath fields across list, getById, and POST resolve', async () => {
    const rawBeRow = {
      id: 'err-uuid-1',
      traceId: 'ERR-2026-0999',
      errorCode: 'INTERNAL_SERVER_ERROR',
      statusCode: 500,
      httpMethod: 'POST',
      requestPath: '/api/purchasing/orders/PO-1/approve-l2',
      userName: 'Nguyễn Văn An',
      userEmail: 'an@mayzer.vn',
      userMessage: 'Lỗi máy chủ khi duyệt đơn hàng.',
      technicalDetail: 'NullReferenceException in ApproveL2',
      isResolved: false,
      createdAt: '2026-12-30T09:00:00Z',
    } as unknown as AdminErrorLogItem;

    vi.mocked(apiClient.get).mockResolvedValueOnce({
      items: [rawBeRow],
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
      summary: { total: 5, unresolved: 2, resolved: 3 },
    });

    const listed = await adminErrorLogsService.list({ page: 1, pageSize: 15 });
    expect(listed.summary).toEqual({ total: 5, unresolved: 2, resolved: 3 });
    expect(listed.items[0]?.httpStatus).toBe(500);
    expect(listed.items[0]?.path).toBe('/api/purchasing/orders/PO-1/approve-l2');

    vi.mocked(apiClient.get).mockResolvedValueOnce(rawBeRow);
    const detail = await adminErrorLogsService.getById('err-uuid-1');
    expect(detail.httpStatus).toBe(500);
    expect(detail.path).toBe('/api/purchasing/orders/PO-1/approve-l2');

    vi.mocked(apiClient.post).mockResolvedValueOnce({
      ...rawBeRow,
      isResolved: true,
      resolutionNote: 'Đã fix null reference',
    });
    const resolved = await adminErrorLogsService.resolve('err-uuid-1', {
      resolutionNote: '  Đã fix null reference  ',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/admin/error-logs/err-uuid-1/resolve',
      { resolutionNote: 'Đã fix null reference' },
    );
    expect(resolved.httpStatus).toBe(500);
    expect(resolved.path).toBe('/api/purchasing/orders/PO-1/approve-l2');
    expect(resolved.isResolved).toBe(true);
  });
});
