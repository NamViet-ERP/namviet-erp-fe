import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Import } from '../../../types';

const { relatedImportsRef } = vi.hoisted(() => ({
  relatedImportsRef: { current: [] as Import[] },
}));

vi.mock('../../../components/auth/PermissionGate', () => ({
  default: () => null,
}));

vi.mock('../../warehouse/import/ImportCreateModal', () => ({
  default: () => null,
}));

vi.mock('../../warehouse/import/ImportDetailModal', () => ({
  default: () => null,
}));

vi.mock('./usePoStockInFlow', () => ({
  usePoStockInFlow: () => ({
    relatedImports: relatedImportsRef.current,
    importsLoading: false,
    canPlaceImport: true,
    placeImportBlockedReason: '',
    canViewPrices: false,
    canUpdate: false,
    poPreviewQuery: { isError: false, isFetching: false, data: undefined, refetch: vi.fn() },
    deleteTarget: null,
    setDeleteTarget: vi.fn(),
    showCreate: false,
    setShowCreate: vi.fn(),
    showDetail: false,
    setShowDetail: vi.fn(),
    selected: null,
    editing: null,
    items: [],
    setItems: vi.fn(),
    createErrors: {},
    setCreateErrors: vi.fn(),
    isPending: false,
    isEvidencePending: false,
    projects: [],
    suppliers: [],
    materials: [],
    projectCode: '',
    frozenByProjectCode: new Set<string>(),
    defaultSupplier: '',
    setDefaultSupplier: vi.fn(),
    referenceCode: 'PO-2026-088',
    setReferenceCode: vi.fn(),
    note: '',
    setNote: vi.fn(),
    formGrandTotal: 0,
    materialUnit: () => 'Cái',
    poOptions: [],
    selectedPoCode: 'PO-2026-088',
    issueFromGeneralWarehouse: false,
    setIssueFromGeneralWarehouse: vi.fn(),
    getQtyCap: () => 0,
    projectName: (c?: string) => c ?? '—',
    openCreate: vi.fn(),
    openDetail: vi.fn(),
    openEdit: vi.fn(),
    resetForm: vi.fn(),
    handleCreate: vi.fn(),
    handleUpdate: vi.fn(),
    handleDeleteConfirmed: vi.fn(),
    handleUploadAttachment: vi.fn(),
    handleDeleteAttachment: vi.fn(),
    handleDownloadAttachment: vi.fn(),
  }),
}));

import { PoRelatedImportsSection } from './PoRelatedImportsSection';

function buildImport(overrides: Partial<Import>): Import {
  return {
    id: 'imp-1',
    voucherCode: 'NK-2026-001',
    date: '2026-12-18',
    createdAt: '2026-12-18T08:00:00.000Z',
    supplier: 'Công ty TNHH Thép Miền Nam',
    referenceCode: 'PO-2026-088',
    totalValue: 10_000_000,
    status: 'approved',
    warehouseApproval: 'approved',
    approvedBy: 'Trần Minh Quang',
    approvedAt: '2026-12-18T09:00:00.000Z',
    warehouseKeeper: 'Trần Minh Quang',
    createdBy: 'Nguyễn Văn Thành',
    note: '',
    warehouseId: 'WH-1',
    project: 'DA-01',
    items: [],
    ...overrides,
  };
}

