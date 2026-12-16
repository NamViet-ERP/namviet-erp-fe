import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../../../components/ui/Toast';
import { purchasePlansService } from '../../../services/purchasePlansService';
import type { PurchasePlanRevisionApiDto } from '../../../types/api/purchasingApi';
import { PlanRevisionModal } from './PlanRevisionModal';
import { PlanRevisionsBar } from './PlanRevisionsBar';

vi.mock('../../../components/ui/Toast', () => ({ showToast: vi.fn() }));
vi.mock('../../../services/purchasePlansService', () => ({
  purchasePlansService: {
    listRevisions: vi.fn().mockResolvedValue([]),
    createRevision: vi.fn(),
    updateRevision: vi.fn(),
    submitRevision: vi.fn(),
    approveRevisionL1: vi.fn(),
    approveRevisionL2: vi.fn(),
    rejectRevision: vi.fn(),
    deleteRevision: vi.fn(),
  },
}));

vi.mock('../../../hooks/useMaterials', () => ({
  useMaterials: () => ({
    data: {
      items: [
        {
          materialCode: 'VT-THEP-I300',
          materialName: 'Thép hình I300',
          unit: 'Cây',
          ceilingPrice: 5_000_000,
        },
        {
          materialCode: 'VT-BULONG-M16',
          materialName: 'Bu lông M16',
          unit: 'Bộ',
          ceilingPrice: 120_000,
        },
        {
          materialCode: 'VT-ONG-D110',
          materialName: 'Ống nhựa D110',
          unit: 'Cây',
          ceilingPrice: 350_000,
        },
      ],
    },
  }),
}));

vi.mock('../../../hooks/useServiceExpenseItems', () => ({
  useServiceExpenseItems: () => ({
    data: {
      items: [
        {
          code: 'DV-VANCHUYEN',
          name: 'Dịch vụ vận chuyển',
          unit: 'Chuyến',
          type: 'service',
          isActive: true,
          referencePrice: 2_500_000,
        },
      ],
    },
  }),
}));

