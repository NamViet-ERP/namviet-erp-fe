import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSessionUser } from '../../constants/systemUsers';
import { useEmployee } from '../../hooks/useEmployees';
import { authService } from '../../services/authService';
import type { SystemUser } from '../../types/systemUser';
import UserProfilePage from './UserProfilePage';

vi.mock('../../constants/systemUsers', () => ({
  getSessionUser: vi.fn(),
}));

vi.mock('../../hooks/useEmployees', () => ({
  useEmployee: vi.fn(),
}));

vi.mock('../../services/authService', () => ({
  authService: {
    changePassword: vi.fn(),
  },
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

let container: HTMLDivElement | null = null;
let root: Root | null = null;

async function renderProfilePage() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root!.render(
      createElement(
        MemoryRouter,
        { initialEntries: ['/profile'] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/profile',
            element: createElement(UserProfilePage),
          }),
        ),
      ),
    );
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useEmployee).mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useEmployee>);
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root!.unmount();
    });
    root = null;
  }
  container?.remove();
  container = null;
});

describe('UserProfilePage', () => {
  it('shows unauthenticated message when sessionUser is missing', async () => {
    vi.mocked(getSessionUser).mockReturnValue(undefined);

    await renderProfilePage();

    expect(container?.textContent).toContain('Không có phiên đăng nhập.');
  });

  it('renders full account info without employeeId and never shows unlinked-HRM error', async () => {
    const supplyUser: SystemUser = {
      id: 'usr-supply-1',
      username: 'cungung01',
      role: 'supply',
      name: 'Nguyễn Minh Tuấn',
      initials: 'NT',
      roleLabel: 'Cung ứng',
      email: 'tuan.nm@namviet.vn',
      phone: '0909123456',
      employeeCode: 'NV-CU-01',
      department: 'Phòng Cung ứng',
      position: 'Chuyên viên Cung ứng',
      createdAt: '2026-01-10',
    };
    vi.mocked(getSessionUser).mockReturnValue(supplyUser);

    await renderProfilePage();

    const text = container?.textContent ?? '';
    expect(text).toContain('Nguyễn Minh Tuấn');
    expect(text).toContain('cungung01');
    expect(text).toContain('tuan.nm@namviet.vn');
    expect(text).toContain('Cung ứng');
    expect(text).toContain('NV-CU-01');
    expect(text).toContain('Phòng Cung ứng');
    expect(text).toContain('Chuyên viên Cung ứng');
    expect(text).toContain('Đang hoạt động');
    expect(text).toContain('Thông tin tài khoản');
    expect(text).toContain('Bảo mật tài khoản');
    expect(text).not.toContain('Tài khoản chưa liên kết hồ sơ nhân viên');
    expect(useEmployee).toHaveBeenCalledWith(undefined);
  });

  it('still renders account info cleanly if employeeId is set but HR record fails to load', async () => {
    const bodUser: SystemUser = {
      id: 'usr-bod-1',
      username: 'giamdoc',
      role: 'bod',
      name: 'Trần Quốc Bảo',
      initials: 'TB',
      roleLabel: 'Ban Giám Đốc',
      email: 'bao.tq@namviet.vn',
      employeeId: 'emp-missing-99',
      createdAt: '2026-01-01',
    };
    vi.mocked(getSessionUser).mockReturnValue(bodUser);
    vi.mocked(useEmployee).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof useEmployee>);

    await renderProfilePage();

    const text = container?.textContent ?? '';
    expect(text).toContain('Trần Quốc Bảo');
    expect(text).toContain('giamdoc');
    expect(text).toContain('bao.tq@namviet.vn');
    expect(text).toContain('Ban Giám Đốc');
    expect(text).not.toContain('Không tải được hồ sơ nhân viên.');
  });

  it('renders linked EmployeeRecordView below account info when employeeId resolves', async () => {
    const adminUser: SystemUser = {
      id: 'usr-admin-1',
      username: 'admin',
      role: 'admin',
      name: 'Lê Hoàng Nam',
      initials: 'LN',
      roleLabel: 'Quản trị viên',
      email: 'admin@namviet.vn',
      employeeId: 'emp-001',
      createdAt: '2026-01-01',
    };
    vi.mocked(getSessionUser).mockReturnValue(adminUser);
    vi.mocked(useEmployee).mockReturnValue({
      data: {
        id: 'emp-001',
        code: 'NV-0001',
        fullName: 'Lê Hoàng Nam',
        segment: 'Văn phòng',
        branch: 'Trụ sở chính',
        department: 'Ban CNTT',
        position: 'Quản trị hệ thống',
        status: 'Đang làm việc',
        joinDate: '2024-01-15',
        gender: 'Nam',
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useEmployee>);

    await renderProfilePage();

    const text = container?.textContent ?? '';
    expect(text).toContain('Thông tin tài khoản');
    expect(text).toContain('Thông tin HR (Mã NV, Tổ chức)');
    expect(text).toContain('NV-0001');
    expect(text).toContain('Ban CNTT');
  });

  it('opens change password modal, validates, and calls authService.changePassword', async () => {
    const supplyUser: SystemUser = {
      id: 'usr-supply-1',
      username: 'cungung01',
      role: 'supply',
      name: 'Nguyễn Minh Tuấn',
      initials: 'NT',
      roleLabel: 'Cung ứng',
      email: 'tuan.nm@namviet.vn',
      createdAt: '2026-01-10',
    };
    vi.mocked(getSessionUser).mockReturnValue(supplyUser);
    vi.mocked(authService.changePassword).mockResolvedValue(undefined);

    await renderProfilePage();

    const openBtn = Array.from(container!.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Đổi mật khẩu'),
    );
    expect(openBtn).toBeDefined();

    await act(async () => {
      openBtn!.click();
    });

    const inputs = Array.from(document.body.querySelectorAll('input[type="password"]')) as HTMLInputElement[];
    expect(inputs.length).toBe(3);

    const setVal = (input: HTMLInputElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setVal(inputs[0], 'OldPass123');
      setVal(inputs[1], 'NewPass456');
      setVal(inputs[2], 'NewPass456');
    });

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Xác nhận đổi mật khẩu'),
    );
    expect(confirmBtn).toBeDefined();

    await act(async () => {
      confirmBtn!.click();
    });

    expect(authService.changePassword).toHaveBeenCalledWith('OldPass123', 'NewPass456');
  });
});
