import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Export, ExportReturn, Import, Transfer } from '../../types';
import { queryKeys } from '../../services/queryKeys';
import { exportsService } from '../../services/exportsService';
import { exportReturnsService } from '../../services/exportReturnsService';
import { importsService } from '../../services/importsService';
import { materialsService } from '../../services/materialsService';
import { projectsService } from '../../services/projectsService';
import { stocktakesService } from '../../services/stocktakesService';
import { transfersService } from '../../services/transfersService';
import { useExportListController } from './export/useExportListController';
import { useMaterialReturnController } from './materialReturn/useMaterialReturnController';
import { useTransferListController } from './transfer/useTransferListController';

const { showToastMock } = vi.hoisted(() => ({
  showToastMock: vi.fn(),
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: showToastMock,
}));

vi.mock('../../auth/AuthProvider', () => ({
  useSession: () => ({
    user: { id: 'usr-tk', username: 'thukho.minh', role: 'storekeeper' },
    permissions: ['wms.exports.view', 'wms.transfers.view', 'wms.exports.approve'],
    refresh: vi.fn(),
  }),
}));

vi.mock('../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
  }),
}));

vi.mock('../../hooks/useIsAdmin', () => ({
  useIsAdmin: () => false,
}));

vi.mock('../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
}));

vi.mock('../../services/exportsService', () => ({
  exportsService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    submit: vi.fn(),
  },
}));

vi.mock('../../services/transfersService', () => ({
  transfersService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    submit: vi.fn(),
  },
}));

vi.mock('../../services/exportReturnsService', () => ({
  exportReturnsService: {
    list: vi.fn(),
    getById: vi.fn(),
    listReturnableExports: vi.fn(),
    getReturnableLines: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
    submit: vi.fn(),
  },
}));

vi.mock('../../services/importsService', () => ({
  importsService: {
    list: vi.fn(),
    getById: vi.fn(),
    approve: vi.fn(),
    unapprove: vi.fn(),
  },
}));

vi.mock('../../services/materialsService', () => ({
  materialsService: { list: vi.fn() },
}));

vi.mock('../../services/projectsService', () => ({
  projectsService: { list: vi.fn(), getInventory: vi.fn() },
}));

vi.mock('../../services/stocktakesService', () => ({
  stocktakesService: { list: vi.fn() },
}));

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 30));
  });
}

