import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveBlob } from '../../../lib/apiClient';
import { purchaseOrdersService } from '../../../services/purchaseOrdersService';
import { purchasePaymentDocTypesService } from '../../../services/purchasePaymentDocTypesService';
import { queryKeys } from '../../../services/queryKeys';
import type { PurchaseOrderInstallmentApiDto } from '../../../types/api/purchasingApi';
import { PoInstallmentsSection } from './PoInstallmentsSection';

vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    uploadInstallmentDocument: vi.fn(),
    downloadInstallmentDocument: vi.fn(),
    deleteInstallmentDocument: vi.fn(),
    completeInstallment: vi.fn(),
  },
}));

vi.mock('../../../services/purchasePaymentDocTypesService', async () => {
  const actual = await vi.importActual<typeof import('../../../services/purchasePaymentDocTypesService')>(
    '../../../services/purchasePaymentDocTypesService',
  );
  return {
    ...actual,
    purchasePaymentDocTypesService: {
      ...actual.purchasePaymentDocTypesService,
      list: vi.fn(),
    },
  };
});

vi.mock('../../../lib/apiClient', async () => {
  const actual = await vi.importActual<typeof import('../../../lib/apiClient')>('../../../lib/apiClient');
  return {
    ...actual,
    saveBlob: vi.fn(),
  };
});

vi.mock('../../../components/ui/Toast', () => ({
  showToast: vi.fn(),
}));

async function flush() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 40));
  });
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 40));
  });
}

