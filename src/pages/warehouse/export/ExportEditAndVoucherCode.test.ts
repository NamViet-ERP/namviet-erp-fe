import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Export } from '../../../types';
import type { WarehouseProjectApiDto } from '../../../types/wms';
import { getExportFormFieldErrors } from '../../../lib/wms/exportFormSchema';
import ExportCreateModal from './ExportCreateModal';
import ExportDetailModal from './ExportDetailModal';

let mockCanUpdate = true;
let mockIsAdmin = false;

vi.mock('../../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) => (perm === 'wms.exports.update' ? mockCanUpdate : true),
  }),
}));

vi.mock('../../../hooks/useIsAdmin', () => ({
  useIsAdmin: () => mockIsAdmin,
}));

function makeExport(overrides: Partial<Export> = {}): Export {
  return {
    id: 'exp-1',
    voucherCode: 'XK-2026-001',
    date: '2026-12-24',
    soCode: '',
    customer: '',
    project: 'DA-2026-001',
    projectName: 'Dự án Cao tốc Bắc Nam',
    warehouseId: 'wh-1',
    warehouseName: 'Kho Dự án',
    status: 'draft',
    isDirectProcurement: false,
    createdBy: 'thukho.minh',
    note: '',
    items: [
      {
        productId: 'VT-01',
        sku: 'VT-01',
        name: 'Thép hình H300',
        qty: 5,
        unit: 'Cây',
      },
    ],
    ...overrides,
  };
}

const sampleProjects: WarehouseProjectApiDto[] = [
  {
    projectCode: 'DA-2026-001',
    projectName: 'Dự án Cao tốc Bắc Nam',
    projectType: 'EPC',
    pmId: 'pm-1',
    pmName: 'Nguyễn Văn An',
    startDate: '2026-01-10T00:00:00Z',
    endDate: null,
    materialBudget: 1_000_000_000,
    status: 'Active',
    clientName: 'Ban QLDA',
    scMembers: null,
    stockActualQty: 10,
    stockPlannedQty: 0,
    stockReservedQty: 0,
    stockMaterialCount: 1,
    approvedImportValue: 0,
    materialBudgetRemaining: 1_000_000_000,
    warehouseKeepers: [],
    stage: null,
  },
];