describe('Warehouse detail modal live sync', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    showToastMock.mockReset();
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(projectsService.list).mockResolvedValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    });
    vi.mocked(projectsService.getInventory).mockResolvedValue([]);
    vi.mocked(stocktakesService.list).mockResolvedValue([]);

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

  it('closes export detail modal and direct import modal when matching export disappears on refetch', async () => {
    const regularExport: Export = {
      id: 'exp-1',
      voucherCode: 'XK-2026-011',
      date: '25/11/2026',
      soCode: 'PO-2026-041',
      customer: '',
      warehouseId: 'WH-CRM2',
      warehouseName: 'Kho Cầu Rạch Miễu 2',
      project: 'DA-CRM2',
      items: [],
      status: 'pending',
      createdBy: 'Nguyễn Văn A',
      note: '',
      isDirectProcurement: false,
    };
    const directExport: Export = {
      id: 'exp-2',
      voucherCode: 'XK-2026-012',
      date: '25/11/2026',
      soCode: 'PO-2026-042',
      customer: '',
      warehouseId: 'WH-CRM2',
      warehouseName: 'Kho Cầu Rạch Miễu 2',
      project: 'DA-CRM2',
      items: [],
      status: 'pending',
      createdBy: 'Nguyễn Văn A',
      note: '',
      isDirectProcurement: true,
      linkedTicketCode: 'imp-direct-1',
    };
    const linkedDirectImport: Import = {
      id: 'imp-direct-1',
      voucherCode: 'NK-DIRECT-1',
      date: '25/11/2026',
      supplier: 'Thép Hòa Phát',
      referenceCode: 'PO-2026-042',
      totalValue: 0,
      status: 'pending',
      warehouseApproval: 'pending',
      approvedBy: '',
      warehouseKeeper: '',
      items: [],
      createdBy: 'Nguyễn Văn A',
      note: '',
      warehouseId: 'WH-CRM2',
      isDirectProcurement: true,
      project: 'DA-CRM2',
    };

    vi.mocked(exportsService.list).mockResolvedValue([regularExport, directExport]);
    vi.mocked(importsService.getById).mockResolvedValue(linkedDirectImport);

    let ctrl!: ReturnType<typeof useExportListController>;
    function Harness() {
      ctrl = useExportListController();
      return null;
    }

    await act(async () => {
      root.render(
        createElement(QueryClientProvider, { client }, createElement(Harness)),
      );
    });
    await flush();

    // 1. Open regular export detail modal, then drop regularExport from refetch
    await act(async () => {
      await ctrl.openDetail(regularExport);
    });
    expect(ctrl.showDetail).toBe(true);
    expect(ctrl.selected?.id).toBe('exp-1');

    vi.mocked(exportsService.list).mockResolvedValue([directExport]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.exports.all });
    });
    await flush();

    expect(ctrl.showDetail).toBe(false);
    expect(ctrl.selected).toBeNull();
    expect(showToastMock).toHaveBeenCalledWith(
      'warning',
      'Phiếu xuất kho XK-2026-011 đã bị hủy.',
    );
    const exportWarning = String(showToastMock.mock.calls.find(([type]) => type === 'warning')?.[1] ?? '');
    expect(exportWarning).not.toContain('Nguyễn Văn A');
    expect(exportWarning).not.toContain('bởi người khác');

    // 2. Open direct export modal, then drop directExport from refetch
    showToastMock.mockReset();
    await act(async () => {
      await ctrl.openDetail(directExport);
    });
    expect(ctrl.showDirectDetail).toBe(true);
    expect(ctrl.directImport?.id).toBe('imp-direct-1');

    vi.mocked(exportsService.list).mockResolvedValue([]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.exports.all });
    });
    await flush();

    expect(ctrl.showDirectDetail).toBe(false);
    expect(ctrl.directImport).toBeNull();
    expect(showToastMock).toHaveBeenCalledWith(
      'warning',
      'Phiếu nhập kho NK-DIRECT-1 đã bị hủy.',
    );
    const directWarning = String(showToastMock.mock.calls.find(([type]) => type === 'warning')?.[1] ?? '');
    expect(directWarning).not.toContain('Nguyễn Văn A');
    expect(directWarning).not.toContain('bởi người khác');
  });

  it('closes transfer detail modal and shows warning toast when transfer disappears on refetch', async () => {
    const tf: Transfer = {
      id: 'tf-5',
      voucherCode: 'CK-2026-005',
      date: '25/11/2026',
      fromWarehouseId: 'WH-A',
      fromWarehouseName: 'Kho A',
      toWarehouseId: 'WH-B',
      toWarehouseName: 'Kho B',
      items: [],
      status: 'pending',
      createdBy: 'Trần Thủ Kho',
      note: '',
      project: 'DA-1',
    };
    vi.mocked(transfersService.list).mockResolvedValue([tf]);

    let ctrl!: ReturnType<typeof useTransferListController>;
    function Harness() {
      ctrl = useTransferListController();
      return null;
    }

    await act(async () => {
      root.render(
        createElement(QueryClientProvider, { client }, createElement(Harness)),
      );
    });
    await flush();

    act(() => {
      ctrl.openDetail(tf);
    });
    expect(ctrl.showDetail).toBe(true);

    vi.mocked(transfersService.list).mockResolvedValue([]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.transfers.all });
    });
    await flush();

    expect(ctrl.showDetail).toBe(false);
    expect(ctrl.selected).toBeNull();
    expect(showToastMock).toHaveBeenCalledWith(
      'warning',
      'Phiếu điều chuyển CK-2026-005 đã bị hủy.',
    );
    const transferWarning = String(showToastMock.mock.calls.find(([type]) => type === 'warning')?.[1] ?? '');
    expect(transferWarning).not.toContain('Trần Thủ Kho');
    expect(transferWarning).not.toContain('bởi người khác');
  });

  it('closes material return detail modal when return voucher disappears on refetch while preserving initial getById detail', async () => {
    const retList: ExportReturn = {
      id: 'er-2',
      voucherCode: 'HT-2026-002',
      date: '25/11/2026',
      sourceExportId: 'exp-1',
      sourceExportCode: 'XK-2026-011',
      project: 'DA-1',
      items: [],
      status: 'pending',
      createdBy: 'Trần Thủ Kho',
      note: '',
    };
    const retDetail: ExportReturn = {
      ...retList,
      attachments: [
        {
          id: 'att-1',
          kind: 'photo',
          fileName: 'evidence.jpg',
          storageKey: 'k1',
          uploadedAt: '2026-11-25T09:00:00Z',
        },
      ],
    };

    vi.mocked(exportReturnsService.list).mockResolvedValue([retList]);
    vi.mocked(exportReturnsService.getById).mockResolvedValue(retDetail);

    let ctrl!: ReturnType<typeof useMaterialReturnController>;
    function Harness() {
      ctrl = useMaterialReturnController();
      return null;
    }

    await act(async () => {
      root.render(
        createElement(QueryClientProvider, { client }, createElement(Harness)),
      );
    });
    await flush();

    await act(async () => {
      await ctrl.openDetail(retList);
    });
    expect(ctrl.showDetail).toBe(true);
    expect(ctrl.selected?.attachments).toHaveLength(1);

    vi.mocked(exportReturnsService.list).mockResolvedValue([]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.exportReturns.all });
    });
    await flush();

    expect(ctrl.showDetail).toBe(false);
    expect(ctrl.selected).toBeNull();
    expect(showToastMock).toHaveBeenCalledWith(
      'warning',
      'Phiếu hoàn trả HT-2026-002 đã bị hủy.',
    );
    const returnWarning = String(showToastMock.mock.calls.find(([type]) => type === 'warning')?.[1] ?? '');
    expect(returnWarning).not.toContain('Trần Thủ Kho');
    expect(returnWarning).not.toContain('bởi người khác');
  });
});
