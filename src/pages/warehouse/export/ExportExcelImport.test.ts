import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportsService } from '../../../services/exportsService';
import { materialsService } from '../../../services/materialsService';
import { projectsService } from '../../../services/projectsService';
import { stocktakesService } from '../../../services/stocktakesService';
import type { WarehouseProjectApiDto, WarehouseProjectInventoryApiDto } from '../../../types/wms';
import ExportCreateModal from './ExportCreateModal';
import { mergeParsedExportLines } from './exportExcelMerge';
import { useExportListController } from './useExportListController';

vi.mock('../../../services/exportsService', () => ({
  exportsService: {
    list: vi.fn(),
    downloadImportTemplate: vi.fn(),
    parseImportFile: vi.fn(),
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

vi.mock('../../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: () => true,
  }),
}));

vi.mock('../../../hooks/useIsAdmin', () => ({
  useIsAdmin: () => false,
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

const sampleInventory = [
  {
    projectCode: 'DA-2026-001',
    materialCode: 'VT-01',
    materialName: 'Thép hình H300',
    unit: 'Cây',
    actualInventoryQty: 10,
    plannedImportQty: 0,
    plannedExportQty: 2,
    pendingDefectQty: 0,
  },
  {
    projectCode: 'DA-2026-001',
    materialCode: 'VT-ZERO',
    materialName: 'Vật tư hết tồn',
    unit: 'Cái',
    actualInventoryQty: 1,
    plannedImportQty: 0,
    plannedExportQty: 1,
    pendingDefectQty: 0,
  },
] as unknown as WarehouseProjectInventoryApiDto[];

async function flushQueries() {
  for (let i = 0; i < 4; i += 1) {
    await new Promise(resolve => setTimeout(resolve, 0));
  }
}

describe('mergeParsedExportLines', () => {
  it('drops empty placeholder lines and sums qty for duplicate materialCode', () => {
    const result = mergeParsedExportLines(
      [
        { materialCode: '', qty: '' },
        { materialCode: 'VT-01', qty: '3' },
      ],
      {
        lines: [
          {
            rowNumbers: [2],
            materialCode: 'VT-01',
            materialName: 'Thép hình H300',
            unit: 'Cây',
            qty: 2,
          },
        ],
        errors: [],
        totalRows: 1,
        validRows: 1,
      },
      sampleInventory,
    );

    expect(result.items).toEqual([{ materialCode: 'VT-01', qty: '5' }]);
    expect(result.validCount).toBe(1);
    expect(result.errorCount).toBe(0);
    expect(result.warnings).toEqual([]);
  });

  it('excludes lines with no available stock in project and records error', () => {
    const result = mergeParsedExportLines(
      [{ materialCode: '', qty: '' }],
      {
        lines: [
          {
            rowNumbers: [2],
            materialCode: 'VT-ZERO',
            materialName: 'Vật tư hết tồn',
            unit: 'Cái',
            qty: 4,
          },
          {
            rowNumbers: [3],
            materialCode: 'VT-MISSING',
            materialName: 'Không có trong kho',
            unit: 'Cái',
            qty: 1,
          },
        ],
        errors: [],
        totalRows: 2,
        validRows: 2,
      },
      sampleInventory,
    );

    expect(result.items).toEqual([{ materialCode: '', qty: '' }]);
    expect(result.validCount).toBe(0);
    expect(result.errorCount).toBe(2);
    expect(result.errors).toEqual([
      { row: 2, field: 'VT-ZERO', message: 'Vật tư không có tồn khả dụng tại kho dự án' },
      { row: 3, field: 'VT-MISSING', message: 'Vật tư không có tồn khả dụng tại kho dự án' },
    ]);
  });

  it('keeps overflow lines and records warning with available quantity', () => {
    const result = mergeParsedExportLines(
      [{ materialCode: '', qty: '' }],
      {
        lines: [
          {
            rowNumbers: [2],
            materialCode: 'VT-01',
            materialName: 'Thép hình H300',
            unit: 'Cây',
            qty: 12,
          },
        ],
        errors: [],
        totalRows: 1,
        validRows: 1,
      },
      sampleInventory,
    );

    expect(result.items).toEqual([{ materialCode: 'VT-01', qty: '12' }]);
    expect(result.validCount).toBe(1);
    expect(result.warnings).toEqual([
      { row: 2, field: 'VT-01', message: 'Vượt tồn khả dụng (còn 8)' },
    ]);
  });
});

describe('ExportCreateModal Excel import bar & controller', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.clearAllMocks();
    vi.mocked(exportsService.list).mockResolvedValue([]);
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
    vi.mocked(projectsService.getInventory).mockResolvedValue(sampleInventory);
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

  it('disables file input when projectCode is empty and hides bar for direct procurement edit', async () => {
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          stockMaterials: [],
          projectInventory: sampleInventory,
          projectCode: '',
          onProjectCodeChange: vi.fn(),
          note: '',
          onNoteChange: vi.fn(),
          items: [{ materialCode: '', qty: '' }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          materialUnit: () => 'Cây',
          onDownloadTemplate: vi.fn().mockResolvedValue(undefined),
          onImportFile: vi.fn().mockResolvedValue(undefined),
        }),
      );
    });

    const fileInput = document.body.querySelector<HTMLInputElement>('input[type="file"]');
    expect(fileInput).not.toBeNull();
    expect(fileInput?.disabled).toBe(true);

    // Hide bar when editing a direct-procurement voucher
    await act(async () => {
      root?.render(
        createElement(ExportCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          stockMaterials: [],
          projectInventory: sampleInventory,
          projectCode: 'DA-2026-001',
          onProjectCodeChange: vi.fn(),
          note: '',
          onNoteChange: vi.fn(),
          items: [{ materialCode: '', qty: '' }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          materialUnit: () => 'Cây',
          editVoucher: { code: 'XK-DIR-01', isDirectProcurement: true },
          onDownloadTemplate: vi.fn().mockResolvedValue(undefined),
          onImportFile: vi.fn().mockResolvedValue(undefined),
        }),
      );
    });

    expect(document.body.querySelector('input[type="file"]')).toBeNull();
  });

  it('auto-parses on file selection, renders summary/errors/warnings, and resets input', async () => {
    const onImportFile = vi.fn().mockResolvedValue(undefined);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(ExportCreateModal, {
          isOpen: true,
          onClose: vi.fn(),
          isPending: false,
          projects: sampleProjects,
          stockMaterials: [],
          projectInventory: sampleInventory,
          projectCode: 'DA-2026-001',
          onProjectCodeChange: vi.fn(),
          note: '',
          onNoteChange: vi.fn(),
          items: [{ materialCode: 'VT-01', qty: '12' }],
          onItemsChange: vi.fn(),
          frozenByProjectCode: new Map(),
          onCreate: vi.fn(),
          materialUnit: () => 'Cây',
          onDownloadTemplate: vi.fn().mockResolvedValue(undefined),
          onImportFile,
          importSummary: { validCount: 1, errorCount: 1 },
          importErrors: [{ row: 3, field: 'VT-ZERO', message: 'Vật tư không có tồn khả dụng tại kho dự án' }],
          importWarnings: [{ row: 2, field: 'VT-01', message: 'Vượt tồn khả dụng (còn 8)' }],
        }),
      );
    });

    const fileInput = document.body.querySelector<HTMLInputElement>('input[type="file"]');
    expect(fileInput).not.toBeNull();
    expect(fileInput?.disabled).toBe(false);

    const file = new File(['dummy'], 'xuat.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    Object.defineProperty(fileInput!, 'files', {
      value: [file],
      configurable: true,
    });

    await act(async () => {
      fileInput?.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(onImportFile).toHaveBeenCalledWith(file);
    expect(document.body.querySelector('[data-testid="export-import-summary"]')?.textContent).toBe(
      'Đã nhận 1 mặt hàng hợp lệ / 1 dòng lỗi',
    );
    expect(document.body.textContent).toContain('Vật tư không có tồn khả dụng tại kho dự án');
    expect(document.body.querySelector('[data-testid="export-import-warnings"]')?.textContent).toContain(
      'Vượt tồn khả dụng (còn 8)',
    );
  });

  it('useExportListController.handleImportExcelFile calls parseImportFile and merges items', async () => {
    vi.mocked(exportsService.parseImportFile).mockResolvedValueOnce({
      lines: [
        {
          rowNumbers: [2],
          materialCode: 'VT-01',
          materialName: 'Thép hình H300',
          unit: 'Cây',
          qty: 5,
        },
        {
          rowNumbers: [3],
          materialCode: 'VT-ZERO',
          materialName: 'Vật tư hết tồn',
          unit: 'Cái',
          qty: 2,
        },
      ],
      errors: [],
      totalRows: 2,
      validRows: 2,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const vmRef: { current: ReturnType<typeof useExportListController> | null } = { current: null };

    function Harness() {
      vmRef.current = useExportListController('DA-2026-001');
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

    const file = new File(['excel'], 'export.xlsx');
    await act(async () => {
      await vmRef.current?.handleImportExcelFile(file);
    });

    expect(exportsService.parseImportFile).toHaveBeenCalledWith(file);
    expect(vmRef.current?.items).toEqual([{ materialCode: 'VT-01', qty: '5' }]);
    expect(vmRef.current?.importSummary).toEqual({ validCount: 1, errorCount: 1 });
    expect(vmRef.current?.importErrors).toEqual([
      { row: 3, field: 'VT-ZERO', message: 'Vật tư không có tồn khả dụng tại kho dự án' },
    ]);
  });
});