function makeRevision(
  overrides: Partial<PurchasePlanRevisionApiDto> = {},
): PurchasePlanRevisionApiDto {
  return {
    id: 10,
    planCode: 'KHMH-2026-014',
    revisionNumber: 2,
    status: 'draft',
    reason: 'Điều chỉnh khối lượng thép theo bản vẽ mới',
    note: 'Cập nhật đợt 2',
    budgetTotal: 110_000_000,
    previousBudgetTotal: 100_000_000,
    createdByName: 'Nguyễn Minh Quân',
    createdAt: '2026-12-15T08:00:00Z',
    lines: [
      {
        planLineId: 101,
        lineNo: 1,
        lineType: 'material',
        materialCode: 'VT-THEP-I300',
        productName: 'Thép hình I300',
        unit: 'Cây',
        quantity: 12,
        budgetUnitPrice: 5_000_000,
        budgetAmount: 60_000_000,
        orderedQty: 6,
        receivedQty: 4,
        defectQty: 0,
        factoryIssuedQty: 2,
      },
      {
        planLineId: 102,
        lineNo: 2,
        lineType: 'material',
        materialCode: 'VT-BULONG-M16',
        productName: 'Bu lông M16',
        unit: 'Bộ',
        quantity: 50,
        budgetUnitPrice: 1_000_000,
        budgetAmount: 50_000_000,
        orderedQty: 0,
        receivedQty: 0,
        defectQty: 0,
        factoryIssuedQty: 0,
      },
    ],
    diffLines: [
      {
        changeType: 'modified',
        planLineId: 101,
        materialCode: 'VT-THEP-I300',
        productName: 'Thép hình I300',
        unit: 'Cây',
        beforeQuantity: 10,
        afterQuantity: 12,
        beforeBudgetUnitPrice: 5_000_000,
        afterBudgetUnitPrice: 5_000_000,
        beforeBudgetAmount: 50_000_000,
        afterBudgetAmount: 60_000_000,
      },
      {
        changeType: 'unchanged',
        planLineId: 102,
        materialCode: 'VT-BULONG-M16',
        productName: 'Bu lông M16',
        unit: 'Bộ',
        beforeQuantity: 50,
        afterQuantity: 50,
        beforeBudgetUnitPrice: 1_000_000,
        afterBudgetUnitPrice: 1_000_000,
        beforeBudgetAmount: 50_000_000,
        afterBudgetAmount: 50_000_000,
      },
    ],
    ...overrides,
  };
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function findButtonByText(rootEl: ParentNode, text: string): HTMLButtonElement {
  const btn = Array.from(rootEl.querySelectorAll('button')).find(b =>
    b.textContent?.includes(text),
  );
  if (!btn) {
    throw new Error(`Button containing "${text}" not found`);
  }
  return btn;
}

describe('Plan Revisions UI', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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

  it('PlanRevisionsBar hides when empty and currentRevisionNumber is 1', async () => {
    await act(async () => {
      root.render(
        createElement(PlanRevisionsBar, {
          revisions: [],
          currentRevisionNumber: 1,
          onSelectRevision: vi.fn(),
        }),
      );
    });
    expect(container.textContent).toBe('');
  });

  it('PlanRevisionsBar renders PHIÊN BẢN KHMH / PHIÊN BẢN MHPS, pills, Đang áp dụng, and handles selection', async () => {
    const rev1 = makeRevision({ id: 1, revisionNumber: 1, status: 'approved' });
    const rev2 = makeRevision({ id: 2, revisionNumber: 2, status: 'pending_l1' });
    const onSelect = vi.fn();

    await act(async () => {
      root.render(
        createElement(PlanRevisionsBar, {
          revisions: [rev2, rev1],
          currentRevisionNumber: 1,
          selectedRevisionId: 2,
          kind: 'plan',
          onSelectRevision: onSelect,
        }),
      );
    });

    expect(container.textContent).toContain('PHIÊN BẢN KHMH');
    const pills = [...container.querySelectorAll('button.pur-rev-strip__pill')];
    expect(pills).toHaveLength(2);
    expect(pills[0].textContent).toContain('v1');
    expect(pills[0].textContent).toContain('Đã duyệt');
    expect(pills[0].textContent).toContain('Đang áp dụng');
    expect(pills[1].textContent).toContain('v2');
    expect(pills[1].textContent).toContain('Chờ duyệt L1');

    await act(async () => {
      (pills[0] as HTMLButtonElement).click();
    });
    expect(onSelect).toHaveBeenCalledWith(rev1);

    await act(async () => {
      root.render(
        createElement(PlanRevisionsBar, {
          revisions: [rev1],
          currentRevisionNumber: 1,
          kind: 'adhoc',
          onSelectRevision: onSelect,
        }),
      );
    });
    expect(container.textContent).toContain('PHIÊN BẢN MHPS');
  });

  it('PlanRevisionModal renders diff summary, locks executed lines, allows deleting zero-execution lines, and allows adding new lines', async () => {
    const rev = makeRevision({ status: 'draft' });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PlanRevisionModal, {
            isOpen: true,
            planCode: 'KHMH-2026-014',
            kind: 'plan',
            revision: rev,
            canUpdate: true,
            canSubmit: true,
            canApproveL1: true,
            canApproveL2: true,
            canReject: true,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const text = dialog.textContent ?? '';
    expect(text).toContain('Điều chỉnh KHMH KHMH-2026-014 · v2');
    expect(text).toContain('Tổng dự toán trước → sau');
    expect(text).toContain('100.000.000');
    expect(text).toContain('110.000.000');
    expect(text).toContain('+10.000.000');
    expect(text).toContain('Đã đặt: 6');
    expect(text).toContain('Xuất NM: 2');
    expect(text).toContain('Tối thiểu: 8');
    expect(text).toContain('Sửa');
    expect(text).toContain('Giữ nguyên');

    const deleteExecutedBtn = dialog.querySelector(
      'button[aria-label="Xóa dòng Thép hình I300"]',
    ) as HTMLButtonElement;
    const deleteFreshBtn = dialog.querySelector(
      'button[aria-label="Xóa dòng Bu lông M16"]',
    ) as HTMLButtonElement;
    expect(deleteExecutedBtn.disabled).toBe(true);
    expect(deleteFreshBtn.disabled).toBe(false);

    // Locked executed line has disabled autocomplete input
    const rows = [...dialog.querySelectorAll('tbody tr')];
    const executedRowInput = rows[0].querySelector('input[role="combobox"]') as HTMLInputElement;
    const freshRowInput = rows[1].querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(executedRowInput?.disabled).toBe(true);
    expect(freshRowInput?.disabled).toBe(false);

    // Delete zero-execution line -> becomes removed with Hoàn tác button
    await act(async () => {
      deleteFreshBtn.click();
    });
    expect(dialog.textContent).toContain('Hoàn tác');

    // Add new line
    const addBtn = findButtonByText(dialog, 'Thêm dòng hàng');
    await act(async () => {
      addBtn.click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(3);
  });

  it('PlanRevisionModal validates empty reason on submit and quantity below execution floor on save', async () => {
    const rev = makeRevision({ status: 'draft', reason: '' });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PlanRevisionModal, {
            isOpen: true,
            planCode: 'KHMH-2026-014',
            kind: 'plan',
            revision: rev,
            canUpdate: true,
            canSubmit: true,
            canApproveL1: false,
            canApproveL2: false,
            canReject: false,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const submitBtn = findButtonByText(dialog, 'Gửi duyệt');
    await act(async () => {
      submitBtn.click();
    });
    expect(showToast).toHaveBeenCalledWith(
      'error',
      'Vui lòng nhập lý do điều chỉnh trước khi gửi duyệt.',
    );
    expect(purchasePlansService.submitRevision).not.toHaveBeenCalled();

    // Typing 5 into QtyStepper with min=8 clamps to 8
    const qtyInput = dialog.querySelector(
      'input[aria-label="Số lượng Thép hình I300"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(qtyInput, '5');
    });
    expect(qtyInput.value).toBe('8');

    // If a line somehow has quantity below execution floor (e.g. 5 < 8), save is blocked with validation error
    const belowFloorRev = makeRevision({
      status: 'draft',
      lines: [
        {
          ...rev.lines[0],
          quantity: 5,
        },
        rev.lines[1],
      ],
    });
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PlanRevisionModal, {
            isOpen: true,
            planCode: 'KHMH-2026-014',
            kind: 'plan',
            revision: belowFloorRev,
            canUpdate: true,
            canSubmit: true,
            canApproveL1: false,
            canApproveL2: false,
            canReject: false,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const saveBtn = findButtonByText(
      document.body.querySelector('[role="dialog"]') as HTMLElement,
      'Lưu nháp',
    );
    await act(async () => {
      saveBtn.click();
    });
    expect(showToast).toHaveBeenCalledWith(
      'error',
      'Số lượng "Thép hình I300" không được nhỏ hơn mức đã thực hiện (8).',
    );
    expect(purchasePlansService.updateRevision).not.toHaveBeenCalled();
  });

  it('PlanRevisionModal executes submit, L1, L2, reject, and delete workflow actions', async () => {
    const onUpdated = vi.fn();
    const onDeleted = vi.fn();
    const onClose = vi.fn();

    const draftRev = makeRevision({ status: 'draft' });
    const pendingL1Rev = makeRevision({ status: 'pending_l1' });
    const pendingL2Rev = makeRevision({ status: 'pending_l2' });
    const approvedRev = makeRevision({ status: 'approved' });
    const rejectedRev = makeRevision({ status: 'rejected', rejectReason: 'Vượt ngân sách' });

    vi.mocked(purchasePlansService.updateRevision).mockResolvedValue(draftRev);
    vi.mocked(purchasePlansService.submitRevision).mockResolvedValue(pendingL1Rev);
    vi.mocked(purchasePlansService.approveRevisionL1).mockResolvedValue(pendingL2Rev);
    vi.mocked(purchasePlansService.approveRevisionL2).mockResolvedValue(approvedRev);
    vi.mocked(purchasePlansService.rejectRevision).mockResolvedValue(rejectedRev);
    vi.mocked(purchasePlansService.deleteRevision).mockResolvedValue(undefined);

    const renderModal = async (revision: PurchasePlanRevisionApiDto) => {
      await act(async () => {
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(PlanRevisionModal, {
              isOpen: true,
              planCode: 'KHMH-2026-014',
              kind: 'plan',
              revision,
              canUpdate: true,
              canSubmit: true,
              canApproveL1: true,
              canApproveL2: true,
              canReject: true,
              onClose,
              onRevisionUpdated: onUpdated,
              onRevisionDeleted: onDeleted,
            }),
          ),
        );
      });
    };

    // 1. Draft: Submit
    await renderModal(draftRev);
    const dialog1 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await act(async () => {
      findButtonByText(dialog1, 'Gửi duyệt').click();
    });
    expect(purchasePlansService.updateRevision).toHaveBeenCalledTimes(1);
    expect(purchasePlansService.submitRevision).toHaveBeenCalledWith('KHMH-2026-014', 10);
    expect(onUpdated).toHaveBeenCalledWith(pendingL1Rev);

    // 2. Pending L1: Approve L1 (also renders read-only diffLines)
    await renderModal(pendingL1Rev);
    const dialog2 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog2.textContent).toContain('10 → 12');
    await act(async () => {
      findButtonByText(dialog2, 'Duyệt cấp 1').click();
    });
    expect(purchasePlansService.approveRevisionL1).toHaveBeenCalledWith('KHMH-2026-014', 10);
    expect(onUpdated).toHaveBeenCalledWith(pendingL2Rev);

    // 3. Pending L2: Reject with reason
    await renderModal(pendingL2Rev);
    const dialog3 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await act(async () => {
      findButtonByText(dialog3, 'Từ chối').click();
    });
    const rejectTextarea = dialog3.querySelector('#plan-rev-reject-reason') as HTMLTextAreaElement;
    await act(async () => {
      setInputValue(rejectTextarea, 'Vượt ngân sách');
    });
    await act(async () => {
      findButtonByText(dialog3, 'Xác nhận từ chối').click();
    });
    expect(purchasePlansService.rejectRevision).toHaveBeenCalledWith(
      'KHMH-2026-014',
      10,
      'Vượt ngân sách',
    );

    // 4. Pending L2: Approve L2
    await act(async () => {
      findButtonByText(dialog3, 'Duyệt cấp 2 (Áp dụng)').click();
    });
    expect(purchasePlansService.approveRevisionL2).toHaveBeenCalledWith('KHMH-2026-014', 10);

    // 5. Draft: Delete
    await renderModal(draftRev);
    const dialog4 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await act(async () => {
      findButtonByText(dialog4, 'Xóa bản nháp').click();
    });
    expect(purchasePlansService.deleteRevision).toHaveBeenCalledWith('KHMH-2026-014', 10);
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('PlanRevisionModal search filters visible rows without losing edits on hidden rows', async () => {
    const rev = makeRevision({ status: 'draft' });
    vi.mocked(purchasePlansService.updateRevision).mockResolvedValue(rev);

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PlanRevisionModal, {
            isOpen: true,
            planCode: 'KHMH-2026-014',
            kind: 'plan',
            revision: rev,
            canUpdate: true,
            canSubmit: true,
            canApproveL1: false,
            canApproveL2: false,
            canReject: false,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    // Edit quantity on Thép hình I300 (12 -> 18)
    const qtyInput = dialog.querySelector(
      'input[aria-label="Số lượng Thép hình I300"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(qtyInput, '18');
    });

    // Search for "Bu lông" so Thép hình I300 is hidden
    const searchInput = dialog.querySelector(
      'input[aria-label="Tìm mã vật tư, tên hàng"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, 'Bu lông');
    });

    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(dialog.textContent).toContain('VT-BULONG-M16');
    expect(
      (dialog.querySelector('tbody tr input[role="combobox"]') as HTMLInputElement).value,
    ).toBe('Bu lông M16');
    expect(dialog.querySelector('input[aria-label="Số lượng Thép hình I300"]')).toBeNull();

    // Save draft while filtered — must include all lines AND preserve the hidden edit (18)
    await act(async () => {
      findButtonByText(dialog, 'Lưu nháp').click();
    });
    expect(purchasePlansService.updateRevision).toHaveBeenCalledWith(
      'KHMH-2026-014',
      10,
      expect.objectContaining({
        lines: expect.arrayContaining([
          expect.objectContaining({ planLineId: 101, quantity: 18 }),
          expect.objectContaining({ planLineId: 102, quantity: 50 }),
        ]),
      }),
    );

    // Clear search -> Thép hình I300 reappears with preserved value 18
    await act(async () => {
      setInputValue(searchInput, '');
    });
    const restoredQtyInput = dialog.querySelector(
      'input[aria-label="Số lượng Thép hình I300"]',
    ) as HTMLInputElement;
    expect(restoredQtyInput.value).toBe('18');
  });

  it('PlanRevisionModal paginates >15 rows, reveals newly added line, and keeps sticky right Xóa column', async () => {
    const manyLines = Array.from({ length: 22 }, (_, i) => ({
      planLineId: 1000 + i,
      lineNo: i + 1,
      lineType: 'material',
      materialCode: `VT-${String(i + 1).padStart(3, '0')}`,
      productName: `Vật tư test ${i + 1}`,
      unit: 'Cái',
      quantity: 10,
      budgetUnitPrice: 100_000,
      budgetAmount: 1_000_000,
      orderedQty: i === 0 ? 4 : 0,
      receivedQty: 0,
      defectQty: 0,
      factoryIssuedQty: 0,
    }));

    const rev = makeRevision({
      status: 'draft',
      lines: manyLines,
      diffLines: [],
    });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PlanRevisionModal, {
            isOpen: true,
            planCode: 'KHMH-2026-014',
            kind: 'plan',
            revision: rev,
            canUpdate: true,
            canSubmit: true,
            canApproveL1: false,
            canApproveL2: false,
            canReject: false,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    // Sticky right Xóa header & cell classes
    const stickyDeleteTh = dialog.querySelector('thead th.sticky.right-0');
    expect(stickyDeleteTh?.textContent?.trim()).toBe('Xóa');
    const stickyDeleteTds = dialog.querySelectorAll('tbody td.sticky.right-0');
    expect(stickyDeleteTds).toHaveLength(15);

    // Row 1 (orderedQty=4) delete disabled, Row 2 (0 execution) delete enabled
    const deleteRow1 = dialog.querySelector(
      'button[aria-label="Xóa dòng Vật tư test 1"]',
    ) as HTMLButtonElement;
    const deleteRow2 = dialog.querySelector(
      'button[aria-label="Xóa dòng Vật tư test 2"]',
    ) as HTMLButtonElement;
    expect(deleteRow1.disabled).toBe(true);
    expect(deleteRow2.disabled).toBe(false);

    // Pagination page 1 -> 15 rows, page 2 -> 7 rows
    expect(dialog.querySelector('.pagination-bar__count')?.textContent?.trim()).toBe('1–15 / 22 dòng');
    const page2Btn = dialog.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement;
    await act(async () => {
      page2Btn.click();
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(7);
    expect(dialog.querySelector('.pagination-bar__count')?.textContent?.trim()).toBe('16–22 / 22 dòng');

    // Filter to narrow list, then click Thêm dòng hàng -> clears search & jumps to last page showing 23rd line
    const searchInput = dialog.querySelector(
      'input[aria-label="Tìm mã vật tư, tên hàng"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, 'VT-001');
    });
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);

    await act(async () => {
      findButtonByText(dialog, 'Thêm dòng hàng').click();
    });
    expect(searchInput.value).toBe('');
    expect(dialog.querySelector('.pagination-bar__count')?.textContent?.trim()).toBe('16–23 / 23 dòng');
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(8);
  });
});
