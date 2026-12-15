import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchaseOrderRevisionApiDto } from '../../../types/api/purchasingApi';
import { PoRevisionModal } from './PoRevisionModal';
import { PoRevisionsBar } from './PoRevisionsBar';

vi.mock('../../../components/ui/Toast', () => ({ showToast: vi.fn() }));
vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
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

function makeRevision(
  overrides: Partial<PurchaseOrderRevisionApiDto> = {},
): PurchaseOrderRevisionApiDto {
  return {
    id: 1,
    poCode: 'PO-2026-200',
    revisionNumber: 2,
    status: 'draft',
    reason: 'Điều chỉnh số lượng theo thực tế công trường',
    orderDate: '2026-12-05',
    note: 'Giao đợt 2',
    totalAmount: 110_000_000,
    previousTotalAmount: 100_000_000,
    createdByName: 'Nguyễn Minh Quân',
    createdAt: '2026-12-05T08:00:00Z',
    lines: [
      {
        poItemId: 101,
        planLineId: 501,
        materialCode: 'VT-INOX-304',
        sku: 'SKU-304',
        name: 'Tấm Inox 304 dày 3mm',
        spec: '1220x2440',
        unit: 'Tấm',
        ordered: 10,
        received: 4,
        defected: 0,
        acceptedServiceQty: 0,
        poPrice: 5_000_000,
        estPrice: 4_800_000,
        lineAmount: 50_000_000,
        prevOrdered: 8,
        prevPoPrice: 5_000_000,
        prevLineAmount: 40_000_000,
        changeType: 'modified',
      },
      {
        poItemId: 102,
        planLineId: 502,
        materialCode: '   ',
        sku: 'SKU-BULONG-M16',
        name: 'Bu lông M16',
        spec: 'Inox 304',
        unit: 'Bộ',
        ordered: 20,
        received: 0,
        defected: 0,
        acceptedServiceQty: 0,
        poPrice: 3_000_000,
        estPrice: 3_000_000,
        lineAmount: 60_000_000,
        prevOrdered: 20,
        prevPoPrice: 3_000_000,
        prevLineAmount: 60_000_000,
        changeType: 'unchanged',
      },
    ],
    ...overrides,
  };
}

describe('PO Revisions UI', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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

  it('PoRevisionsBar hides when empty and currentRevisionNumber is 1', async () => {
    await act(async () => {
      root.render(
        createElement(PoRevisionsBar, {
          revisions: [],
          currentRevisionNumber: 1,
          onSelectRevision: vi.fn(),
        }),
      );
    });
    expect(container.textContent).toBe('');
  });

  it('PoRevisionsBar renders PHIÊN BẢN PO, pills, status labels, and Đang áp dụng on latest approved', async () => {
    const rev1 = makeRevision({ id: 1, revisionNumber: 1, status: 'superseded' });
    const rev2 = makeRevision({ id: 2, revisionNumber: 2, status: 'approved' });
    const rev3 = makeRevision({ id: 3, revisionNumber: 3, status: 'pending_l1' });
    const onSelect = vi.fn();

    await act(async () => {
      root.render(
        createElement(PoRevisionsBar, {
          revisions: [rev3, rev1, rev2],
          currentRevisionNumber: 2,
          selectedRevisionId: 3,
          onSelectRevision: onSelect,
        }),
      );
    });

    expect(container.textContent).toContain('PHIÊN BẢN PO');
    const pills = [...container.querySelectorAll('button.pur-rev-strip__pill')];
    expect(pills).toHaveLength(3);
    expect(pills[0].textContent).toContain('v1');
    expect(pills[0].textContent).toContain('Đã thay thế');
    expect(pills[1].textContent).toContain('v2');
    expect(pills[1].textContent).toContain('Đã duyệt');
    expect(pills[1].textContent).toContain('Đang áp dụng');
    expect(pills[2].textContent).toContain('v3');
    expect(pills[2].textContent).toContain('Chờ duyệt L1');

    await act(async () => {
      (pills[1] as HTMLButtonElement).click();
    });
    expect(onSelect).toHaveBeenCalledWith(rev2);
  });

  it('PoRevisionModal renders Mã vật tư, diff summary, change badges, and disables delete on received lines', async () => {
    const rev = makeRevision({ status: 'draft' });

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PoRevisionModal, {
            isOpen: true,
            poCode: 'PO-2026-200',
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

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    const text = dialog?.textContent ?? '';
    expect(text).toContain('Điều chỉnh PO PO-2026-200 · v2');
    expect(text).toContain('Tổng trước → Tổng sau');
    expect(text).toContain('100.000.000');
    expect(text).toContain('110.000.000');
    expect(text).toContain('+10.000.000');
    expect(text).toContain('Mã vật tư');
    expect(text).toContain('VT-INOX-304');
    expect(text).toContain('SKU-BULONG-M16');
    expect(text).toContain('Sửa');
    expect(text).toContain('Giữ nguyên');
    expect(text).toContain('Lưu nháp');
    expect(text).toContain('Gửi duyệt');
    expect(text).toContain('Xóa bản nháp');

    const deleteReceivedBtn = document.body.querySelector(
      'button[aria-label="Xóa dòng Tấm Inox 304 dày 3mm"]',
    ) as HTMLButtonElement;
    const deleteFreshBtn = document.body.querySelector(
      'button[aria-label="Xóa dòng Bu lông M16"]',
    ) as HTMLButtonElement;

    expect(deleteReceivedBtn).not.toBeNull();
    expect(deleteReceivedBtn.disabled).toBe(true);
    expect(deleteReceivedBtn.title).toContain('Không thể xóa dòng đã nhập kho');
    expect(deleteFreshBtn).not.toBeNull();
    expect(deleteFreshBtn.disabled).toBe(false);
  });
});
