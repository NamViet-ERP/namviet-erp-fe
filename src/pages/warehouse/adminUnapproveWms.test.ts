import { act, createElement } from 'react';
import type React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '../../auth/AuthProvider';
import { defectsService } from '../../services/defectsService';
import { projectsService } from '../../services/projectsService';
import { materialsService } from '../../services/materialsService';
import { stocktakesService } from '../../services/stocktakesService';
import { supplierContactsService } from '../../services/supplierDirectoryService';
import type { Export, ExportReturn, Import, Stocktake, Transfer } from '../../types';
import type { PurchaseDefectApiDto } from '../../types/api/poDefectApi';
import type { SupplierRow } from './suppliers/SupplierShared';
import ImportDetailModal from './import/ImportDetailModal';
import { getImportDeleteConfirmCopy } from './import/importUtils';
import ExportDetailModal from './export/ExportDetailModal';
import TransferDetailModal from './transfer/TransferDetailModal';
import ExportReturnDetailModal from './materialReturn/ExportReturnDetailModal';
import StocktakeListPage from '../stocktake/StocktakeListPage';
import DefectsPage from './DefectsPage';
import SupplierDetailModal from './suppliers/SupplierDetailModal';

vi.mock('../../auth/AuthProvider', () => ({
  useSession: vi.fn(),
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => {
    const session = useSession() as { permissions?: string[] } | undefined;
    const perms = session?.permissions ?? [];
    return {
      has: (perm: string) => perms.includes(perm),
      hasAny: (list: string[]) => list.some(p => perms.includes(p)),
      hasAll: (list: string[]) => list.every(p => perms.includes(p)),
    };
  },
}));

