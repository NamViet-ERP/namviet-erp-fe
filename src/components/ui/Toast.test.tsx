import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/apiClient';
import { showApiErrorToast } from '../../lib/apiErrorToast';
import ToastContainer, { clearToasts, showToast } from './Toast';

describe('Toast diagnostic footer & Copy gửi Admin', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders Mã tra cứu, hint, and copies structured diagnostic text on "Copy gửi Admin" click', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await act(async () => {
      root.render(createElement(ToastContainer));
    });

    const err = new ApiError('Không thể duyệt phiếu xuất.', 409, {
      detail: 'Không thể duyệt phiếu xuất.',
      traceId: 'ERR-2026-0777',
      errorCode: 'WMS_EXPORT_LOCKED',
      hint: 'Dự án đang kiểm kê đóng băng.',
      instance: '/api/exports/99/approve',
    });

    await act(async () => {
      showApiErrorToast(err);
    });

    const snackbar = document.body.querySelector('.nv-snackbar') as HTMLElement;
    expect(snackbar).not.toBeNull();
    expect(snackbar.textContent).toContain('Không thể duyệt phiếu xuất.');
    expect(snackbar.textContent).toContain('Mã tra cứu:');
    expect(snackbar.textContent).toContain('ERR-2026-0777');
    expect(snackbar.textContent).toContain('WMS_EXPORT_LOCKED');
    expect(snackbar.textContent).toContain('Dự án đang kiểm kê đóng băng.');

    const copyBtn = snackbar.querySelector('.nv-snackbar__copy') as HTMLButtonElement;
    expect(copyBtn).not.toBeNull();
    expect(copyBtn.textContent).toContain('Copy gửi Admin');

    await act(async () => {
      copyBtn.click();
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0]?.[0] as string;
    expect(copiedText).toContain('Mã tra cứu: ERR-2026-0777');
    expect(copiedText).toContain('Mã lỗi: WMS_EXPORT_LOCKED');
    expect(copiedText).toContain('Đường dẫn: /api/exports/99/approve');
    expect(copiedText).toContain('Thời gian:');
    expect(copiedText).toContain('Nội dung: Không thể duyệt phiếu xuất.');
    expect(copyBtn.textContent).toContain('Đã copy');

    // After 2 seconds, button label reverts to "Copy gửi Admin"
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(copyBtn.textContent).toContain('Copy gửi Admin');

    // Dismiss the toast so activeToasts stays clean for subsequent tests
    const closeBtn = snackbar.querySelector('.nv-snackbar__close') as HTMLButtonElement;
    await act(async () => {
      closeBtn.click();
      vi.advanceTimersByTime(300);
    });
  });

  it('pauses auto-dismiss timer while hovering diagnostic error toast', async () => {
    await act(async () => {
      root.render(createElement(ToastContainer));
    });

    await act(async () => {
      showToast('error', 'Lỗi kết nối cơ sở dữ liệu.', '', undefined, {
        traceId: 'ERR-2026-0888',
        errorCode: 'DB_TIMEOUT',
      });
    });

    const snackbar = document.body.querySelector('.nv-snackbar') as HTMLElement;
    expect(snackbar).not.toBeNull();

    // Hover over toast -> pauses timer (React maps onMouseEnter/Leave to mouseover/mouseout)
    await act(async () => {
      snackbar.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(snackbar.className).toContain('nv-snackbar--paused');

    // Advance 12s while hovered -> still visible
    await act(async () => {
      vi.advanceTimersByTime(12_000);
    });
    expect(document.body.querySelector('.nv-snackbar')).not.toBeNull();

    // Mouse leave -> resumes remaining 10s
    await act(async () => {
      snackbar.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    });
    expect(snackbar.className).not.toContain('nv-snackbar--paused');

    await act(async () => {
      vi.advanceTimersByTime(10_500);
    });
    expect(document.body.querySelector('.nv-snackbar')).toBeNull();
  });
});

describe('Toast lifecycle & activeToasts cleanup', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    clearToasts();
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('auto-dismisses after duration + 180ms and removes toast from activeToasts across unmount/remount', async () => {
    await act(async () => {
      root.render(createElement(ToastContainer));
    });

    await act(async () => {
      showToast('success', 'Lưu phiếu nhập kho thành công.', '', 2500);
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(1);

    // Advance to trigger dismiss() -> setExiting(true) and flush React effects
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });

    // Advance past 180ms exit animation so onDismiss(id) removes it from activeToasts
    await act(async () => {
      vi.advanceTimersByTime(180);
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(0);

    // Unmount and remount ToastContainer (simulating Logout -> Login -> AppLayout)
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(createElement(ToastContainer));
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(0);
  });

  it('removes toast from activeToasts 180ms after clicking close button', async () => {
    await act(async () => {
      root.render(createElement(ToastContainer));
    });

    await act(async () => {
      showToast('info', 'Đang đồng bộ dữ liệu kho.');
    });

    const closeBtn = document.body.querySelector('.nv-snackbar__close') as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();
    expect(closeBtn.getAttribute('aria-label')).toBe('Đóng thông báo');

    await act(async () => {
      closeBtn.click();
    });

    // Still exiting before 180ms
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(1);

    await act(async () => {
      vi.advanceTimersByTime(180);
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(0);

    // Remounting renders 0 toasts
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(createElement(ToastContainer));
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(0);
  });

  it('clearToasts() clears all active toasts immediately', async () => {
    await act(async () => {
      root.render(createElement(ToastContainer));
    });

    await act(async () => {
      showToast('success', 'Thông báo 1');
      showToast('warning', 'Thông báo 2');
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(2);

    await act(async () => {
      clearToasts();
    });
    expect(document.body.querySelectorAll('.nv-snackbar')).toHaveLength(0);
  });

  it('updates existing toast instead of duplicating when showToast is called with identical type, message, and title', async () => {
    await act(async () => {
      root.render(createElement(ToastContainer));
    });

    await act(async () => {
      showToast('warning', 'Vật tư sắp hết tồn kho.', 'Cảnh báo', 2500);
      showToast('info', 'Thông báo khác.', 'Thông tin', 2500);
      showToast('warning', 'Vật tư sắp hết tồn kho.', 'Cảnh báo', 4000);
    });

    const snackbars = Array.from(document.body.querySelectorAll('.nv-snackbar'));
    expect(snackbars).toHaveLength(2);
    // Moved to the end
    expect(snackbars[0]?.textContent).toContain('Thông báo khác.');
    expect(snackbars[1]?.textContent).toContain('Vật tư sắp hết tồn kho.');
  });
});