describe('PoRelatedImportsSection', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  it('renders shortage and defect badges separately without merging them', async () => {
    relatedImportsRef.current = [
      buildImport({
        id: 'imp-shortage-only',
        voucherCode: 'NK-2026-001',
        shortageReport: 'Thiếu 5 cây thép H300 do xe chở thiếu',
        items: [
          {
            lineId: 1,
            productId: 'VT-01',
            sku: 'VT-01',
            name: 'Thép H300',
            qty: 95,
            plannedQty: 100,
            acceptedQty: 95,
            shortageQty: 5,
            defectQty: 0,
            unit: 'Cây',
            unitPrice: 100_000,
          },
        ],
      }),
      buildImport({
        id: 'imp-defect-only',
        voucherCode: 'NK-2026-002',
        linkedDefectTicketCode: 'PL-2026-009',
        items: [
          {
            lineId: 2,
            productId: 'VT-02',
            sku: 'VT-02',
            name: 'Van bi DN50',
            qty: 17,
            plannedQty: 20,
            acceptedQty: 17,
            shortageQty: 0,
            defectQty: 3,
            unit: 'Cái',
            unitPrice: 200_000,
          },
        ],
      }),
      buildImport({
        id: 'imp-both',
        voucherCode: 'NK-2026-003',
        shortageReport: 'Giao thiếu 2 bộ',
        linkedDefectTicketCode: 'PL-2026-010',
        items: [
          {
            lineId: 3,
            productId: 'VT-03',
            sku: 'VT-03',
            name: 'Bơm tăng áp',
            qty: 6,
            plannedQty: 10,
            acceptedQty: 6,
            shortageQty: 2,
            defectQty: 2,
            unit: 'Bộ',
            unitPrice: 500_000,
          },
        ],
      }),
    ];

    await act(async () => {
      root.render(
        createElement(PoRelatedImportsSection, {
          poCode: 'PO-2026-088',
          order: undefined,
        }),
      );
    });

    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(3);

    // Row 1: shortage only
    const row1Shortage = rows[0].querySelector('[data-testid="po-import-shortage"]');
    const row1Defect = rows[0].querySelector('[data-testid="po-import-defect"]');
    expect(row1Shortage).not.toBeNull();
    expect(row1Shortage?.textContent).toContain('Thiếu 5');
    expect(row1Shortage?.textContent).toContain('Thiếu 5 cây thép H300 do xe chở thiếu');
    expect(row1Defect).toBeNull();

    // Row 2: defect only
    const row2Shortage = rows[1].querySelector('[data-testid="po-import-shortage"]');
    const row2Defect = rows[1].querySelector('[data-testid="po-import-defect"]');
    expect(row2Shortage).toBeNull();
    expect(row2Defect).not.toBeNull();
    expect(row2Defect?.textContent).toContain('Hàng lỗi 3');
    expect(row2Defect?.textContent).toContain('PL-2026-009');

    // Row 3: both rendered independently in separate blocks + creator name & approver avatar shown
    expect(rows[0].textContent).toContain('Nguyễn Văn Thành');
    expect(rows[0].querySelector('.nv-approval-actor__avatar')?.textContent).toBe('TQ');
    const row3Shortage = rows[2].querySelector('[data-testid="po-import-shortage"]');
    const row3Defect = rows[2].querySelector('[data-testid="po-import-defect"]');
    expect(row3Shortage).not.toBeNull();
    expect(row3Defect).not.toBeNull();
    expect(row3Shortage?.textContent).toContain('Thiếu 2');
    expect(row3Shortage?.textContent).not.toContain('Hàng lỗi');
    expect(row3Defect?.textContent).toContain('Hàng lỗi 2');
    expect(row3Defect?.textContent).toContain('PL-2026-010');
    expect(row3Defect?.textContent).not.toContain('Thiếu');
  });

  it('displays creator name and linked voucher subtitle in exact order inside VoucherCodeCell on direct dispatch rows', async () => {
    relatedImportsRef.current = [
      buildImport({
        id: 'imp-direct-1',
        voucherCode: 'NK-2026-099',
        linkedTicketCode: 'XK-2026-099',
        isDirectProcurement: true,
        createdBy: 'Lê Thị Thu Hà',
      }),
    ];

    await act(async () => {
      root.render(
        createElement(PoRelatedImportsSection, {
          poCode: 'PO-2026-088',
          order: undefined,
          directDispatch: true,
        }),
      );
    });

    const row = container.querySelector('tbody tr');
    expect(row).not.toBeNull();
    const codeCell = row?.querySelector('td:first-child .nv-code-cell');
    expect(codeCell).not.toBeNull();
    expect(codeCell?.querySelector('.nv-approval-actor__avatar')).toBeNull();
    const cellText = codeCell?.textContent ?? '';
    expect(cellText).toContain('XK-2026-099');
    expect(cellText).toContain('Nhận hàng NK-2026-099');
    expect(cellText).toContain('Lê Thị Thu Hà');
    expect(cellText.indexOf('Nhận hàng NK-2026-099')).toBeGreaterThan(cellText.indexOf('XK-2026-099'));
    expect(cellText.indexOf('Lê Thị Thu Hà')).toBeGreaterThan(cellText.indexOf('Nhận hàng NK-2026-099'));
  });
});
