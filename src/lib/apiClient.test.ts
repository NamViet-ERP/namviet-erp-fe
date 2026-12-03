import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, ApiError, getApiErrorMeta, parseApiError, setAuthTokenProvider } from './apiClient';
import { isSessionExpired, resolveSessionExpired } from './sessionExpiry';

describe('parseApiError', () => {
  const fallback = 'Đã xảy ra lỗi hệ thống';

  it('should return fallback when data is null or undefined', () => {
    expect(parseApiError(null, fallback)).toBe(fallback);
    expect(parseApiError(undefined, fallback)).toBe(fallback);
  });

  describe('string handling', () => {
    it('should return translated message when data is a simple string', () => {
      expect(parseApiError('incorrect password', fallback)).toBe('Mật khẩu không đúng');
      expect(parseApiError('Some unmapped error', fallback)).toBe('Some unmapped error');
    });

    it('should recursively parse JSON strings', () => {
      const jsonStr = JSON.stringify({ detail: 'incorrect password' });
      expect(parseApiError(jsonStr, fallback)).toBe('Mật khẩu không đúng');
    });

    it('should fall back to translating the string if JSON parsing fails', () => {
      expect(parseApiError('{invalid json', fallback)).toBe('{invalid json');
    });
  });

  describe('object handling', () => {
    it('should prioritize obj.errors validation messages over other fields', () => {
      const payload = {
        title: 'Validation Failed',
        detail: 'One or more validation errors occurred.',
        message: 'Error message',
        errors: {
          Password: ['Passwords must have at least one uppercase', 'Passwords must be at least 8 characters'],
        },
      };

      const result = parseApiError(payload, fallback);
      // It should join and translate the errors:
      expect(result).toBe('Mật khẩu cần có ít nhất một chữ hoa. Mật khẩu tối thiểu 8 ký tự.');
    });

    it('should handle obj.errors when it is an array of strings', () => {
      const payload = {
        errors: ['incorrect password', 'invalid token'],
      };
      expect(parseApiError(payload, fallback)).toBe('Mật khẩu không đúng. Mã xác thực không hợp lệ.');
    });

    it('should truncate and summarize when obj.errors has more than 3 items to avoid overflowing toast', () => {
      const payload = {
        errors: [
          'Dòng 1: Lỗi một',
          'Dòng 2: Lỗi hai',
          'Dòng 3: Lỗi ba',
          'Dòng 4: Lỗi bốn',
          'Dòng 5: Lỗi năm',
        ],
      };
      expect(parseApiError(payload, fallback)).toBe(
        'Dòng 1: Lỗi một. Dòng 2: Lỗi hai. ... và 3 lỗi khác (vui lòng xem chi tiết trong bảng đối soát).'
      );
    });

    it('should fall back to detail if errors is missing or empty', () => {
      const payload = {
        detail: 'incorrect password',
        message: 'ignored message',
      };
      expect(parseApiError(payload, fallback)).toBe('Mật khẩu không đúng');
    });

    it('should fall back to message if errors and detail are missing', () => {
      const payload = {
        message: 'invalid token',
        title: 'ignored title',
      };
      expect(parseApiError(payload, fallback)).toBe('Mã xác thực không hợp lệ');
    });

    it('should fall back to title if errors, detail, and message are missing', () => {
      const payload = {
        title: 'incorrect password',
      };
      expect(parseApiError(payload, fallback)).toBe('Mật khẩu không đúng');
    });

    it('should return fallback if none of the expected fields are found', () => {
      const payload = { foo: 'bar' };
      expect(parseApiError(payload, fallback)).toBe(fallback);
    });

    it('maps infrastructure transient failures to a safe Vietnamese report code', () => {
      expect(parseApiError(
        { detail: 'An exception has been raised that is likely due to a transient failure.' },
        fallback,
      )).toBe('Hệ thống đang tạm gián đoạn. Thử lại sau 1-2 phút. Nếu vẫn lỗi, báo quản trị viên.');
      expect(parseApiError(
        { detail: 'Npgsql.NpgsqlException: Failed to connect to 127.0.0.1:5432' },
        fallback,
      )).toBe('Hệ thống đang tạm gián đoạn. Thử lại sau 1-2 phút. Nếu vẫn lỗi, báo quản trị viên.');
    });

    describe('weird error payloads (adversarial review)', () => {
      it('should handle empty errors list or object', () => {
        expect(parseApiError({ errors: [] }, fallback)).toBe(fallback);
        expect(parseApiError({ errors: {} }, fallback)).toBe(fallback);
      });

      it('should handle errors as list of objects (potential limitation: returns stringified objects)', () => {
        const payload = {
          errors: [{ message: 'First error' }, { msg: 'Second error' }]
        };
        // String(item) => "[object Object]"; formatUserMessages dedupes identical strings.
        expect(parseApiError(payload, fallback)).toBe('[object Object].');
      });

      it('should handle errors as list of objects nested inside field keys', () => {
        const payload = {
          errors: {
            Password: [{ message: 'Must be secure' }]
          }
        };
        expect(parseApiError(payload, fallback)).toBe('[object Object].');
      });

      it('should return the raw HTML string for HTML error responses', () => {
        const html = '<!DOCTYPE html><html><body>502 Bad Gateway</body></html>';
        expect(parseApiError(html, fallback)).toBe(html);
      });

      it('should fallback to default for nested object detail/message/title', () => {
        const payload = {
          detail: { error: 'Nested detail description' },
          message: { text: 'Nested message description' },
          title: { text: 'Nested title' }
        };
        expect(parseApiError(payload, fallback)).toBe(fallback);
      });

      it('should fallback to default when errors is a string (potential limitation: ignores it)', () => {
        const payload = {
          errors: 'Something went wrong directly in errors'
        };
        expect(parseApiError(payload, fallback)).toBe(fallback);
      });

      it('should fallback when errors is null', () => {
        const payload = {
          errors: null,
          detail: 'Actual error detail'
        };
        expect(parseApiError(payload, fallback)).toBe('Actual error detail');
      });
    });
  });

  describe('public API handling in requestForm and getBlob', () => {
    afterEach(() => {
      setAuthTokenProvider(() => null);
      resolveSessionExpired();
      vi.restoreAllMocks();
    });

    it('omits Authorization header and skips session expiry prompt for public postForm requests', async () => {
      setAuthTokenProvider(() => 'secret-jwt');
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify({ detail: 'Unauthorized public' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      const formData = new FormData();
      formData.append('name', 'Candidate');

      await expect(apiClient.postForm('/api/public/recruitment/apply', formData)).rejects.toBeInstanceOf(ApiError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const init = fetchMock.mock.calls[0]?.[1];
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      expect(isSessionExpired()).toBe(false);
    });

    it('omits Authorization header and skips session expiry prompt for public getBlob requests', async () => {
      setAuthTokenProvider(() => 'secret-jwt');
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('Forbidden', { status: 401 }),
      );

      await expect(apiClient.getBlob('/api/public/files/sample')).rejects.toBeInstanceOf(ApiError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const init = fetchMock.mock.calls[0]?.[1];
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      expect(isSessionExpired()).toBe(false);
    });
  });
});

describe('AbortSignal composition in apiClient.get and apiClient.getBlob', () => {
  afterEach(() => {
    setAuthTokenProvider(() => null);
    resolveSessionExpired();
    vi.restoreAllMocks();
  });

  it('passes an aborted signal and aborts apiClient.get when caller AbortController aborts', async () => {
    const controller = new AbortController();
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        if (capturedSignal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        capturedSignal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const pending = apiClient.get('/api/materials', undefined, { signal: controller.signal });
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    controller.abort();

    expect(capturedSignal?.aborted).toBe(true);
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('passes an aborted signal and aborts apiClient.getBlob when caller AbortController aborts', async () => {
    const controller = new AbortController();
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        if (capturedSignal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        capturedSignal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const pending = apiClient.getBlob('/api/files/private', undefined, { signal: controller.signal });
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    controller.abort();

    expect(capturedSignal?.aborted).toBe(true);
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('ApiError diagnostic metadata & getApiErrorMeta', () => {
  afterEach(() => {
    setAuthTokenProvider(() => null);
    resolveSessionExpired();
    vi.restoreAllMocks();
  });

  it('extracts errorCode, traceId, hint, and instance path from ProblemDetails payload', () => {
    const err = new ApiError('Không đủ tồn kho', 409, {
      detail: 'Không đủ tồn kho',
      errorCode: 'WMS_INSUFFICIENT_STOCK',
      traceId: 'ERR-2026-0042',
      hint: 'Kiểm tra lại số lượng khả dụng của dự án.',
      instance: '/api/exports/15/approve',
    });

    expect(getApiErrorMeta(err)).toEqual({
      message: 'Không đủ tồn kho',
      errorCode: 'WMS_INSUFFICIENT_STOCK',
      traceId: 'ERR-2026-0042',
      hint: 'Kiểm tra lại số lượng khả dụng của dự án.',
      path: '/api/exports/15/approve',
    });
  });

  it('falls back to requestPath when ProblemDetails omits instance and omits empty fields for plain Error', () => {
    const apiErr = new ApiError('Lỗi máy chủ', 500, { traceId: 'ERR-2026-0099' }, '/api/imports');
    expect(getApiErrorMeta(apiErr)).toEqual({
      message: 'Lỗi máy chủ',
      traceId: 'ERR-2026-0099',
      path: '/api/imports',
    });

    expect(getApiErrorMeta(new Error('Something exploded'), 'Fallback lỗi')).toEqual({
      message: 'Something exploded',
    });
  });

  it('attaches ProblemDetails metadata to ApiError thrown by apiClient', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          title: 'Conflict',
          detail: 'Phiếu đã được duyệt trước đó.',
          errorCode: 'WMS_ALREADY_APPROVED',
          traceId: 'ERR-2026-0108',
          hint: 'Tải lại trang để xem trạng thái mới nhất.',
          instance: '/api/transfers/7/approve',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    let caught: unknown;
    try {
      await apiClient.post('/api/transfers/7/approve');
    } catch (e) {
      caught = e;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(getApiErrorMeta(caught)).toEqual({
      message: 'Phiếu đã được duyệt trước đó.',
      errorCode: 'WMS_ALREADY_APPROVED',
      traceId: 'ERR-2026-0108',
      hint: 'Tải lại trang để xem trạng thái mới nhất.',
      path: '/api/transfers/7/approve',
    });
  });
});
