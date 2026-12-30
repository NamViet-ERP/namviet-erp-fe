import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '../../auth/AuthProvider';
import { purchasePlansService } from '../../services/purchasePlansService';
import { formatProjectNameWithCode } from '../../components/purchasing/ProjectAutocomplete';
import { planApprovalMeta } from './plans/planStatusHelpers';
import PurchasePlansPage from './PurchasePlansPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../services/purchasePlansService', () => ({
  purchasePlansService: {
    list: vi.fn(),
    getByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: vi.fn(),
}));

const mockHas = vi.fn((_perm: string) => true);
vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) => mockHas(perm),
    hasAny: (perms: string[]) => perms.some(p => mockHas(p)),
    hasAll: (perms: string[]) => perms.every(p => mockHas(p)),
  }),
}));

vi.mock('../../components/purchasing/CreatePurchasePlanModal', () => ({
  default: () => null,
}));

vi.mock('../../components/purchasing/PurchasePlanVariancePanel', () => ({
  default: () => null,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const mockPlans = [
  {
    code: 'KHMH-2026-001',
    projectName: 'Dự án Lò Hơi 30T',
    projectCode: 'DA-LH30T',
    status: 'draft',
    budgetTotal: 100000000,
    proposalTotal: 95000000,
    purchaseTotal: 90000000,
    paidTotal: 50000000,
    createdAt: '2026-11-10T08:00:00Z',
    createdByName: 'Nguyễn Thị Hương',
    note: 'Đợt 1',
  },
  {
    code: 'KHMH-2026-002',
    projectName: 'Dự án Cẩu Trục',
    projectCode: 'DA-CT',
    status: 'rejected',
    budgetTotal: 50000000,
    proposalTotal: 48000000,
    purchaseTotal: 0,
    paidTotal: 0,
    createdAt: '2026-11-11T09:30:00Z',
    note: 'Bị từ chối do vượt ngân sách',
    rejectReason: 'Vượt ngân sách quý 4',
  },
];

const adminSession = {
  user: {
    id: 'usr-admin',
    username: 'admin',
    fullName: 'Quản trị hệ thống',
    role: 'admin',
    roleLabel: 'Quản trị viên',
  },
  permissions: ['purchasing.plans.view'],
  refresh: vi.fn(),
};

const nonAdminSession = {
  user: {
    id: 'usr-pur',
    username: 'nv.muahang',
    fullName: 'Nguyễn Thị Hương',
    role: 'purchasing',
    roleLabel: 'Nhân viên mua hàng',
  },
  permissions: ['purchasing.plans.view'],
  refresh: vi.fn(),
};

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  mockHas.mockImplementation(() => true);
  vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
  vi.mocked(purchasePlansService.list).mockResolvedValue({
    items: mockPlans as never,
    totalCount: mockPlans.length,
    page: 1,
    pageSize: 15,
    totalPages: 1,
  });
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

async function flushQueries() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 50));
  });
}

async function renderPage(kind: 'plan' | 'adhoc' = 'plan') {
  await act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(MemoryRouter, null, createElement(PurchasePlansPage, { kind })),
      ),
    );
  });
  await flushQueries();
}

