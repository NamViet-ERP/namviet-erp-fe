import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { projectsService } from '../../services/projectsService';
import { purchaseDocumentsService } from '../../services/purchaseDocumentsService';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import type { PurchaseDocumentApiDto, PurchaseOrderApiDto } from '../../types/api/purchasingApi';
import type { WarehouseProjectApiDto } from '../../types/wms';
import PurchaseDocumentsPage from './PurchaseDocumentsPage';

vi.mock('../../services/projectsService', () => ({
  projectsService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    list: vi.fn(),
  },
}));

vi.mock('../../services/purchaseDocumentsService', () => ({
  purchaseDocumentsService: {
    list: vi.fn(),
    download: vi.fn(),
  },
}));

vi.mock('../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

const sampleProjects: WarehouseProjectApiDto[] = [
  {
    projectCode: '26-WOOFUNG-CN',
    projectName: 'Nhà máy Woofung CN',
    projectType: 'EPC',
    pmId: '11111111-1111-1111-1111-111111111111',
    pmName: 'Nguyễn Minh Tuấn',
    startDate: '2026-01-15',
    materialBudget: 4_500_000_000,
    status: 'active',
    clientName: 'Công ty TNHH Woofung',
    stockActualQty: 1200,
    stockPlannedQty: 1400,
    stockReservedQty: 150,
    stockMaterialCount: 18,
    approvedImportValue: 980_000_000,
    materialBudgetRemaining: 3_520_000_000,
  },
];

const sampleOrders: PurchaseOrderApiDto[] = [
  {
    code: 'PO-2026-041',
    planCode: 'KHMH-2026-014',
    projectCode: '26-WOOFUNG-CN',
    projectName: 'Nhà máy Woofung CN',
    supplierId: 12,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    orderDate: '2026-11-10',
    createdAt: '2026-11-10T08:00:00Z',
    totalAmount: 300_000_000,
    approvalStatus: 'approved',
    orderPlacementStatus: 'placed',
    deliveryStatus: 'partial',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    supplierPaymentTermsDays: 30,
  },
  {
    code: 'PO-2026-099',
    planCode: 'KHMH-2026-021',
    projectCode: '26-WOOFUNG-CN',
    projectName: 'Nhà máy Woofung CN',
    supplierId: 15,
    supplierName: 'Công ty TNHH Ống Thép Việt Đức',
    orderDate: '2026-11-18',
    createdAt: '2026-11-18T09:00:00Z',
    totalAmount: 125_000_000,
    approvalStatus: 'approved',
    orderPlacementStatus: 'placed',
    deliveryStatus: 'pending',
    paymentStatus: 'unpaid',
    paymentWarning: false,
    supplierPaymentTermsDays: 30,
  },
];

const sampleDocuments: PurchaseDocumentApiDto[] = [
  {
    id: 'doc-1',
    poCode: 'PO-2026-041',
    projectCode: '26-WOOFUNG-CN',
    supplierId: 12,
    supplierName: 'Công ty Cổ phần Thép Hòa Phát',
    docType: 'bbgh',
    fileName: 'bbgh-thep-i300.jpg',
    uploadedAt: '2026-12-01T08:30:00Z',
    uploadedByName: 'Nguyễn Văn Hoàng',
  },
];

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('PurchaseDocumentsPage toolbar & filters', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();

    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{} as DOMRect] as unknown as DOMRectList);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 24,
      y: 120,
      top: 120,
      left: 24,
      right: 260,
      bottom: 160,
      width: 236,
      height: 40,
      toJSON: () => ({}),
    } as DOMRect);
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });

    vi.mocked(projectsService.list).mockResolvedValue({
      items: sampleProjects,
      totalCount: sampleProjects.length,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(purchaseOrdersService.list).mockResolvedValue({
      items: sampleOrders,
      totalCount: sampleOrders.length,
      page: 1,
      pageSize: 200,
      totalPages: 1,
    });
    vi.mocked(purchaseDocumentsService.list).mockResolvedValue({
      items: sampleDocuments,
      totalCount: sampleDocuments.length,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });

    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 0 } },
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

  async function flush(ms = 60) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
  }

  async function renderPage() {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(PurchaseDocumentsPage)),
        ),
      );
    });
    await flush();
  }

  it('uses PoAutocomplete combobox for PO filtering (dropdown selection & free-text typing)', async () => {
    await renderPage();

    const poInput = container.querySelector('input[role="combobox"][aria-label="Lọc mã PO"]') as HTMLInputElement;
    expect(poInput).toBeTruthy();

    // Focus opens PO dropdown options
    await act(async () => {
      poInput.focus();
    });

    const options = Array.from(document.body.querySelectorAll('[role="option"]'));
    expect(options.some(el => el.textContent?.includes('PO-2026-041'))).toBe(true);
    expect(options.some(el => el.textContent?.includes('PO-2026-099'))).toBe(true);

    // Select PO-2026-041 from dropdown
    const poOption = options.find(el => el.textContent?.includes('PO-2026-041')) as HTMLElement;
    await act(async () => {
      poOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    await flush(300);

    expect(poInput.value).toBe('PO-2026-041');
    expect(purchaseDocumentsService.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ poCode: 'PO-2026-041', page: 1 }),
    );

    // Free-text partial typing updates poCode filter after debounce
    await act(async () => {
      poInput.focus();
      setInputValue(poInput, '099');
    });
    await flush(300);

    expect(purchaseDocumentsService.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ poCode: '099', page: 1 }),
    );
  });

  it('uses HrmSelect (not native select) for document type dropdown and opens .hrm-select__menu on click', async () => {
    await renderPage();

    expect(container.querySelector('.erp-filter-toolbar select')).toBeNull();

    const docTypeTrigger = container.querySelector('button[role="combobox"][aria-label="Lọc loại hồ sơ"]') as HTMLButtonElement;
    expect(docTypeTrigger).toBeTruthy();
    expect(docTypeTrigger.textContent).toContain('Tất cả loại');

    await act(async () => {
      docTypeTrigger.click();
    });

    const menu = document.body.querySelector('.hrm-select__menu[role="listbox"]');
    expect(menu).toBeTruthy();

    const bbghOption = Array.from(menu?.querySelectorAll('[role="option"]') ?? []).find(el =>
      el.textContent?.includes('Biên bản giao hàng'),
    ) as HTMLButtonElement;
    expect(bbghOption).toBeTruthy();

    await act(async () => {
      bbghOption.click();
    });
    await flush();

    expect(docTypeTrigger.textContent).toContain('Biên bản giao hàng');
    expect(purchaseDocumentsService.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ docType: 'bbgh', page: 1 }),
    );
  });

  it('keeps reset button inline inside .erp-filter-toolbar__controls and clears all active filters', async () => {
    await renderPage();

    // Activate a filter via docType HrmSelect and poCode
    const poInput = container.querySelector('input[role="combobox"][aria-label="Lọc mã PO"]') as HTMLInputElement;
    await act(async () => {
      poInput.focus();
      setInputValue(poInput, 'PO-2026-041');
    });

    const docTypeTrigger = container.querySelector('button[role="combobox"][aria-label="Lọc loại hồ sơ"]') as HTMLButtonElement;
    await act(async () => {
      docTypeTrigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      docTypeTrigger.click();
    });
    const bbghOption = Array.from(document.body.querySelectorAll('.hrm-select__menu [role="option"]')).find(el =>
      el.textContent?.includes('Biên bản giao hàng'),
    ) as HTMLButtonElement;
    await act(async () => {
      bbghOption.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      bbghOption.click();
    });
    await flush(300);

    const controls = container.querySelector('.erp-filter-toolbar__controls') as HTMLElement;
    expect(controls).toBeTruthy();
    expect(container.querySelector('.hrm-list-toolbar__filter-row--selects')).toBeNull();
    expect(controls.querySelector('.pur-docs__filters')).toBeTruthy();

    const resetBtn = controls.querySelector(':scope > button.hrm-filter-reset') as HTMLButtonElement;
    expect(resetBtn).toBeTruthy();
    expect(resetBtn.textContent).toContain('Xóa lọc');

    await act(async () => {
      resetBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      resetBtn.click();
    });
    await flush(300);

    expect(poInput.value).toBe('');
    expect(docTypeTrigger.textContent).toContain('Tất cả loại');
    expect(purchaseDocumentsService.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        poCode: undefined,
        docType: undefined,
        projectCode: undefined,
        search: undefined,
        page: 1,
      }),
    );
  });
});