describe('PoInstallmentsSection image upload and preview', () => {
  let container: HTMLDivElement;
  let root: Root;
  let client: QueryClient;
  let createObjectURLSpy: ReturnType<typeof vi.fn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.fn>;
  let urlSeq: number;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    urlSeq = 0;
    createObjectURLSpy = vi.fn(() => `blob:bbgh-preview-${++urlSeq}`);
    revokeObjectURLSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLSpy,
    });

    vi.mocked(purchasePaymentDocTypesService.list).mockResolvedValue([
      {
        id: 1,
        code: 'BBGH',
        name: 'Biên bản giao hàng',
        description: 'Biên bản bàn giao vật tư',
        sortOrder: 10,
        isActive: true,
        isSystem: true,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ]);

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

  async function renderSection(
    installments: PurchaseOrderInstallmentApiDto[],
    onRefresh = vi.fn().mockResolvedValue(undefined),
  ) {
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PoInstallmentsSection, {
            poCode: 'PO-2026-088',
            installments,
            canManage: true,
            onRefresh,
          }),
        ),
      );
    });
    await flush();
    return { onRefresh };
  }

  it('accepts image formats with multiple selection and uploads BBGH images sequentially', async () => {
    vi.mocked(purchaseOrdersService.uploadInstallmentDocument).mockResolvedValue({
      id: 11,
      installmentId: 1,
      docType: 'BBGH',
      fileName: 'bbgh-page-1.jpg',
      contentType: 'image/jpeg',
      storagePath: 'purchasing/orders/PO-2026-088/installments/1/BBGH/1.jpg',
      uploadedAt: '2026-12-14T08:00:00Z',
      uploadedByName: 'Nguyễn Văn Hoàng',
    });

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const { onRefresh } = await renderSection([
      {
        id: 1,
        stageNumber: 1,
        percent: 50,
        status: 'open',
        requiredDocTypes: ['BBGH'],
        documents: [],
      },
    ]);

    expect(container.textContent).toContain('Chọn file hoặc ảnh (PDF, Word, Excel, JPG, PNG…)');

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.multiple).toBe(true);
    const accept = input.getAttribute('accept') ?? '';
    for (const ext of ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf']) {
      expect(accept).toContain(ext);
    }

    const file1 = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'bbgh-mat-truoc.jpg', { type: 'image/jpeg' });
    const file2 = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'bbgh-mat-sau.png', { type: 'image/png' });

    Object.defineProperty(input, 'files', {
      configurable: true,
      value: [file1, file2],
    });

    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();

    expect(purchaseOrdersService.uploadInstallmentDocument).toHaveBeenCalledTimes(2);
    expect(purchaseOrdersService.uploadInstallmentDocument).toHaveBeenNthCalledWith(
      1,
      'PO-2026-088',
      1,
      file1,
      'BBGH',
    );
    expect(purchaseOrdersService.uploadInstallmentDocument).toHaveBeenNthCalledWith(
      2,
      'PO-2026-088',
      1,
      file2,
      'BBGH',
    );
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.purchaseOrders.attachments('PO-2026-088'),
    });
  });

  it('renders inline image thumbnail for BBGH image, opens preview modal, downloads, and revokes object URLs on unmount', async () => {
    const imgBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
    const pdfBlob = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' });
    vi.mocked(purchaseOrdersService.downloadInstallmentDocument).mockImplementation(async (_code, _stage, docId) =>
      docId === 101 ? imgBlob : pdfBlob,
    );

    await renderSection([
      {
        id: 1,
        stageNumber: 1,
        percent: 50,
        status: 'open',
        requiredDocTypes: ['BBGH'],
        documents: [
          {
            id: 101,
            installmentId: 1,
            docType: 'BBGH',
            fileName: 'bbgh-ky-nhan-cong-truong.jpg',
            contentType: 'image/jpeg',
            storagePath: 'purchasing/orders/PO-2026-088/installments/1/BBGH/101.jpg',
            uploadedAt: '2026-12-14T08:00:00Z',
            uploadedByName: 'Nguyễn Văn Hoàng',
          },
          {
            id: 102,
            installmentId: 1,
            docType: 'BBGH',
            fileName: 'bbgh-scan.pdf',
            contentType: 'application/pdf',
            storagePath: 'purchasing/orders/PO-2026-088/installments/1/BBGH/102.pdf',
            uploadedAt: '2026-12-14T08:05:00Z',
            uploadedByName: 'Nguyễn Văn Hoàng',
          },
        ],
      },
    ]);

    expect(purchaseOrdersService.downloadInstallmentDocument).toHaveBeenCalledTimes(1);
    expect(purchaseOrdersService.downloadInstallmentDocument).toHaveBeenCalledWith('PO-2026-088', 1, 101);
    expect(createObjectURLSpy).toHaveBeenCalledWith(imgBlob);

    const thumbImg = container.querySelector('img.po-installment-doc__thumb') as HTMLImageElement;
    expect(thumbImg).toBeTruthy();
    expect(thumbImg.getAttribute('src')).toBe('blob:bbgh-preview-1');
    expect(thumbImg.getAttribute('alt')).toBe('bbgh-ky-nhan-cong-truong.jpg');

    // Click thumbnail button to open preview modal
    const thumbBtn = container.querySelector('.po-installment-doc__thumb-btn') as HTMLButtonElement;
    await act(async () => {
      thumbBtn.click();
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.getAttribute('aria-label')).toBe('Xem trước ảnh');
    expect(dialog?.textContent).toContain('bbgh-ky-nhan-cong-truong.jpg');
    const previewImg = dialog?.querySelector('img') as HTMLImageElement;
    expect(previewImg).toBeTruthy();
    expect(previewImg.getAttribute('src')).toBe('blob:bbgh-preview-1');

    const zoomInBtn = dialog?.querySelector('button[aria-label="Phóng to"]') as HTMLButtonElement;
    expect(zoomInBtn).toBeTruthy();
    await act(async () => {
      zoomInBtn.click();
    });
    expect(dialog?.textContent).toContain('125%');

    const modalDownloadBtn = dialog?.querySelector('button[aria-label="Tải ảnh về"]') as HTMLButtonElement;
    expect(modalDownloadBtn).toBeTruthy();
    await act(async () => {
      modalDownloadBtn.click();
    });
    await flush();
    expect(saveBlob).toHaveBeenCalledWith(imgBlob, 'bbgh-ky-nhan-cong-truong.jpg');

    // Close lightbox & click non-image PDF link -> downloads directly without modal
    const closeBtn = dialog?.querySelector('button[aria-label="Đóng xem trước"]') as HTMLButtonElement;
    expect(closeBtn).toBeTruthy();
    await act(async () => {
      closeBtn.click();
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();

    const pdfLinkBtn = Array.from(container.querySelectorAll('button.pending-evidence__name--link')).find(b =>
      b.textContent?.includes('bbgh-scan.pdf'),
    ) as HTMLButtonElement;
    await act(async () => {
      pdfLinkBtn.click();
    });
    await flush();
    expect(purchaseOrdersService.downloadInstallmentDocument).toHaveBeenCalledWith('PO-2026-088', 1, 102);
    expect(saveBlob).toHaveBeenCalledWith(pdfBlob, 'bbgh-scan.pdf');

    // Unmount revokes created object URL
    await act(async () => {
      root.unmount();
    });
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:bbgh-preview-1');
    // Recreate root so afterEach unmount is safe
    root = createRoot(container);
  });
});