describe('PurchasePlansPage Clickable Rows & Navigation', () => {
  it('renders data rows with cursor-pointer, pur-erp__row-clickable, native row semantics, tabIndex=0, aria-label, and title', async () => {
    await renderPage();
    const rows = container.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);

    const firstRow = rows[0] as HTMLTableRowElement;
    expect(firstRow.className).toContain('pur-erp__row-clickable');
    expect(firstRow.className).toContain('cursor-pointer');
    expect(firstRow.getAttribute('role')).toBeNull();
    expect(firstRow.getAttribute('tabindex')).toBe('0');
    expect(firstRow.getAttribute('aria-label')).toBe('Xem chi tiết KHMH-2026-001');
    expect(firstRow.getAttribute('title')).toBe('Nhấn để xem chi tiết KHMH-2026-001');
    const firstCodeCell = firstRow.querySelector('td')!;
    expect(firstCodeCell.textContent).toContain('KHMH-2026-001');
    expect(firstCodeCell.textContent).toContain('Nguyễn Thị Hương');
    expect(firstCodeCell.querySelector('.nv-code-cell__creator')?.textContent).toBe('Nguyễn Thị Hương');
    expect(firstCodeCell.querySelector('.nv-approval-actor__avatar')).toBeNull();
    expect(container.querySelector('thead')?.textContent).not.toContain('Ngày tạo');

    const rejectedRow = rows[1] as HTMLTableRowElement;
    expect(rejectedRow.className).toContain('pur-erp__row-clickable');
    expect(rejectedRow.className).toContain('cursor-pointer');
    expect(rejectedRow.className).toContain('pur-erp__row--rejected');
    expect(rejectedRow.getAttribute('title')).toBe('Nhấn để xem chi tiết KHMH-2026-002');
  });

  it('navigates to plan detail when row is clicked', async () => {
    await renderPage();
    const firstRow = container.querySelectorAll('tbody tr')[0] as HTMLTableRowElement;
    act(() => {
      firstRow.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/plans/KHMH-2026-001');
  });

  it('navigates to plan detail on Enter and Space keydown', async () => {
    await renderPage();
    const firstRow = container.querySelectorAll('tbody tr')[0] as HTMLTableRowElement;

    act(() => {
      firstRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/plans/KHMH-2026-001');

    mockNavigate.mockClear();

    act(() => {
      firstRow.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/plans/KHMH-2026-001');

    mockNavigate.mockClear();

    // Other keys should not navigate
    act(() => {
      firstRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    // Enter/Space on nested interactive link/button must not trigger row navigation
    const nestedLink = firstRow.querySelector('a') as HTMLAnchorElement | null;
    expect(nestedLink).not.toBeNull();
    act(() => {
      nestedLink!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('stops propagation when clicking on actions column, preventing row navigation', async () => {
    await renderPage();
    const firstRow = container.querySelectorAll('tbody tr')[0] as HTMLTableRowElement;
    const actionsCell = firstRow.querySelector('.pur-erp__td-actions') as HTMLTableCellElement;
    expect(actionsCell).toBeTruthy();

    act(() => {
      actionsCell.click();
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    const dropdownTrigger = actionsCell.querySelector('button') as HTMLButtonElement;
    if (dropdownTrigger) {
      act(() => {
        dropdownTrigger.click();
      });
      expect(mockNavigate).not.toHaveBeenCalled();
    }
  });

  it('stops propagation when clicking on code cell', async () => {
    await renderPage();
    const firstRow = container.querySelectorAll('tbody tr')[0] as HTMLTableRowElement;
    const codeCell = firstRow.querySelector('.pur-erp__td-code') as HTMLTableCellElement;
    expect(codeCell).toBeTruthy();

    act(() => {
      codeCell.click();
    });
    // The row navigation should not be called from the code cell click event
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('navigates to adhoc route when kind is adhoc', async () => {
    await renderPage('adhoc');
    const firstRow = container.querySelectorAll('tbody tr')[0] as HTMLTableRowElement;

    act(() => {
      firstRow.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/adhoc/KHMH-2026-001');
  });
});

describe('PurchasePlansPage Version Grouping', () => {
  it('passes groupByRoot=true by default on all tab and toggles via Hiện tất cả phiên bản button', async () => {
    await renderPage();

    const calls = vi.mocked(purchasePlansService.list).mock.calls.map(c => c[0]);
    expect(calls.some(c => c?.groupByRoot === true && !c?.status && c?.pageSize === 15)).toBe(true);
    expect(calls.some(c => c?.groupByRoot === true && !c?.status && c?.pageSize === 1)).toBe(true);

    const toggleBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Hiện tất cả phiên bản',
    );
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn?.getAttribute('aria-pressed')).toBe('false');

    vi.mocked(purchasePlansService.list).mockClear();

    await act(async () => {
      toggleBtn!.click();
    });
    await flushQueries();

    expect(toggleBtn?.getAttribute('aria-pressed')).toBe('true');
    const afterToggleCalls = vi.mocked(purchasePlansService.list).mock.calls.map(c => c[0]);
    expect(afterToggleCalls.some(c => c?.groupByRoot === undefined && c?.pageSize === 15)).toBe(true);
  });

  it('renders revision badge and pending revision link without triggering row click', async () => {
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        {
          ...mockPlans[0],
          status: 'approved',
          revisionNumber: 2,
          revisionCount: 3,
          pendingRevisionCode: 'KHMH-2026-001-R3',
          pendingRevisionStatus: 'draft',
        },
      ] as never,
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    const codeCell = container.querySelector('tbody tr .pur-erp__td-code') as HTMLTableCellElement;
    expect(codeCell.textContent).toContain('v2 (3 phiên bản)');
    const pendingLink = [...codeCell.querySelectorAll('a')].find(a =>
      a.textContent?.includes('Có bản sửa: KHMH-2026-001-R3'),
    );
    expect(pendingLink).toBeTruthy();
    expect(pendingLink?.getAttribute('href')).toBe('/purchasing/plans/KHMH-2026-001-R3');

    act(() => {
      pendingLink!.click();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('planApprovalMeta & L1/L2 approver display', () => {
  it('returns both L1 and L2 approvers and preserves backward-compatible approver field', () => {
    expect(planApprovalMeta({ status: 'draft' })).toBeNull();

    const pendingL2 = planApprovalMeta({
      status: 'pending_l2',
      l1ApprovedByName: 'Nguyễn Văn An',
      l1ApprovedAt: '2026-11-15T08:30:00Z',
    });
    expect(pendingL2).not.toBeNull();
    expect(pendingL2?.l1Approver).toBe('Nguyễn Văn An');
    expect(pendingL2?.l1ApprovedTime).toBeTruthy();
    expect(pendingL2?.l2Approver).toBe('');
    expect(pendingL2?.approver).toBe('Nguyễn Văn An');

    const approved = planApprovalMeta({
      status: 'approved',
      l1ApprovedByName: 'Nguyễn Văn An',
      l1ApprovedAt: '2026-11-15T08:30:00Z',
      l2ApprovedByName: 'Trần Thị Bình',
      l2ApprovedAt: '2026-11-16T09:45:00Z',
    });
    expect(approved).not.toBeNull();
    expect(approved?.l1Approver).toBe('Nguyễn Văn An');
    expect(approved?.l2Approver).toBe('Trần Thị Bình');
    expect(approved?.approver).toBe('Trần Thị Bình');
  });

  it('renders Cấp 1 approver on pending_l2 row and both Cấp 1 and Cấp 2 approvers with circular avatars on approved row', async () => {
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        {
          ...mockPlans[0],
          code: 'KHMH-2026-010',
          status: 'pending_l2',
          l1ApprovedByName: 'Nguyễn Văn An',
          l1ApprovedAt: '2026-11-15T08:30:00Z',
        },
        {
          ...mockPlans[0],
          code: 'KHMH-2026-011',
          status: 'approved',
          l1ApprovedByName: 'Nguyễn Văn An',
          l1ApprovedAt: '2026-11-15T08:30:00Z',
          l2ApprovedByName: 'Trần Thị Bình',
          l2ApprovedAt: '2026-11-16T09:45:00Z',
        },
      ] as never,
      totalCount: 2,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    const rows = container.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Cấp 1');
    expect(rows[0].textContent).toContain('Nguyễn Văn An');
    expect(rows[0].textContent).not.toContain('Cấp 2');
    const row0Avatars = [...rows[0].querySelectorAll('.nv-approval-actor__avatar')].map(el => el.textContent);
    expect(row0Avatars).toEqual(['NA']);

    expect(rows[1].textContent).toContain('Cấp 1');
    expect(rows[1].textContent).toContain('Nguyễn Văn An');
    expect(rows[1].textContent).toContain('Cấp 2');
    expect(rows[1].textContent).toContain('Trần Thị Bình');
    const row1Avatars = [...rows[1].querySelectorAll('.nv-approval-actor__avatar')].map(el => el.textContent);
    expect(row1Avatars).toEqual(['NA', 'TB']);
  });
});

describe('PurchasePlansPage UX Polish (toolbar alignment, project deduplication, code cell layout)', () => {
  it('deduplicates identical projectCode and projectName in formatProjectNameWithCode and table cell', async () => {
    expect(formatProjectNameWithCode('26-CHAINYARN-TS-30T-24T', '26-CHAINYARN-TS-30T-24T')).toBe('26-CHAINYARN-TS-30T-24T');
    expect(formatProjectNameWithCode('da-01', 'DA-01')).toBe('DA-01');
    expect(formatProjectNameWithCode('DA-LH30T', 'Dự án Lò Hơi 30T')).toBe('Dự án Lò Hơi 30T (DA-LH30T)');
    expect(formatProjectNameWithCode('DA-02', null)).toBe('DA-02');
    expect(formatProjectNameWithCode(null, null)).toBe('—');

    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        {
          ...mockPlans[0],
          code: 'KHMH-0001',
          projectCode: '26-CHAINYARN-TS-30T-24T',
          projectName: '26-CHAINYARN-TS-30T-24T',
          revisionNumber: 1,
          revisionCount: 2,
          pendingRevisionCode: 'KHMH-0002',
        },
      ] as never,
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    const projectCell = container.querySelector('tbody tr .pur-erp__td-project') as HTMLTableCellElement;
    expect(projectCell.textContent?.trim()).toBe('26-CHAINYARN-TS-30T-24T');

    const codeMain = container.querySelector('tbody tr .nv-code-cell__main') as HTMLElement;
    expect(codeMain).toBeTruthy();
    expect(codeMain.querySelector('.pur-plan-code-cell__ver')?.textContent?.trim()).toBe('v1 (2 phiên bản)');

    const pendingLink = container.querySelector('tbody tr .pur-plan-code-cell__pending') as HTMLAnchorElement;
    expect(pendingLink?.textContent?.trim()).toBe('Có bản sửa: KHMH-0002');
    expect(pendingLink.closest('.nv-code-cell__main')).toBeNull();

    const toggleBtn = [...container.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Hiện tất cả phiên bản',
    );
    expect(toggleBtn?.className).toContain('min-h-[36px]');
    expect(toggleBtn?.querySelector('svg')).toBeTruthy();
  });

  it('renders in-place pending revision badge, status link, and dropdown action pointing to ?revisionId', async () => {
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        {
          ...mockPlans[0],
          code: 'KHMH-0019',
          status: 'approved',
          currentRevisionNumber: 3,
          revisionCount: 3,
          pendingRevisionId: 27,
          pendingRevisionNumber: 2,
          pendingRevisionStatus: 'pending_l2',
        },
      ] as never,
      totalCount: 1,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    const codeMain = container.querySelector('tbody tr .nv-code-cell__main') as HTMLElement;
    expect(codeMain.querySelector('.pur-plan-code-cell__ver')?.textContent?.trim()).toBe('v3 (3 phiên bản)');

    const pendingLinks = [...container.querySelectorAll('tbody tr a.pur-plan-code-cell__pending')] as HTMLAnchorElement[];
    expect(pendingLinks).toHaveLength(2);
    expect(pendingLinks[0]?.getAttribute('href')).toBe('/purchasing/plans/KHMH-0019?revisionId=27');
    expect(pendingLinks[0]?.textContent?.trim()).toBe('Điều chỉnh v2: Chờ duyệt cấp 2');
    expect(pendingLinks[1]?.getAttribute('href')).toBe('/purchasing/plans/KHMH-0019?revisionId=27');
    expect(pendingLinks[1]?.textContent?.trim()).toBe('v2 · Chờ duyệt cấp 2');

    // Dropdown action "Xem điều chỉnh v2"
    const rowTrigger = container.querySelector('tbody tr button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(rowTrigger).toBeTruthy();
    act(() => {
      rowTrigger.click();
    });
    const revAction = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      el => el.textContent?.trim() === 'Xem điều chỉnh v2',
    ) as HTMLButtonElement | undefined;
    expect(revAction).toBeTruthy();

    act(() => {
      revAction!.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith('/purchasing/plans/KHMH-0019?revisionId=27');
  });
});

describe('PurchasePlansPage Admin Delete for Unused Plans', () => {
  function getRowMenuLabels(rowIndex: number) {
    const rows = container.querySelectorAll('tbody tr');
    const trigger = rows[rowIndex]?.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    act(() => {
      trigger.click();
    });
    const labels = [...document.body.querySelectorAll('[role="menuitem"]')].map(
      el => el.textContent?.trim() ?? '',
    );
    act(() => {
      trigger.click();
    });
    return labels;
  }

  it('shows Xóa for Admin on unused rejected and approved plans, hides Xóa when isUsed is true, and confirms delete', async () => {
    vi.mocked(useSession).mockReturnValue(adminSession as never);
    vi.mocked(purchasePlansService.delete).mockResolvedValue(undefined);
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        { ...mockPlans[0], code: 'KHMH-UNUSED-REJ', status: 'rejected', isUsed: false },
        { ...mockPlans[0], code: 'KHMH-UNUSED-APP', status: 'approved', isUsed: false },
        { ...mockPlans[0], code: 'KHMH-USED-APP', status: 'approved', isUsed: true },
        { ...mockPlans[0], code: 'KHMH-USED-REJ', status: 'rejected', isUsed: true },
      ] as never,
      totalCount: 4,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    expect(getRowMenuLabels(0)).toContain('Xóa');
    expect(getRowMenuLabels(1)).toContain('Xóa');
    expect(getRowMenuLabels(2)).not.toContain('Xóa');
    expect(getRowMenuLabels(3)).not.toContain('Xóa');

    // Click Xóa on unused approved plan (row 1) and confirm
    const rows = container.querySelectorAll('tbody tr');
    const row1Trigger = rows[1]?.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    act(() => {
      row1Trigger.click();
    });
    const deleteItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      el => el.textContent?.trim() === 'Xóa',
    ) as HTMLButtonElement;
    expect(deleteItem).toBeTruthy();
    act(() => {
      deleteItem.click();
    });

    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Xóa phiếu?');
    expect(dialog.textContent).toContain(
      'Xóa KHMH-UNUSED-APP? Chỉ xóa được khi phiếu chưa sử dụng (chưa phát sinh đơn mua hàng, phiếu kho hay phiên bản kế thừa).',
    );

    const confirmBtn = [...dialog.querySelectorAll('button')].find(
      b => b.textContent?.trim() === 'Xóa',
    ) as HTMLButtonElement;
    await act(async () => {
      confirmBtn.click();
    });
    await flushQueries();
    expect(purchasePlansService.delete).toHaveBeenCalledWith('KHMH-UNUSED-APP');
  });

  it('shows Xóa for Non-Admin ONLY on unused draft plans and NOT on rejected/approved/used plans', async () => {
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        { ...mockPlans[0], code: 'KHMH-DRAFT-UNUSED', status: 'draft', isUsed: false },
        { ...mockPlans[0], code: 'KHMH-DRAFT-USED', status: 'draft', isUsed: true },
        { ...mockPlans[0], code: 'KHMH-REJ-UNUSED', status: 'rejected', isUsed: false },
        { ...mockPlans[0], code: 'KHMH-APP-UNUSED', status: 'approved', isUsed: false },
      ] as never,
      totalCount: 4,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    expect(getRowMenuLabels(0)).toContain('Xóa');
    expect(getRowMenuLabels(1)).not.toContain('Xóa');
    expect(getRowMenuLabels(2)).not.toContain('Xóa');
    expect(getRowMenuLabels(3)).not.toContain('Xóa');
  });

  it('hides Mở lại, Đóng, Sửa, and Xóa for read-only viewer without purchasing.plans.update', async () => {
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    mockHas.mockImplementation(perm => perm === 'purchasing.plans.view');
    vi.mocked(purchasePlansService.list).mockResolvedValue({
      items: [
        { ...mockPlans[0], code: 'KHMH-DRAFT', status: 'draft', isUsed: false },
        { ...mockPlans[0], code: 'KHMH-APP', status: 'approved', isUsed: false },
        { ...mockPlans[0], code: 'KHMH-CLOSED', status: 'closed', isUsed: false },
      ] as never,
      totalCount: 3,
      page: 1,
      pageSize: 15,
      totalPages: 1,
    });

    await renderPage();

    expect(getRowMenuLabels(0)).toEqual(['Xem chi tiết']);
    expect(getRowMenuLabels(1)).toEqual(['Xem chi tiết']);
    expect(getRowMenuLabels(2)).toEqual(['Xem chi tiết']);
  });
});