describe('ExportDetailModal Sửa phiếu & ExportCreateModal Mã chứng từ', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockCanUpdate = true;
    mockIsAdmin = false;
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.clearAllMocks();
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  it('ExportDetailModal renders Sửa phiếu for draft & pending and invokes onEdit', async () => {
    const draft = makeExport({ id: 'exp-draft', status: 'draft' });
    const pending = makeExport({ id: 'exp-pending', status: 'pending' });
    const onEdit = vi.fn();
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: draft,
          isSubmitPending: false,
          isApprovePending: false,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
          onEdit,
        }),
      );
    });

    const draftEditBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Sửa phiếu'),
    );
    expect(draftEditBtn).toBeDefined();
    await act(async () => {
      draftEditBtn?.click();
    });
    expect(onEdit).toHaveBeenCalledWith(draft);

    await act(async () => {
      root?.render(
        createElement(ExportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pending,
          isSubmitPending: false,
          isApprovePending: false,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
          onEdit,
        }),
      );
    });

    const pendingEditBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Sửa phiếu'),
    );
    expect(pendingEditBtn).toBeDefined();
    await act(async () => {
      pendingEditBtn?.click();
    });
    expect(onEdit).toHaveBeenCalledWith(pending);
  });

  it('ExportDetailModal hides Sửa phiếu for approved, direct procurement, or missing update permission', async () => {
    const approved = makeExport({ id: 'exp-app', status: 'approved' });
    const directPending = makeExport({
      id: 'exp-dir',
      status: 'pending',
      isDirectProcurement: true,
    });
    const draft = makeExport({ id: 'exp-draft', status: 'draft' });
    root = createRoot(container);

    for (const voucher of [approved, directPending]) {
      await act(async () => {
        root?.render(
          createElement(ExportDetailModal, {
            isOpen: true,
            onClose: vi.fn(),
            selected: voucher,
            isSubmitPending: false,
            isApprovePending: false,
            onSubmit: vi.fn(),
            onApprove: vi.fn(),
            onEdit: vi.fn(),
          }),
        );
      });
      const editBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
        b.textContent?.includes('Sửa phiếu'),
      );
      expect(editBtn).toBeUndefined();
    }

    mockCanUpdate = false;
    mockIsAdmin = false;
    await act(async () => {
      root?.render(
        createElement(ExportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: draft,
          isSubmitPending: false,
          isApprovePending: false,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
          onEdit: vi.fn(),
        }),
      );
    });
    const noPermBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Sửa phiếu'),
    );
    expect(noPermBtn).toBeUndefined();

    // Admin sees Sửa phiếu even if has('wms.exports.update') returns false
    mockIsAdmin = true;
    await act(async () => {
      root?.render(
        createElement(ExportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: draft,
          isSubmitPending: false,
          isApprovePending: false,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
          onEdit: vi.fn(),
        }),
      );
    });
    const adminBtn = Array.from(document.body.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Sửa phiếu'),
    );
    expect(adminBtn).toBeDefined();
  });

  it('ExportCreateModal renders editable Mã chứng từ when creating and disabled when editing', async () => {
    const onVoucherCodeChange = vi.fn();
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          stockMaterials: [],
          projectInventory: [],
          projectCode: 'DA-2026-001',
          onProjectCodeChange: vi.fn(),
          voucherCode: 'XK61042',
          onVoucherCodeChange,
          note: '',
          onNoteChange: vi.fn(),
          items: [{ materialCode: '', qty: '' }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          materialUnit: () => 'Cây',
        }),
      );
    });

    const createInput = document.body.querySelector<HTMLInputElement>(
      'input[placeholder="Để trống để hệ thống tự sinh (VD: XK-0001)"]',
    );
    expect(createInput).not.toBeNull();
    expect(createInput?.disabled).toBe(false);
    expect(createInput?.value).toBe('XK61042');

    await act(async () => {
      root?.render(
        createElement(ExportCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          stockMaterials: [],
          projectInventory: [],
          projectCode: 'DA-2026-001',
          onProjectCodeChange: vi.fn(),
          voucherCode: 'XK-2026-099',
          onVoucherCodeChange,
          note: '',
          onNoteChange: vi.fn(),
          items: [{ materialCode: '', qty: '' }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          editVoucher: { code: 'XK-2026-099' },
          materialUnit: () => 'Cây',
        }),
      );
    });

    const editInput = document.body.querySelector<HTMLInputElement>('input[value="XK-2026-099"]');
    expect(editInput).not.toBeNull();
    expect(editInput?.disabled).toBe(true);
    expect(editInput?.readOnly).toBe(true);
    expect(document.body.textContent).toContain('Không thể đổi mã chứng từ sau khi đã tạo.');
  });

  it('getExportFormFieldErrors validates voucherCode format and length while allowing empty and XK61042', () => {
    const validItems = [{ materialCode: 'VT-01', qty: '2' }];

    expect(getExportFormFieldErrors('DA-2026-001', validItems, false, undefined, '').voucherCode).toBeUndefined();
    expect(getExportFormFieldErrors('DA-2026-001', validItems, false, undefined, 'XK61042').voucherCode).toBeUndefined();
    expect(getExportFormFieldErrors('DA-2026-001', validItems, false, undefined, 'XK_2026.01-A').voucherCode).toBeUndefined();

    expect(getExportFormFieldErrors('DA-2026-001', validItems, false, undefined, 'XK 01').voucherCode).toBe(
      'Mã chứng từ chỉ gồm chữ, số và -, _, . (không chứa khoảng trắng)',
    );
    expect(getExportFormFieldErrors('DA-2026-001', validItems, false, undefined, 'XK/01').voucherCode).toBe(
      'Mã chứng từ chỉ gồm chữ, số và -, _, . (không chứa khoảng trắng)',
    );
    expect(getExportFormFieldErrors('DA-2026-001', validItems, false, undefined, 'A'.repeat(51)).voucherCode).toBe(
      'Mã chứng từ tối đa 50 ký tự',
    );
  });
});
