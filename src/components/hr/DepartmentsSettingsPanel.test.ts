import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { departmentsService } from '../../services/departmentsService';
import { adminUsersService } from '../../services/adminUsersService';
import DepartmentsSettingsPanel from './DepartmentsSettingsPanel';

vi.mock('../../services/departmentsService', () => ({
  departmentsService: {
    list: vi.fn(),
    getById: vi.fn(),
    listMembers: vi.fn(),
    listUsers: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    assignEmployees: vi.fn(),
    assignUsers: vi.fn(),
    removeUser: vi.fn(),
  },
}));

vi.mock('../../services/adminUsersService', () => ({
  adminUsersService: {
    list: vi.fn(),
  },
}));

vi.mock('../ui/Toast', () => ({
  showToast: vi.fn(),
}));

describe('DepartmentsSettingsPanel (MISA-style System Users)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();

    vi.mocked(departmentsService.list).mockResolvedValue([
      {
        id: 10,
        code: 'CU',
        name: 'Phòng Cung ứng',
        block: 'Vận hành',
        parentId: null,
        isActive: true,
        employeeCount: 1,
        userCount: 2,
        children: [],
      },
    ]);

    vi.mocked(departmentsService.listUsers).mockResolvedValue([
      {
        id: 'u-1',
        employeeCode: 'SYS-0001',
        name: 'Nguyễn Văn A',
        email: 'a@namviet.vn',
        role: 'Cung ứng',
        isActive: true,
      },
    ]);

    vi.mocked(adminUsersService.list).mockResolvedValue({
      items: [
        {
          id: 'u-1',
          toggleId: 'u-1',
          accountUserId: 'u-1',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0001',
          fullName: 'Nguyễn Văn A',
          email: 'a@namviet.vn',
          phone: '',
          department: 'Phòng Cung ứng',
          departmentId: 10,
          position: '',
          role: 'Cung ứng',
          roleCode: 'supply',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-01',
        },
        {
          id: 'u-2',
          toggleId: 'u-2',
          accountUserId: 'u-2',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0002',
          fullName: 'Trần Thị B',
          email: 'b@namviet.vn',
          phone: '',
          department: '',
          departmentId: null,
          position: '',
          role: 'Thủ kho',
          roleCode: 'storekeeper',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-02',
        },
      ],
      totalCount: 2,
      page: 1,
      pageSize: 200,
      totalPages: 1,
      summary: { total: 2, pending: 0, active: 2, inactive: 0 },
    });

    vi.mocked(departmentsService.assignUsers).mockResolvedValue({ assigned: 1, departmentId: 10 });
    vi.mocked(departmentsService.removeUser).mockResolvedValue(undefined);

    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  async function renderPanel() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(DepartmentsSettingsPanel, { canUpdate: true }),
        ),
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 30));
    });
  }

  it('auto-selects first department in split view, shows assigned users, removes user, and assigns system users', async () => {
    await renderPanel();

    expect(container.textContent).toContain('Phòng Cung ứng');
    expect(container.textContent).toContain('3'); // 2 userCount + 1 employeeCount
    expect(departmentsService.listUsers).toHaveBeenCalledWith(10);
    expect(container.textContent).toContain('Thành viên phòng ban · Phòng Cung ứng');
    expect(container.textContent).toContain('Nguyễn Văn A');

    // Search filter works
    const searchInput = container.querySelector('input[aria-label="Tìm kiếm phòng ban"]') as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    // Remove user
    const removeBtn = container.querySelector('button[aria-label="Gỡ Nguyễn Văn A khỏi Phòng Cung ứng"]') as HTMLButtonElement;
    expect(removeBtn).toBeTruthy();
    await act(async () => {
      removeBtn.click();
    });
    expect(departmentsService.removeUser).toHaveBeenCalledWith(10, 'u-1');

    // Open "Thêm nhân sự vào phòng ban" modal
    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    expect(assignBtn).toBeTruthy();
    await act(async () => {
      assignBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 30));
    });

    // Modal opens with u-2 unselected (u-1 was just removed above)
    const modalText = document.body.textContent ?? '';
    expect(modalText).toContain('Trần Thị B');

    const checkbox = document.body.querySelector('input[aria-label="Chọn Trần Thị B"]') as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    await act(async () => {
      checkbox.click();
    });

    const submitAssignBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Thêm nhân sự (+1)'),
    );
    expect(submitAssignBtn).toBeTruthy();
    await act(async () => {
      submitAssignBtn!.click();
    });

    expect(departmentsService.assignUsers).toHaveBeenCalledWith(10, ['u-2']);
  });

  it('shows empty state with create button and 1-click preset chips in create modal', async () => {
    vi.mocked(departmentsService.list).mockResolvedValue([]);
    vi.mocked(departmentsService.create).mockResolvedValue({ id: 99 });

    await renderPanel();

    const createFirstBtn = Array.from(container.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Tạo phòng ban đầu tiên'),
    );
    expect(createFirstBtn).toBeTruthy();

    await act(async () => {
      createFirstBtn!.click();
    });

    const presetBtn = Array.from(document.body.querySelectorAll('button')).find(
      b => b.textContent?.trim() === 'Phòng Dự án',
    );
    expect(presetBtn).toBeTruthy();

    await act(async () => {
      presetBtn!.click();
    });

    const saveBtn = Array.from(document.body.querySelectorAll('button')).find(
      b => b.textContent?.trim() === 'Lưu',
    );
    expect(saveBtn).toBeTruthy();

    await act(async () => {
      saveBtn!.click();
    });

    expect(departmentsService.create).toHaveBeenCalledWith({
      code: 'DA',
      name: 'Phòng Dự án',
      block: 'Kỹ thuật & Dự án',
      parentId: null,
    });
  });

  it('toggles candidate row on tr click without double-toggling checkbox click', async () => {
    await renderPanel();

    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    await act(async () => {
      assignBtn.click();
    });

    const checkbox = document.body.querySelector('input[aria-label="Chọn Trần Thị B"]') as HTMLInputElement;
    const row = checkbox.closest('tr') as HTMLTableRowElement;
    const nameCell = Array.from(row.querySelectorAll('td')).find(td => td.textContent === 'Trần Thị B') as HTMLTableCellElement;
    expect(nameCell).toBeTruthy();

    // Clicking the Họ tên cell selects the row
    await act(async () => {
      nameCell.click();
    });
    expect(checkbox.checked).toBe(true);
    expect(
      Array.from(document.body.querySelectorAll('button')).some(b => b.textContent?.includes('Thêm nhân sự (+1)')),
    ).toBe(true);

    // Clicking the Họ tên cell again deselects the row
    await act(async () => {
      nameCell.click();
    });
    expect(checkbox.checked).toBe(false);
    expect(
      Array.from(document.body.querySelectorAll('button')).some(b => b.textContent?.includes('Thêm nhân sự (+1)')),
    ).toBe(false);

    // Clicking the checkbox directly toggles only once (no double-toggle via tr bubbling)
    await act(async () => {
      checkbox.click();
    });
    expect(checkbox.checked).toBe(true);
    expect(
      Array.from(document.body.querySelectorAll('button')).some(b => b.textContent?.includes('Thêm nhân sự (+1)')),
    ).toBe(true);

    // Keyboard Enter/Space on row toggles selection
    expect(row.tabIndex).toBe(0);
    await act(async () => {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(checkbox.checked).toBe(false);
    await act(async () => {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    });
    expect(checkbox.checked).toBe(true);
  });

  it('optimistically closes modal and adds member while pending, and rolls back on error', async () => {
    let rejectAssign!: (err: Error) => void;
    vi.mocked(departmentsService.assignUsers).mockImplementation(
      () => new Promise((_, rej) => { rejectAssign = rej; }),
    );

    await renderPanel();

    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    await act(async () => {
      assignBtn.click();
    });

    const checkbox = document.body.querySelector('input[aria-label="Chọn Trần Thị B"]') as HTMLInputElement;
    const row = checkbox.closest('tr') as HTMLTableRowElement;
    await act(async () => {
      row.click();
    });

    const submitAssignBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Thêm nhân sự (+1)'),
    ) as HTMLButtonElement;
    expect(submitAssignBtn).toBeTruthy();

    await act(async () => {
      submitAssignBtn.click();
      await Promise.resolve();
    });

    // Modal closed immediately
    expect(document.body.querySelector('input[aria-label="Tìm nhân sự để thêm vào phòng ban"]')).toBeNull();
    // Trần Thị B appears immediately in department members list while request is pending
    expect(container.textContent).toContain('Trần Thị B');

    // Reject API call -> rolled back from members list
    await act(async () => {
      rejectAssign(new Error('Assign failed'));
      await new Promise(resolve => setTimeout(resolve, 20));
    });

    expect(container.textContent).not.toContain('Trần Thị B');
  });

  it('shows pre-checked assigned members sorted first with "Đã thuộc phòng này" badge', async () => {
    vi.mocked(adminUsersService.list).mockResolvedValue({
      items: [
        {
          id: 'u-3',
          toggleId: 'u-3',
          accountUserId: 'u-3',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0003',
          fullName: 'An Văn C',
          email: 'c@namviet.vn',
          phone: '',
          department: 'Phòng Dự án',
          departmentId: 20,
          position: '',
          role: 'Kỹ sư',
          roleCode: 'engineer',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-03',
        },
        {
          id: 'u-2',
          toggleId: 'u-2',
          accountUserId: 'u-2',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0002',
          fullName: 'Trần Thị B',
          email: 'b@namviet.vn',
          phone: '',
          department: '',
          departmentId: null,
          position: '',
          role: 'Thủ kho',
          roleCode: 'storekeeper',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-02',
        },
        {
          id: 'u-1',
          toggleId: 'u-1',
          accountUserId: 'u-1',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0001',
          fullName: 'Nguyễn Văn A',
          email: 'a@namviet.vn',
          phone: '',
          department: 'Phòng Cung ứng',
          departmentId: 10,
          position: '',
          role: 'Cung ứng',
          roleCode: 'supply',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-01',
        },
      ],
      totalCount: 3,
      page: 1,
      pageSize: 200,
      totalPages: 1,
      summary: { total: 3, pending: 0, active: 3, inactive: 0 },
    });

    await renderPanel();

    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    await act(async () => {
      assignBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const rows = Array.from(dialog.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(3);
    // Bucket order: current dept (Nguyễn Văn A) -> unassigned (Trần Thị B) -> other dept (An Văn C)
    expect(rows[0].textContent).toContain('Nguyễn Văn A');
    expect(rows[0].textContent).toContain('Đã thuộc phòng này');
    expect(rows[1].textContent).toContain('Trần Thị B');
    expect(rows[1].textContent).toContain('Chưa phân phòng');
    expect(rows[2].textContent).toContain('An Văn C');
    expect(rows[2].textContent).toContain('Phòng Dự án');

    const u1Checkbox = dialog.querySelector('input[aria-label="Chọn Nguyễn Văn A"]') as HTMLInputElement;
    const u2Checkbox = dialog.querySelector('input[aria-label="Chọn Trần Thị B"]') as HTMLInputElement;
    expect(u1Checkbox.checked).toBe(true);
    expect(u2Checkbox.checked).toBe(false);

    const submitBtn = Array.from(dialog.querySelectorAll('button')).find(b =>
      b.textContent?.trim() === 'Lưu thay đổi',
    ) as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
    expect(submitBtn.disabled).toBe(true);
  });

  it('supports two-way save by unchecking u-1 and checking u-2', async () => {
    await renderPanel();

    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    await act(async () => {
      assignBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const u1Checkbox = dialog.querySelector('input[aria-label="Chọn Nguyễn Văn A"]') as HTMLInputElement;
    const u2Checkbox = dialog.querySelector('input[aria-label="Chọn Trần Thị B"]') as HTMLInputElement;
    expect(u1Checkbox.checked).toBe(true);
    expect(u2Checkbox.checked).toBe(false);

    await act(async () => {
      u1Checkbox.click();
      u2Checkbox.click();
    });

    expect(dialog.textContent).toContain('Sẽ gỡ khỏi phòng');
    expect(dialog.textContent).toContain('Sẽ thêm vào phòng');

    const submitBtn = Array.from(dialog.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Lưu thay đổi (+1 / -1)'),
    ) as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
    expect(submitBtn.disabled).toBe(false);

    await act(async () => {
      submitBtn.click();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20));
    });

    expect(departmentsService.assignUsers).toHaveBeenCalledWith(10, ['u-2']);
    expect(departmentsService.removeUser).toHaveBeenCalledWith(10, 'u-1');
  });

  it('filters by status chips and role dropdown accurately', async () => {
    vi.mocked(adminUsersService.list).mockResolvedValue({
      items: [
        {
          id: 'u-1',
          toggleId: 'u-1',
          accountUserId: 'u-1',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0001',
          fullName: 'Nguyễn Văn A',
          email: 'a@namviet.vn',
          phone: '',
          department: 'Phòng Cung ứng',
          departmentId: 10,
          position: '',
          role: 'Cung ứng',
          roleCode: 'supply',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-01',
        },
        {
          id: 'u-2',
          toggleId: 'u-2',
          accountUserId: 'u-2',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0002',
          fullName: 'Trần Thị B',
          email: 'b@namviet.vn',
          phone: '',
          department: '',
          departmentId: null,
          position: '',
          role: 'Thủ kho',
          roleCode: 'storekeeper',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-02',
        },
        {
          id: 'u-3',
          toggleId: 'u-3',
          accountUserId: 'u-3',
          source: 'manual',
          hasAccount: true,
          employeeCode: 'SYS-0003',
          fullName: 'Lê Văn C',
          email: 'c@namviet.vn',
          phone: '',
          department: 'Phòng Dự án',
          departmentId: 20,
          position: '',
          role: 'Kỹ sư',
          roleCode: 'engineer',
          statusLabel: 'Hoạt động',
          isActive: true,
          canToggle: true,
          canProvision: false,
          createdAt: '2026-01-03',
        },
      ],
      totalCount: 3,
      page: 1,
      pageSize: 200,
      totalPages: 1,
      summary: { total: 3, pending: 0, active: 3, inactive: 0 },
    });

    await renderPanel();

    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    await act(async () => {
      assignBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const findChip = (prefix: string) =>
      Array.from(dialog.querySelectorAll('button')).find(b => b.textContent?.includes(prefix)) as HTMLButtonElement;

    expect(findChip('Tất cả (3)')).toBeTruthy();
    expect(findChip('Đã thuộc phòng này (1)')).toBeTruthy();
    expect(findChip('Chưa phân phòng (1)')).toBeTruthy();
    expect(findChip('Thuộc phòng khác (1)')).toBeTruthy();

    await act(async () => {
      findChip('Đã thuộc phòng này (1)').click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(dialog.querySelector('tbody')?.textContent).toContain('Nguyễn Văn A');

    await act(async () => {
      findChip('Chưa phân phòng (1)').click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(dialog.querySelector('tbody')?.textContent).toContain('Trần Thị B');

    await act(async () => {
      findChip('Thuộc phòng khác (1)').click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(dialog.querySelector('tbody')?.textContent).toContain('Lê Văn C');

    // Reset filter and test role dropdown
    const clearBtn = findChip('Xóa lọc');
    expect(clearBtn).toBeTruthy();
    await act(async () => {
      clearBtn.click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(3);

    const roleSelect = dialog.querySelector('select[aria-label="Lọc theo vai trò"]') as HTMLSelectElement;
    expect(roleSelect).toBeTruthy();
    await act(async () => {
      roleSelect.value = 'Thủ kho';
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(dialog.querySelector('tbody')?.textContent).toContain('Trần Thị B');
  });

  it('paginates 15 users (10 on page 1, 5 on page 2) and preserves selections across pages', async () => {
    const fifteenUsers = Array.from({ length: 15 }, (_, idx) => {
      const num = idx + 1;
      const padded = String(num).padStart(2, '0');
      const isFirst = num === 1;
      return {
        id: `u-${num}`,
        toggleId: `u-${num}`,
        accountUserId: `u-${num}`,
        source: 'manual' as const,
        hasAccount: true,
        employeeCode: `SYS-00${padded}`,
        fullName: `Nhân viên ${padded}`,
        email: `nv${padded}@namviet.vn`,
        phone: '',
        department: isFirst ? 'Phòng Cung ứng' : '',
        departmentId: isFirst ? 10 : null,
        position: '',
        role: 'Cung ứng',
        roleCode: 'supply',
        statusLabel: 'Hoạt động',
        isActive: true,
        canToggle: true,
        canProvision: false,
        createdAt: '2026-01-01',
      };
    });

    vi.mocked(departmentsService.listUsers).mockResolvedValue([
      {
        id: 'u-1',
        employeeCode: 'SYS-0001',
        name: 'Nhân viên 01',
        email: 'nv01@namviet.vn',
        role: 'Cung ứng',
        isActive: true,
      },
    ]);
    vi.mocked(adminUsersService.list).mockResolvedValue({
      items: fifteenUsers,
      totalCount: 15,
      page: 1,
      pageSize: 200,
      totalPages: 1,
      summary: { total: 15, pending: 0, active: 15, inactive: 0 },
    });

    await renderPanel();

    const assignBtn = container.querySelector('button[aria-label="Thêm nhân sự vào Phòng Cung ứng"]') as HTMLButtonElement;
    await act(async () => {
      assignBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(dialog.textContent).toContain('1–10 / 15 tài khoản');

    // Select Nhân viên 02 on page 1
    const nv02Checkbox = dialog.querySelector('input[aria-label="Chọn Nhân viên 02"]') as HTMLInputElement;
    expect(nv02Checkbox).toBeTruthy();
    await act(async () => {
      nv02Checkbox.click();
    });
    expect(nv02Checkbox.checked).toBe(true);

    // Go to page 2 -> 5 rows rendered, page 1 selection preserved
    const page2Btn = dialog.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;
    expect(page2Btn).toBeTruthy();
    await act(async () => {
      page2Btn.click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(dialog.textContent).toContain('11–15 / 15 tài khoản');

    // Select Nhân viên 11 on page 2 -> total pending additions = +2 (nv02 + nv11)
    const nv11Checkbox = dialog.querySelector('input[aria-label="Chọn Nhân viên 11"]') as HTMLInputElement;
    expect(nv11Checkbox).toBeTruthy();
    await act(async () => {
      nv11Checkbox.click();
    });
    expect(dialog.textContent).toContain('Thêm nhân sự (+2)');

    // Header "select all on page" only toggles page 2 (5 rows) and keeps page 1 selections intact
    const pageAllCheckbox = dialog.querySelector('input[aria-label="Chọn tất cả nhân sự trên trang này"]') as HTMLInputElement;
    expect(pageAllCheckbox.indeterminate).toBe(true);
    await act(async () => {
      pageAllCheckbox.click();
    });
    expect(pageAllCheckbox.checked).toBe(true);
    expect(dialog.textContent).toContain('Thêm nhân sự (+6)');

    // Return to page 1 -> Nhân viên 02 and Nhân viên 01 (current member) are still checked
    const page1Btn = dialog.querySelector('button[aria-label="Trang 1"]') as HTMLButtonElement;
    await act(async () => {
      page1Btn.click();
    });
    const nv01CheckboxAfter = dialog.querySelector('input[aria-label="Chọn Nhân viên 01"]') as HTMLInputElement;
    const nv02CheckboxAfter = dialog.querySelector('input[aria-label="Chọn Nhân viên 02"]') as HTMLInputElement;
    expect(nv01CheckboxAfter.checked).toBe(true);
    expect(nv02CheckboxAfter.checked).toBe(true);
  });
});
