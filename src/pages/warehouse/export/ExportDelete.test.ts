import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Export } from '../../../types';
import ExportDetailModal from './ExportDetailModal';
import ExportTable from './ExportTable';

const mockHas = vi.fn<(perm: string) => boolean>(() => true);
const mockIsAdmin = vi.fn<() => boolean>(() => false);

vi.mock('../../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: mockHas,
  }),
}));

vi.mock('../../../hooks/useIsAdmin', () => ({
  useIsAdmin: () => mockIsAdmin(),
}));

function makeExport(overrides: Partial<Export> = {}): Export {
  return {
    id: 'exp-1',
    voucherCode: 'XK-2026-001',
    date: '2026-12-18',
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

describe('ExportTable & ExportDetailModal delete actions', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.clearAllMocks();
    mockHas.mockImplementation(() => true);
    mockIsAdmin.mockImplementation(() => false);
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

  it('ExportTable shows "Xóa nháp" for draft and invokes onDelete', async () => {
    const draft = makeExport({ id: 'exp-draft', voucherCode: 'XK-DRAFT-01', status: 'draft' });
    const onDelete = vi.fn();
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportTable, {
          rows: [draft],
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail: vi.fn(),
          onEdit: vi.fn(),
          onDelete,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger?.click();
    });

    const menuItems = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const deleteItem = menuItems.find(btn => btn.textContent?.includes('Xóa nháp'));
    expect(deleteItem).toBeDefined();

    await act(async () => {
      deleteItem?.click();
    });
    expect(onDelete).toHaveBeenCalledWith(draft);
  });

  it('ExportTable shows "Hủy phiếu dự kiến" for pending and invokes onDelete', async () => {
    const pending = makeExport({ id: 'exp-pending', voucherCode: 'XK-PEND-01', status: 'pending' });
    const onDelete = vi.fn();
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportTable, {
          rows: [pending],
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail: vi.fn(),
          onEdit: vi.fn(),
          onDelete,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');
    await act(async () => {
      trigger?.click();
    });

    const menuItems = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const cancelItem = menuItems.find(btn => btn.textContent?.includes('Hủy phiếu dự kiến'));
    expect(cancelItem).toBeDefined();

    await act(async () => {
      cancelItem?.click();
    });
    expect(onDelete).toHaveBeenCalledWith(pending);
  });

  it('ExportTable hides delete actions for approved and direct procurement rows', async () => {
    const approved = makeExport({ id: 'exp-app', voucherCode: 'XK-APP-01', status: 'approved' });
    const directPending = makeExport({
      id: 'exp-dir',
      voucherCode: 'XK-DIR-01',
      status: 'pending',
      isDirectProcurement: true,
    });
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportTable, {
          rows: [approved, directPending],
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail: vi.fn(),
          onEdit: vi.fn(),
          onDelete: vi.fn(),
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    // Only directPending has an action menu ("Duyệt thực tế"); approved has none.
    const triggers = container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="menu"]');
    expect(triggers).toHaveLength(1);

    await act(async () => {
      triggers[0]?.click();
    });

    const menuText = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
      .map(el => el.textContent ?? '')
      .join(' | ');
    expect(menuText).toContain('Duyệt thực tế');
    expect(menuText).not.toContain('Xóa nháp');
    expect(menuText).not.toContain('Hủy phiếu dự kiến');
  });

  it('ExportDetailModal shows "Xóa nháp" for draft and "Hủy phiếu dự kiến" for pending', async () => {
    const draft = makeExport({ id: 'exp-draft', status: 'draft' });
    const pending = makeExport({ id: 'exp-pending', status: 'pending' });
    const onDelete = vi.fn();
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
          onDelete,
        }),
      );
    });

    const draftBtn = Array.from(document.body.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Xóa nháp'),
    );
    expect(draftBtn).toBeDefined();
    await act(async () => {
      draftBtn?.click();
    });
    expect(onDelete).toHaveBeenCalledWith(draft);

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
          onDelete,
        }),
      );
    });

    const pendingBtn = Array.from(document.body.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Hủy phiếu dự kiến'),
    );
    expect(pendingBtn).toBeDefined();
    await act(async () => {
      pendingBtn?.click();
    });
    expect(onDelete).toHaveBeenCalledWith(pending);
  });

  it('ExportDetailModal hides delete button for approved and direct procurement', async () => {
    const approved = makeExport({ id: 'exp-app', status: 'approved' });
    const directPending = makeExport({
      id: 'exp-dir',
      status: 'pending',
      isDirectProcurement: true,
    });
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
            onDelete: vi.fn(),
          }),
        );
      });

      const allBtnsText = Array.from(document.body.querySelectorAll('button'))
        .map(btn => btn.textContent ?? '')
        .join(' | ');
      expect(allBtnsText).not.toContain('Xóa nháp');
      expect(allBtnsText).not.toContain('Hủy phiếu dự kiến');
    }
  });

  it('wms.exports.create only: sees "Xóa nháp" on draft, does NOT see "Hủy phiếu dự kiến" on pending', async () => {
    mockHas.mockImplementation(perm => perm === 'wms.exports.create');
    const draft = makeExport({ id: 'exp-draft', voucherCode: 'XK-DRAFT-02', status: 'draft' });
    const pending = makeExport({ id: 'exp-pending', voucherCode: 'XK-PEND-02', status: 'pending' });
    root = createRoot(container);

    // ExportTable
    await act(async () => {
      root?.render(
        createElement(ExportTable, {
          rows: [draft, pending],
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail: vi.fn(),
          onEdit: vi.fn(),
          onDelete: vi.fn(),
          canDeleteDraft: true,
          canCancelPending: false,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    const triggers = container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="menu"]');
    expect(triggers).toHaveLength(2);

    await act(async () => {
      triggers[0]?.click();
    });
    const draftMenuText = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
      .map(el => el.textContent ?? '')
      .join(' | ');
    expect(draftMenuText).toContain('Xóa nháp');

    await act(async () => {
      triggers[1]?.click();
    });
    const pendingMenuText = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
      .map(el => el.textContent ?? '')
      .join(' | ');
    expect(pendingMenuText).not.toContain('Hủy phiếu dự kiến');

    // ExportDetailModal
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
          onDelete: vi.fn(),
        }),
      );
    });
    const modalDraftBtns = Array.from(document.body.querySelectorAll('button'))
      .map(b => b.textContent ?? '')
      .join(' | ');
    expect(modalDraftBtns).toContain('Xóa nháp');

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
          onDelete: vi.fn(),
        }),
      );
    });
    const modalPendingBtns = Array.from(document.body.querySelectorAll('button'))
      .map(b => b.textContent ?? '')
      .join(' | ');
    expect(modalPendingBtns).not.toContain('Hủy phiếu dự kiến');
  });

  it('wms.exports.cancel_pending only: sees "Hủy phiếu dự kiến" on pending, does NOT see "Xóa nháp" on draft', async () => {
    mockHas.mockImplementation(perm => perm === 'wms.exports.cancel_pending');
    const draft = makeExport({ id: 'exp-draft', voucherCode: 'XK-DRAFT-03', status: 'draft' });
    const pending = makeExport({ id: 'exp-pending', voucherCode: 'XK-PEND-03', status: 'pending' });
    root = createRoot(container);

    // ExportTable
    await act(async () => {
      root?.render(
        createElement(ExportTable, {
          rows: [draft, pending],
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail: vi.fn(),
          onEdit: vi.fn(),
          onDelete: vi.fn(),
          canDeleteDraft: false,
          canCancelPending: true,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    const triggers = container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="menu"]');
    expect(triggers).toHaveLength(2);

    await act(async () => {
      triggers[0]?.click();
    });
    const draftMenuText = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
      .map(el => el.textContent ?? '')
      .join(' | ');
    expect(draftMenuText).not.toContain('Xóa nháp');

    await act(async () => {
      triggers[1]?.click();
    });
    const pendingMenuText = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
      .map(el => el.textContent ?? '')
      .join(' | ');
    expect(pendingMenuText).toContain('Hủy phiếu dự kiến');

    // ExportDetailModal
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
          onDelete: vi.fn(),
        }),
      );
    });
    const modalDraftBtns = Array.from(document.body.querySelectorAll('button'))
      .map(b => b.textContent ?? '')
      .join(' | ');
    expect(modalDraftBtns).not.toContain('Xóa nháp');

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
          onDelete: vi.fn(),
        }),
      );
    });
    const modalPendingBtns = Array.from(document.body.querySelectorAll('button'))
      .map(b => b.textContent ?? '')
      .join(' | ');
    expect(modalPendingBtns).toContain('Hủy phiếu dự kiến');
  });

  it('wms.exports.update only: sees neither delete/cancel button in ExportTable or ExportDetailModal', async () => {
    mockHas.mockImplementation(perm => perm === 'wms.exports.update');
    const draft = makeExport({ id: 'exp-draft', voucherCode: 'XK-DRAFT-04', status: 'draft' });
    const pending = makeExport({ id: 'exp-pending', voucherCode: 'XK-PEND-04', status: 'pending' });
    root = createRoot(container);

    // ExportTable (canDeleteDraft=false, canCancelPending=false)
    await act(async () => {
      root?.render(
        createElement(ExportTable, {
          rows: [draft, pending],
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail: vi.fn(),
          onEdit: vi.fn(),
          onDelete: undefined,
          canDeleteDraft: false,
          canCancelPending: false,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    const triggers = container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="menu"]');
    expect(triggers).toHaveLength(2);

    for (const trigger of Array.from(triggers)) {
      await act(async () => {
        trigger.click();
      });
      const menuText = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
        .map(el => el.textContent ?? '')
        .join(' | ');
      expect(menuText).not.toContain('Xóa nháp');
      expect(menuText).not.toContain('Hủy phiếu dự kiến');
    }

    // ExportDetailModal
    for (const voucher of [draft, pending]) {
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
            onDelete: vi.fn(),
          }),
        );
      });
      const modalBtns = Array.from(document.body.querySelectorAll('button'))
        .map(b => b.textContent ?? '')
        .join(' | ');
      expect(modalBtns).not.toContain('Xóa nháp');
      expect(modalBtns).not.toContain('Hủy phiếu dự kiến');
    }
  });
});
