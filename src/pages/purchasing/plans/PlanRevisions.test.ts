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
          categoryName: 'Ống thoát nước',
          categoryPath: { danhMuc: 'Vật tư MEP', nhomVatTu: 'Ống uPVC' },
          technicalSpec: 'uPVC PN10 D110x4.2mm',
          generalTechnicalSpec: 'Tiêu chuẩn TCVN 8491-2',
          unit: 'Cây',
          ceilingPrice: 350_000,
        },
        {
          materialCode: 'VT-CAP-GEN',
          materialName: 'Cáp điện XLPE 4x16',
          categoryName: 'Vật tư điện',
          categoryPath: { danhMuc: 'Vật tư điện', nhomVatTu: 'Cáp điện' },
          technicalSpec: null,
          generalTechnicalSpec: 'IEC 60502-1 Cu/XLPE/PVC',
          unit: 'Mét',
          ceilingPrice: 185_000,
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
          description: 'Vận chuyển đường bộ giao tại chân công trình',
          isActive: true,
          referencePrice: 2_500_000,
        },
      ],
    },
  }),
}));

vi.mock('../../../hooks/useSuppliers', () => ({
  useSuppliers: () => ({
    data: {
      items: [
        {
          id: 1,
          supplierCode: 'NCC-HOAPHAT',
          supplierName: 'Công ty CP Thép Hòa Phát',
          isBlacklisted: false,
        },
        {
          id: 2,
          supplierCode: 'NCC-VIETPHAT',
          supplierName: 'Công ty TNHH Vật tư Việt Phát',
          isBlacklisted: false,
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
    expect(text).toContain('Cấp VT phụ: 2');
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

    // Add new line (auto-expands its detail sub-row)
    const addBtn = findButtonByText(dialog, 'Thêm dòng hàng');
    await act(async () => {
      addBtn.click();
    });
    expect(dialog.querySelectorAll('tbody td.sticky.right-0')).toHaveLength(3);
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(4);
    const expandBtns = dialog.querySelectorAll('tbody button[aria-expanded]');
    expect(expandBtns[2]?.getAttribute('aria-expanded')).toBe('true');
  });

  it('PlanRevisionModal accounts for generalIssuedQty in minimum qty floor and locks row deletion when generalIssuedQty > 0', async () => {
    const rev = makeRevision({
      status: 'draft',
      lines: [
        {
          planLineId: 101,
          lineNo: 1,
          lineType: 'material',
          materialCode: 'VT-THEP-I300',
          productName: 'Thép hình I300',
          unit: 'Cây',
          quantity: 15,
          budgetUnitPrice: 5_000_000,
          budgetAmount: 75_000_000,
          orderedQty: 6,
          receivedQty: 4,
          defectQty: 0,
          factoryIssuedQty: 2,
          generalIssuedQty: 3,
        },
        {
          planLineId: 102,
          lineNo: 2,
          lineType: 'material',
          materialCode: 'VT-BULONG-M16',
          productName: 'Bu lông M16',
          unit: 'Bộ',
          quantity: 10,
          budgetUnitPrice: 1_000_000,
          budgetAmount: 10_000_000,
          orderedQty: 0,
          receivedQty: 0,
          defectQty: 0,
          factoryIssuedQty: 0,
          generalIssuedQty: 4,
        },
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
            revision: rev,
            canUpdate: true,
            canSubmit: false,
            canApproveL1: false,
            canApproveL2: false,
            canReject: false,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const text = dialog.textContent ?? '';
    // Line 101: 6 + 2 + 3 = 11
    expect(text).toContain('Đã đặt: 6');
    expect(text).toContain('Cấp VT phụ: 2');
    expect(text).toContain('Cấp Kho tồn: 3');
    expect(text).toContain('Tối thiểu: 11');
    // Line 102: orderedQty=0, generalIssuedQty=4 -> min=4 and deletion locked
    expect(text).toContain('Cấp Kho tồn: 4');
    expect(text).toContain('Tối thiểu: 4');

    const deleteGenOnlyBtn = dialog.querySelector(
      'button[aria-label="Xóa dòng Bu lông M16"]',
    ) as HTMLButtonElement;
    expect(deleteGenOnlyBtn.disabled).toBe(true);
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
    // Sticky right Thao tác header & cell classes
    const stickyActionTh = dialog.querySelector('thead th.sticky.right-0');
    expect(stickyActionTh?.textContent?.trim()).toBe('Thao tác');
    const stickyActionTds = dialog.querySelectorAll('tbody td.sticky.right-0');
    expect(stickyActionTds).toHaveLength(15);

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
    // 8 data rows + 1 auto-expanded detail sub-row for the newly added line
    expect(dialog.querySelectorAll('tbody td.sticky.right-0')).toHaveLength(8);
  });

  it('PlanRevisionModal uses size="full" (md-dialog--full), expands PurchasePlanLineDetailRow 3-card panel, recalculates kgPerUnit total, and saves detail + pricing fields', async () => {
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

    const dialog = document.body.querySelector('.md-dialog--full') as HTMLElement;
    expect(dialog).not.toBeNull();

    // Expand Bu lông M16 detail sub-row
    const expandBtn = dialog.querySelector(
      'button[aria-label="Chi tiết dòng Bu lông M16"]',
    ) as HTMLButtonElement;
    expect(expandBtn.getAttribute('aria-expanded')).toBe('false');
    await act(async () => {
      expandBtn.click();
    });
    expect(expandBtn.getAttribute('aria-expanded')).toBe('true');

    const detailRow = dialog.querySelector('tr.pur-create-plan__detail-row') as HTMLElement;
    expect(detailRow).not.toBeNull();
    const detailText = detailRow.textContent ?? '';
    expect(detailText).toContain('Phân loại dòng');
    expect(detailText).toContain('Hệ');
    expect(detailText).toContain('Danh mục');
    expect(detailText).toContain('Nhóm vật tư');
    expect(detailText).toContain('Quy cách');
    expect(detailText).toContain('Diễn giải');
    expect(detailText).toContain('KG/ĐVT');
    expect(detailText).toContain('Ngày cần hàng');
    expect(detailText).toContain('Ngày giao dự kiến');
    expect(detailText).toContain('Đề xuất mua');
    expect(detailText).toContain('Giá mua thực tế');
    expect(detailText).toContain('NCC được chọn');

    // Edit detail fields including kgPerUnit = 2 (Bu lông M16: 50 * 2 * 1_000_000 = 100_000_000; total = 60M + 100M = 160M)
    await act(async () => {
      setInputValue(
        detailRow.querySelector('input[aria-label="Hệ"]') as HTMLInputElement,
        'Hệ kết cấu thép',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement,
        'Vật tư chính',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement,
        'Phụ kiện liên kết',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement,
        'M16x60 Inox 304',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement,
        'Liên kết bản mã dầm chính',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="KG/ĐVT"]') as HTMLInputElement,
        '2',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Đơn giá đề xuất"]') as HTMLInputElement,
        '950000',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Giá chọn"]') as HTMLInputElement,
        '920000',
      );
      setInputValue(
        detailRow.querySelector('input[aria-label="Lý do chọn"]') as HTMLInputElement,
        'Giá cạnh tranh, giao đúng tiến độ',
      );
    });

    // Commit supplier autocomplete free-text / selection via focus -> input -> blur
    const proposalSupplierInput = detailRow.querySelector(
      'input[aria-label="NCC đề xuất"]',
    ) as HTMLInputElement;
    await act(async () => {
      proposalSupplierInput.focus();
      setInputValue(proposalSupplierInput, 'Công ty CP Thép Hòa Phát');
    });
    await act(async () => {
      proposalSupplierInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    const selectedSupplierInput = detailRow.querySelector(
      'input[aria-label="NCC chọn"]',
    ) as HTMLInputElement;
    await act(async () => {
      selectedSupplierInput.focus();
      setInputValue(selectedSupplierInput, 'Công ty TNHH Vật tư Việt Phát');
    });
    await act(async () => {
      selectedSupplierInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    // Set Ngày cần hàng via HrmDatePicker popover quick input
    const datePickers = detailRow.querySelectorAll('button.hrm-date-picker__trigger');
    await act(async () => {
      (datePickers[0] as HTMLButtonElement).click();
    });
    const quickDateInput = document.body.querySelector(
      'input[aria-label="Nhập ngày theo định dạng dd/MM/yyyy"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(quickDateInput, '20/12/2026');
    });
    await act(async () => {
      findButtonByText(document.body, 'Áp dụng').click();
    });

    expect(dialog.textContent).toContain('160.000.000');

    await act(async () => {
      findButtonByText(dialog, 'Lưu nháp').click();
    });

    expect(purchasePlansService.updateRevision).toHaveBeenCalledWith(
      'KHMH-2026-014',
      10,
      expect.objectContaining({
        lines: expect.arrayContaining([
          expect.objectContaining({
            planLineId: 102,
            systemName: 'Hệ kết cấu thép',
            category: 'Vật tư chính',
            materialGroup: 'Phụ kiện liên kết',
            spec: 'M16x60 Inox 304',
            description: 'Liên kết bản mã dầm chính',
            kgPerUnit: 2,
            requiredDate: '2026-12-20',
            proposalUnitPrice: 950_000,
            proposalAmount: 47_500_000,
            proposalSupplierName: 'Công ty CP Thép Hòa Phát',
            selectedUnitPrice: 920_000,
            selectedAmount: 46_000_000,
            selectedSupplierName: 'Công ty TNHH Vật tư Việt Phát',
            selectionReason: 'Giá cạnh tranh, giao đúng tiến độ',
          }),
        ]),
      }),
    );
  });

  it('PlanRevisionModal expands PurchasePlanLineDetailRow in read-only diff mode', async () => {
    const baseRev = makeRevision({ status: 'approved' });
    const rev = makeRevision({
      status: 'approved',
      lines: [
        {
          ...baseRev.lines[0],
          systemName: 'Hệ điện nhẹ',
          category: 'Vật tư điện nhẹ',
          materialGroup: 'Cáp tín hiệu',
          spec: 'CAT6 UTP',
          description: 'Kéo trục chính tầng 1-5',
          kgPerUnit: 1.5,
          requiredDate: '2026-12-25',
          expectedDeliveryDate: '2026-12-28',
          proposalUnitPrice: 4_800_000,
          proposalAmount: 57_600_000,
          proposalSupplierName: 'Công ty CP Thép Hòa Phát',
          selectedUnitPrice: 4_750_000,
          selectedAmount: 57_000_000,
          selectedSupplierName: 'Công ty TNHH Vật tư Việt Phát',
          selectionReason: 'Đạt chứng chỉ CO/CQ',
        },
        baseRev.lines[1],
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
            revision: rev,
            canUpdate: false,
            canSubmit: false,
            canApproveL1: false,
            canApproveL2: false,
            canReject: false,
            onClose: vi.fn(),
          }),
        ),
      );
    });

    const dialog = document.body.querySelector('.md-dialog--full') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector('thead th.sticky.right-0')?.textContent?.trim()).toBe('Chi tiết');

    const expandBtn = dialog.querySelector(
      'button[aria-label="Chi tiết dòng Thép hình I300"]',
    ) as HTMLButtonElement;
    expect(expandBtn.getAttribute('aria-expanded')).toBe('false');

    await act(async () => {
      expandBtn.click();
    });
    expect(expandBtn.getAttribute('aria-expanded')).toBe('true');

    const detailRow = dialog.querySelector('tr.pur-create-plan__detail-row') as HTMLElement;
    expect(detailRow).not.toBeNull();
    const detailText = detailRow.textContent ?? '';
    expect(detailText).toContain('Phân loại dòng');
    expect(detailText).toContain('Vật tư kho');
    expect(detailText).toContain('Đề xuất mua');
    expect(detailText).toContain('Giá mua thực tế');
    expect(detailText).toContain('NCC được chọn');
    expect(detailText).toContain('25/12/2026');
    expect(detailText).toContain('28/12/2026');
    expect((detailRow.querySelector('input[aria-label="Hệ"]') as HTMLInputElement).value).toBe('Hệ điện nhẹ');
    expect((detailRow.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('Vật tư điện nhẹ');
    expect((detailRow.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('Cáp tín hiệu');
    expect((detailRow.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('CAT6 UTP');
    expect((detailRow.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('Kéo trục chính tầng 1-5');
    expect((detailRow.querySelector('input[aria-label="KG/ĐVT"]') as HTMLInputElement).value).toBe('1.5');
    expect((detailRow.querySelector('input[aria-label="Lý do chọn"]') as HTMLInputElement).value).toBe('Đạt chứng chỉ CO/CQ');
    expect([...detailRow.querySelectorAll('input')].every(el => el.disabled)).toBe(true);
  });

  it('PlanRevisionModal auto-fills category, spec, and description from catalog for both KHMH and MHPS revisions', async () => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 24,
      y: 120,
      top: 120,
      left: 24,
      right: 344,
      bottom: 160,
      width: 320,
      height: 40,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });

    const rev = makeRevision({ status: 'draft' });
    vi.mocked(purchasePlansService.updateRevision).mockResolvedValue(rev);

    // 1. KHMH revision (kind='plan'): add line (auto-expands), select material VT-ONG-D110 -> auto-fills category & spec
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

    const dialog1 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await act(async () => {
      findButtonByText(dialog1, 'Thêm dòng hàng').click();
    });

    const rows1 = [...dialog1.querySelectorAll('tbody tr:not(.pur-create-plan__detail-row)')];
    const addedInput = rows1[2].querySelector('input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      addedInput.focus();
      setInputValue(addedInput, 'VT-ONG-D110');
    });
    const matOpt = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-ONG-D110'),
    ) as HTMLElement;
    expect(matOpt).toBeTruthy();
    await act(async () => {
      matOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    const detailRow1 = dialog1.querySelector('tr.pur-create-plan__detail-row') as HTMLElement;
    expect((detailRow1.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('Vật tư MEP');
    expect((detailRow1.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('Ống uPVC');
    expect((detailRow1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('uPVC PN10 D110x4.2mm');
    expect((detailRow1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('Tiêu chuẩn TCVN 8491-2');

    // Re-selecting same material preserves manual edits while filling blank fields from catalog
    await act(async () => {
      setInputValue(detailRow1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement, '');
      setInputValue(detailRow1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement, 'Ống trục đứng');
      addedInput.focus();
    });
    const sameMatOpt = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-ONG-D110'),
    ) as HTMLElement;
    await act(async () => {
      sameMatOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect((detailRow1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('uPVC PN10 D110x4.2mm');
    expect((detailRow1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('Ống trục đứng');

    // Clear input -> clears category, materialGroup, spec, description cleanly
    await act(async () => {
      setInputValue(addedInput, '');
    });
    expect((detailRow1.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('');
    expect((detailRow1.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('');
    expect((detailRow1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((detailRow1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('');

    // Select material with only generalTechnicalSpec -> spec = '' (null), description = generalTechnicalSpec
    await act(async () => {
      addedInput.focus();
      setInputValue(addedInput, 'VT-CAP-GEN');
    });
    const genMatOpt = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('VT-CAP-GEN'),
    ) as HTMLElement;
    expect(genMatOpt).toBeTruthy();
    await act(async () => {
      genMatOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect((detailRow1.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('Vật tư điện');
    expect((detailRow1.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('Cáp điện');
    expect((detailRow1.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((detailRow1.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('IEC 60502-1 Cu/XLPE/PVC');

    await act(async () => {
      findButtonByText(dialog1, 'Lưu nháp').click();
    });
    expect(purchasePlansService.updateRevision).toHaveBeenCalledWith(
      'KHMH-2026-014',
      10,
      expect.objectContaining({
        lines: expect.arrayContaining([
          expect.objectContaining({
            materialCode: 'VT-CAP-GEN',
            category: 'Vật tư điện',
            materialGroup: 'Cáp điện',
            spec: null,
            description: 'IEC 60502-1 Cu/XLPE/PVC',
          }),
        ]),
      }),
    );

    // 2. MHPS revision (kind='adhoc'): switch line to service DV-VANCHUYEN -> clears material category/materialGroup/spec & fills description
    const adhocRev = makeRevision({
      id: 20,
      planCode: 'MHPS-2026-009',
      status: 'draft',
    });
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PlanRevisionModal, {
            isOpen: true,
            planCode: 'MHPS-2026-009',
            kind: 'adhoc',
            revision: adhocRev,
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

    const dialog2 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const expandFreshBtn = dialog2.querySelector(
      'button[aria-label="Chi tiết dòng Bu lông M16"]',
    ) as HTMLButtonElement;
    await act(async () => {
      expandFreshBtn.click();
    });
    const detailRow2 = dialog2.querySelector('tr.pur-create-plan__detail-row') as HTMLElement;
    await act(async () => {
      setInputValue(
        detailRow2.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement,
        'Danh mục cũ',
      );
      setInputValue(
        detailRow2.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement,
        'Nhóm cũ',
      );
      setInputValue(
        detailRow2.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement,
        'Quy cách cũ',
      );
    });

    const rows2 = [...dialog2.querySelectorAll('tbody tr:not(.pur-create-plan__detail-row)')];
    const freshInput = rows2[1].querySelector('input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      freshInput.focus();
      setInputValue(freshInput, 'DV-VANCHUYEN');
    });
    const svcOpt = [...document.body.querySelectorAll('[role="option"]')].find(
      el => el.textContent?.includes('DV-VANCHUYEN'),
    ) as HTMLElement;
    expect(svcOpt).toBeTruthy();
    await act(async () => {
      svcOpt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });

    expect((detailRow2.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('');
    expect((detailRow2.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('');
    expect((detailRow2.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((detailRow2.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe(
      'Vận chuyển đường bộ giao tại chân công trình',
    );

    await act(async () => {
      findButtonByText(dialog2, 'Lưu nháp').click();
    });
    expect(purchasePlansService.updateRevision).toHaveBeenCalledWith(
      'MHPS-2026-009',
      20,
      expect.objectContaining({
        lines: expect.arrayContaining([
          expect.objectContaining({
            planLineId: 102,
            materialCode: 'DV-VANCHUYEN',
            lineType: 'service',
            category: null,
            materialGroup: null,
            spec: null,
            description: 'Vận chuyển đường bộ giao tại chân công trình',
          }),
        ]),
      }),
    );

    // Clear on MHPS revision -> clears category, materialGroup, spec, description cleanly
    await act(async () => {
      setInputValue(freshInput, '');
    });
    expect((detailRow2.querySelector('input[aria-label="Danh mục"]') as HTMLInputElement).value).toBe('');
    expect((detailRow2.querySelector('input[aria-label="Nhóm vật tư"]') as HTMLInputElement).value).toBe('');
    expect((detailRow2.querySelector('input[aria-label="Quy cách"]') as HTMLInputElement).value).toBe('');
    expect((detailRow2.querySelector('input[aria-label="Diễn giải"]') as HTMLInputElement).value).toBe('');

    vi.restoreAllMocks();
  });
});
