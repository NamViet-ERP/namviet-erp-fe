import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../lib/apiClient';
import { materialsService } from '../../../services/materialsService';
import { projectsService } from '../../../services/projectsService';
import { stocktakesService } from '../../../services/stocktakesService';
import { transfersService } from '../../../services/transfersService';
import type { WarehouseProjectApiDto } from '../../../types/wms';
import TransferCreateModal from './TransferCreateModal';
import { useTransferListController } from './useTransferListController';
import { emptyQtyPhaseLine } from '../voucher/voucherFormTypes';

vi.mock('../../../services/transfersService', () => ({
  transfersService: {
    list: vi.fn(),
  },
}));

vi.mock('../../../services/materialsService', () => ({
  materialsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../../services/projectsService', () => ({
  projectsService: {
    list: vi.fn(),
    getInventory: vi.fn(),
  },
}));

vi.mock('../../../services/stocktakesService', () => ({
  stocktakesService: {
    list: vi.fn(),
  },
}));

vi.mock('../../../hooks/useFactoryPurchasing', () => ({
  useFactoryStock: () => ({ data: [] }),
  useFactoryProjectPlanLines: () => ({ data: [], isLoading: false }),
}));

vi.mock('../../../lib/wms/priceVisibility', () => ({
  useCanViewWmsPrices: () => true,
}));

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

async function flushQueries() {
  for (let i = 0; i < 4; i += 1) {
    await new Promise(resolve => setTimeout(resolve, 0));
  }
}

describe('TransferCreateModal & useTransferListController', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.clearAllMocks();
    vi.mocked(transfersService.list).mockResolvedValue([]);
    vi.mocked(projectsService.list).mockResolvedValue({
      items: sampleProjects,
      totalCount: 1,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    });
    vi.mocked(stocktakesService.list).mockResolvedValue([]);
    vi.mocked(materialsService.list).mockResolvedValue({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    });
    vi.mocked(projectsService.getInventory).mockResolvedValue([]);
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

  it('renders inline inventoryLoadError alert above CHI TIẾT VẬT TƯ table when provided', async () => {
    const errorMsg = 'Không có quyền tải danh mục vật tư hoặc tồn kho dự án (403). Vui lòng kiểm tra phân quyền.';
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(TransferCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          targetProjects: sampleProjects,
          stockMaterials: [],
          projectInventory: [],
          transferMode: 'return',
          onTransferModeChange: vi.fn(),
          projectCode: 'DA-2026-001',
          onProjectCodeChange: vi.fn(),
          toProjectCode: '',
          onToProjectCodeChange: vi.fn(),
          note: '',
          onNoteChange: vi.fn(),
          items: [{ ...emptyQtyPhaseLine }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          materialUnit: () => 'Cái',
          inventoryLoadError: errorMsg,
        }),
      );
    });

    const alertEl = document.body.querySelector('[role="alert"]');
    expect(alertEl).not.toBeNull();
    expect(alertEl?.textContent).toContain(errorMsg);
  });

  it('does not render inventoryLoadError alert when inventoryLoadError is null', async () => {
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(TransferCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          targetProjects: sampleProjects,
          stockMaterials: [],
          projectInventory: [],
          transferMode: 'return',
          onTransferModeChange: vi.fn(),
          projectCode: 'DA-2026-001',
          onProjectCodeChange: vi.fn(),
          toProjectCode: '',
          onToProjectCodeChange: vi.fn(),
          note: '',
          onNoteChange: vi.fn(),
          items: [{ ...emptyQtyPhaseLine }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          materialUnit: () => 'Cái',
          inventoryLoadError: null,
        }),
      );
    });

    expect(document.body.querySelector('[role="alert"]')).toBeNull();
  });

  it('loads all materials with { all: true } and sets inventoryLoadError to null on success', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const vmRef: { current: ReturnType<typeof useTransferListController> | null } = { current: null };

    function Harness() {
      vmRef.current = useTransferListController('DA-2026-001');
      return null;
    }

    root = createRoot(container);
    await act(async () => {
      root?.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(Harness),
        ),
      );
    });
    await act(async () => {
      await flushQueries();
    });

    expect(materialsService.list).toHaveBeenCalledWith({ all: true });
    expect(vmRef.current?.inventoryLoadError).toBeNull();
  });

  it('returns 403 Vietnamese permission message when materialsService.list fails with 403', async () => {
    vi.mocked(materialsService.list).mockRejectedValueOnce(new ApiError('Forbidden', 403));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const vmRef: { current: ReturnType<typeof useTransferListController> | null } = { current: null };

    function Harness() {
      vmRef.current = useTransferListController();
      return null;
    }

    root = createRoot(container);
    await act(async () => {
      root?.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(Harness),
        ),
      );
    });
    await act(async () => {
      await flushQueries();
    });

    expect(vmRef.current?.inventoryLoadError).toBe(
      'Không có quyền tải danh mục vật tư hoặc tồn kho dự án (403). Vui lòng kiểm tra phân quyền.',
    );
  });

  it('returns extracted error message when project inventory fails with non-403 API error', async () => {
    vi.mocked(projectsService.getInventory).mockRejectedValueOnce(
      new ApiError('Không thể truy vấn tồn kho dự án', 500),
    );
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const vmRef: { current: ReturnType<typeof useTransferListController> | null } = { current: null };

    function Harness() {
      vmRef.current = useTransferListController('DA-2026-001');
      return null;
    }

    root = createRoot(container);
    await act(async () => {
      root?.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(Harness),
        ),
      );
    });
    await act(async () => {
      await flushQueries();
    });

    expect(vmRef.current?.inventoryLoadError).toBe('Không thể truy vấn tồn kho dự án');
  });
});