vi.mock('../../components/auth/PermissionGate', () => ({
  default: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock('../../services/stocktakesService', () => ({
  stocktakesService: {
    list: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../../services/defectsService', () => ({
  defectsService: {
    list: vi.fn(),
    getById: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    cancel: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../../services/projectsService', () => ({
  projectsService: { list: vi.fn() },
}));

vi.mock('../../services/materialsService', () => ({
  materialsService: { list: vi.fn() },
}));

vi.mock('../../services/supplierDirectoryService', () => ({
  supplierContactsService: {
    list: vi.fn().mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 50, totalPages: 1 }),
  },
}));

vi.mock('../../components/suppliers/SupplierAttachmentUploader', () => ({
  default: () => null,
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const adminSession = {
  user: {
    id: 'usr-admin',
    username: 'admin',
    fullName: 'Quản trị hệ thống',
    role: 'admin',
    roleLabel: 'Quản trị viên',
  },
  permissions: ['wms.imports.approve', 'wms.exports.approve', 'wms.defects.approve'],
  refresh: vi.fn(),
};

const nonAdminSession = {
  user: {
    id: 'usr-tk',
    username: 'thukho',
    fullName: 'Thủ kho Minh',
    role: 'storekeeper',
    roleLabel: 'Thủ kho',
  },
  permissions: ['wms.imports.approve', 'wms.exports.approve', 'wms.defects.approve'],
  refresh: vi.fn(),
};

const approvedImport: Import = {
  id: 'imp-1',
  voucherCode: 'NK-2026-011',
  date: '2026-11-25',
  createdAt: '2026-11-25T08:00:00Z',
  supplier: 'Công ty Thép Hòa Phát',
  referenceCode: 'PO-2026-041',
  totalValue: 120_000_000,
  status: 'approved',
  warehouseApproval: 'approved',
  approvedBy: 'Thủ kho Minh',
  approvedAt: '2026-11-25T09:00:00Z',
  warehouseKeeper: 'Thủ kho Minh',
  createdBy: 'Nguyễn Văn Thành',
  note: 'Nhập đợt 1',
  warehouseId: 'WH-1',
  project: 'DA-1',
  items: [{ lineId: 1, productId: 'VT-01', sku: 'VT-01', name: 'Thép hình', qty: 10, unit: 'Cây', unitPrice: 12_000_000 }],
  attachments: [],
};

const approvedExport: Export = {
  id: 'exp-1',
  voucherCode: 'XK-2026-011',
  date: '25/11/2026',
  createdAt: '2026-11-25T08:00:00Z',
  soCode: '',
  customer: '',
  warehouseId: 'WH-1',
  warehouseName: 'Kho DA-1',
  project: 'DA-1',
  status: 'approved',
  createdBy: 'Thủ kho Minh',
  note: 'Xuất công trình',
  items: [{ productId: 'VT-01', sku: 'VT-01', name: 'Thép hình', qty: 5, unit: 'Cây' }],
};

const approvedTransfer: Transfer = {
  id: 'tf-1',
  voucherCode: 'CK-2026-007',
  date: '25/11/2026',
  createdAt: '2026-11-25T08:00:00Z',
  fromWarehouseId: 'WH-1',
  fromWarehouseName: 'Kho DA-1',
  toWarehouseId: 'WH-CENTRAL',
  toWarehouseName: 'Kho trung tâm',
  project: 'DA-1',
  status: 'approved',
  createdBy: 'Nguyễn Hoàng Nam',
  note: 'Hoàn trả kho trung tâm',
  items: [{ productId: 'VT-01', sku: 'VT-01', name: 'Thép hình', qty: 3, unit: 'Cây' }],
};

const approvedReturn: ExportReturn = {
  id: 'ht-1',
  voucherCode: 'HT-2026-003',
  date: '25/11/2026',
  createdAt: '2026-11-25T08:00:00Z',
  sourceExportId: 'exp-1',
  sourceExportCode: 'XK-2026-011',
  project: 'DA-1',
  projectName: 'Dự án 1',
  status: 'approved',
  createdBy: 'Trần Văn Nam',
  note: 'Hoàn trả dư',
  items: [{ productId: 'VT-01', sku: 'VT-01', name: 'Thép hình', qty: 2, unit: 'Cây' }],
};

const approvedStocktake: Stocktake = {
  id: 'st-2',
  voucherCode: 'KK-2026-002',
  date: '20/11/2026',
  createdBy: 'Trần Thị Mai',
  status: 'approved',
  warehouseId: 'DA-1',
  warehouseName: 'Dự án 1',
  condition: 'completed',
  isFrozen: false,
  note: 'Kiểm kê cuối tháng',
  items: [{ productId: 'VT-01', sku: 'VT-01', name: 'Thép hình', systemQty: 10, actualQty: 9, diff: -1 }],
};

const approvedDefect: PurchaseDefectApiDto = {
  id: 1,
  ticketCode: 'HL-2026-005',
  sourceType: 'stock',
  projectCode: 'DA-1',
  status: 'approved',
  createdAt: '2026-11-22T08:00:00Z',
  createdByName: 'Nguyễn Văn An',
  items: [{ id: 11, materialCode: 'VT-01', name: 'Thép hình', quantity: 2, unit: 'Cây' }],
  attachments: [],
} as unknown as PurchaseDefectApiDto;

const approvedSupplier: SupplierRow = {
  id: 101,
  supplierCode: 'NCC-001',
  supplierName: 'Công ty TNHH Thép Hòa Phát',
  maxDebtDays: 30,
  rating: 'B',
  approvalStatus: 'approved',
  isBlacklisted: false,
  purchasedRevenue: 0,
  industryGroups: [],
  contactCount: 0,
  attachments: [],
} as unknown as SupplierRow;

function findVisibleButton(rootEl: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...rootEl.querySelectorAll('button')].find(b => b.textContent?.includes(text));
}

describe('Admin Unapprove UI across WMS (Import, Export, Transfer, ExportReturn, Stocktake, Defect, Supplier)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 24, y: 120, top: 120, left: 24, right: 344, bottom: 160, width: 320, height: 40, toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });

    vi.mocked(projectsService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 200, totalPages: 1 });
    vi.mocked(materialsService.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 500, totalPages: 1 });
    vi.mocked(stocktakesService.list).mockResolvedValue([]);
    vi.mocked(supplierContactsService.list).mockResolvedValue({
      items: [], totalCount: 0, page: 1, pageSize: 50, totalPages: 1,
    } as never);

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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function flush(ms = 40) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
  }

  let renderSeq = 0;
  async function renderNode(node: React.ReactElement) {
    renderSeq += 1;
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client, key: `q-${renderSeq}` },
          createElement(MemoryRouter, null, node),
        ),
      );
    });
    await flush();
  }

  async function assertModalUnapprove(makeNode: () => React.ReactElement, onUnapproveSpy: ReturnType<typeof vi.fn>, expectedArg: unknown) {
    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(makeNode());
    expect(findVisibleButton(document.body, 'Hủy duyệt')).toBeUndefined();

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(makeNode());
    const btn = findVisibleButton(document.body, 'Hủy duyệt');
    expect(btn).toBeTruthy();

    await act(async () => { btn!.click(); });
    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const confirmBtn = findVisibleButton(dialog, 'Xác nhận hủy duyệt');
    expect(confirmBtn).toBeTruthy();

    await act(async () => { confirmBtn!.click(); });
    await flush();
    expect(onUnapproveSpy).toHaveBeenCalledWith(expectedArg);
  }

  it('ImportDetailModal: Admin sees & confirms Hủy duyệt on approved import; non-admin does not', async () => {
    const onUnapprove = vi.fn().mockResolvedValue(undefined);
    await assertModalUnapprove(
      () => createElement(ImportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: approvedImport,
        projectName: () => 'Dự án 1',
        onUnapprove,
      }),
      onUnapprove,
      approvedImport,
    );
  });

  it('ExportDetailModal: Admin sees & confirms Hủy duyệt on normal approved export, hides on directProcurement, and non-admin does not', async () => {
    const onUnapprove = vi.fn().mockResolvedValue(undefined);
    await assertModalUnapprove(
      () => createElement(ExportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: approvedExport,
        isSubmitPending: false,
        isApprovePending: false,
        onSubmit: vi.fn(),
        onApprove: vi.fn(),
        onUnapprove,
      }),
      onUnapprove,
      approvedExport,
    );

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(
      createElement(ExportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: { ...approvedExport, isDirectProcurement: true },
        isSubmitPending: false,
        isApprovePending: false,
        onSubmit: vi.fn(),
        onApprove: vi.fn(),
        onUnapprove,
      }),
    );
    expect(findVisibleButton(document.body, 'Hủy duyệt')).toBeUndefined();
  });

  it('ImportDetailModal & ExportDetailModal: non-admin WITH wms.imports.unapprove / wms.exports.unapprove sees "Hủy duyệt thực tế"', async () => {
    const onImportUnapprove = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useSession).mockReturnValue({
      ...nonAdminSession,
      permissions: ['wms.imports.approve', 'wms.imports.unapprove'],
    } as never);
    await renderNode(
      createElement(ImportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: approvedImport,
        projectName: () => 'Dự án 1',
        onUnapprove: onImportUnapprove,
      }),
    );
    expect(findVisibleButton(document.body, 'Hủy duyệt thực tế')).toBeTruthy();

    const onExportUnapprove = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useSession).mockReturnValue({
      ...nonAdminSession,
      permissions: ['wms.exports.approve', 'wms.exports.unapprove'],
    } as never);
    await renderNode(
      createElement(ExportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: approvedExport,
        isSubmitPending: false,
        isApprovePending: false,
        onSubmit: vi.fn(),
        onApprove: vi.fn(),
        onUnapprove: onExportUnapprove,
      }),
    );
    expect(findVisibleButton(document.body, 'Hủy duyệt thực tế')).toBeTruthy();
  });

  it('TransferDetailModal: Admin sees & confirms Hủy duyệt on approved transfer; non-admin does not', async () => {
    const onUnapprove = vi.fn().mockResolvedValue(undefined);
    await assertModalUnapprove(
      () => createElement(TransferDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: approvedTransfer,
        isSubmitPending: false,
        isApprovePending: false,
        onSubmit: vi.fn(),
        onApprove: vi.fn(),
        onUnapprove,
      }),
      onUnapprove,
      approvedTransfer,
    );
  });

  it('ExportReturnDetailModal: Admin sees & confirms Hủy duyệt on approved return; non-admin does not', async () => {
    const onUnapprove = vi.fn().mockResolvedValue(undefined);
    await assertModalUnapprove(
      () => createElement(ExportReturnDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: approvedReturn,
        isSubmitPending: false,
        isApprovePending: false,
        onSubmit: vi.fn(),
        onApprove: vi.fn(),
        onUnapprove,
        onReload: vi.fn().mockResolvedValue(undefined),
      }),
      onUnapprove,
      approvedReturn,
    );
  });

  it('StocktakeListPage: Admin sees & confirms Hủy duyệt on approved stocktake; non-admin does not', async () => {
    vi.mocked(stocktakesService.list).mockResolvedValue([approvedStocktake]);
    vi.mocked(stocktakesService.unapprove).mockResolvedValue({ ...approvedStocktake, status: 'pending' });

    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(createElement(StocktakeListPage));
    const nonAdminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => { nonAdminTrigger.click(); });
    expect([...document.body.querySelectorAll('[role="menuitem"]')].some(el => el.textContent?.includes('Hủy duyệt'))).toBe(false);

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(createElement(StocktakeListPage));
    const adminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    await act(async () => { adminTrigger.click(); });
    const menuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(el =>
      el.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(menuItem).toBeTruthy();

    await act(async () => { menuItem.click(); });
    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const confirmBtn = findVisibleButton(dialog, 'Xác nhận hủy duyệt');
    await act(async () => { confirmBtn!.click(); });
    await flush();
    expect(stocktakesService.unapprove).toHaveBeenCalledWith('st-2');
  });

  it('DefectsPage: Admin sees & confirms Hủy duyệt on approved defect; non-admin does not', async () => {
    vi.mocked(defectsService.list).mockResolvedValue([approvedDefect]);
    vi.mocked(defectsService.unapprove).mockResolvedValue({ ...approvedDefect, status: 'pending' });

    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(createElement(DefectsPage));
    const nonAdminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]');
    expect(nonAdminTrigger).toBeNull();

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(createElement(DefectsPage));
    const adminTrigger = container.querySelector('tbody button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(adminTrigger).not.toBeNull();
    await act(async () => { adminTrigger.click(); });
    const menuItem = [...document.body.querySelectorAll('[role="menuitem"]')].find(el =>
      el.textContent?.includes('Hủy duyệt'),
    ) as HTMLButtonElement;
    expect(menuItem).toBeTruthy();

    await act(async () => { menuItem.click(); });
    const dialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const confirmBtn = findVisibleButton(dialog, 'Xác nhận hủy duyệt');
    await act(async () => { confirmBtn!.click(); });
    await flush();
    expect(defectsService.unapprove).toHaveBeenCalledWith('HL-2026-005');
  });

  it('SupplierDetailModal: Admin sees & confirms Hủy duyệt on approved supplier; non-admin does not', async () => {
    const onUnapprove = vi.fn().mockResolvedValue(undefined);
    await assertModalUnapprove(
      () => createElement(SupplierDetailModal, {
        viewing: approvedSupplier,
        canApproveSupplier: true,
        openingEdit: false,
        onClose: vi.fn(),
        onOpenBlacklist: vi.fn(),
        onApprove: vi.fn(),
        onUnapprove,
        onReject: vi.fn(),
        onEdit: vi.fn(),
        onAddContact: vi.fn(),
        onAttachmentChanged: vi.fn(),
      }),
      onUnapprove,
      approvedSupplier,
    );
  });

  it('ImportDetailModal: Admin sees & triggers "Hủy phiếu dự kiến" on pending import; non-admin does not', async () => {
    const pendingImport: Import = {
      ...approvedImport,
      id: 'imp-pending-1',
      voucherCode: 'NK-0001',
      status: 'pending',
    };
    const onDeleteDraft = vi.fn();

    vi.mocked(useSession).mockReturnValue(nonAdminSession as never);
    await renderNode(
      createElement(ImportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: pendingImport,
        projectName: () => 'Dự án 1',
        onDeleteDraft,
      }),
    );
    expect(findVisibleButton(document.body, 'Hủy phiếu dự kiến')).toBeUndefined();
    expect(findVisibleButton(document.body, 'Xóa nháp')).toBeUndefined();

    vi.mocked(useSession).mockReturnValue(adminSession as never);
    await renderNode(
      createElement(ImportDetailModal, {
        isOpen: true,
        onClose: vi.fn(),
        selected: pendingImport,
        projectName: () => 'Dự án 1',
        onDeleteDraft,
      }),
    );
    const cancelBtn = findVisibleButton(document.body, 'Hủy phiếu dự kiến');
    expect(cancelBtn).toBeTruthy();
    await act(async () => { cancelBtn!.click(); });
    expect(onDeleteDraft).toHaveBeenCalledWith(pendingImport);

    expect(getImportDeleteConfirmCopy(pendingImport)).toEqual({
      title: 'Hủy phiếu dự kiến',
      confirmLabel: 'Hủy phiếu',
      message: 'Hủy phiếu dự kiến NK-0001? Số lượng khả dụng sẽ được trả lại cho PO.',
    });
    expect(getImportDeleteConfirmCopy({ ...pendingImport, status: 'draft' })).toEqual({
      title: 'Xóa phiếu nhập kho',
      confirmLabel: 'Xóa phiếu',
      message: 'Xóa phiếu nháp NK-0001? Thao tác không hoàn tác.',
    });
  });
});
