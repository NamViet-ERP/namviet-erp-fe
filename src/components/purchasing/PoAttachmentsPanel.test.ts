import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveBlob } from '../../lib/apiClient';
import { purchaseOrdersService } from '../../services/purchaseOrdersService';
import type { PurchaseOrderAttachmentApiDto } from '../../types/api/purchaseOrderAttachmentApi';
import PoAttachmentsPanel from './PoAttachmentsPanel';

vi.mock('../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    listAttachments: vi.fn(),
    uploadAttachment: vi.fn(),
    deleteAttachment: vi.fn(),
    downloadAttachment: vi.fn(),
  },
}));

vi.mock('../../lib/apiClient', async () => {
  const actual = await vi.importActual<typeof import('../../lib/apiClient')>('../../lib/apiClient');
  return {
    ...actual,
    saveBlob: vi.fn(),
  };
});

vi.mock('../ui/Toast', () => ({
  showToast: vi.fn(),
}));

describe('PoAttachmentsPanel quick preview modal', () => {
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
    createObjectURLSpy = vi.fn(() => `blob:po-att-${++urlSeq}`);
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

  async function flush() {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 40));
    });
  }

  it('previews image and PDF attachments inline in a Modal, supports download, and revokes blob URLs on close', async () => {
    const attachments: PurchaseOrderAttachmentApiDto[] = [
      {
        id: 'att-img-1',
        poCode: 'PO-2026-041',
        docType: 'bbgh',
        fileName: 'bbgh-cong-truong.jpg',
        storageKey: 'purchasing/orders/PO-2026-041/bbgh/1.jpg',
        uploadedAt: '2026-12-14T08:00:00Z',
        uploadedByName: 'Nguyễn Văn Hoàng',
      },
      {
        id: 'att-pdf-2',
        poCode: 'PO-2026-041',
        docType: 'co',
        fileName: 'co-xuat-xu.pdf',
        storageKey: 'purchasing/orders/PO-2026-041/co/2.pdf',
        uploadedAt: '2026-12-14T08:10:00Z',
        uploadedByName: 'Nguyễn Văn Hoàng',
      },
      {
        id: 'att-doc-3',
        poCode: 'PO-2026-041',
        docType: 'contract',
        fileName: 'hop-dong-thep.docx',
        storageKey: 'purchasing/orders/PO-2026-041/contract/3.docx',
        uploadedAt: '2026-12-14T08:20:00Z',
        uploadedByName: 'Nguyễn Văn Hoàng',
      },
    ];
    const imgBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
    const pdfBlob = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' });

    vi.mocked(purchaseOrdersService.listAttachments).mockResolvedValue(attachments);
    vi.mocked(purchaseOrdersService.downloadAttachment).mockImplementation(async (_po, id) =>
      id === 'att-img-1' ? imgBlob : pdfBlob,
    );

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PoAttachmentsPanel, {
            poCode: 'PO-2026-041',
            canUpload: true,
          }),
        ),
      );
    });
    await flush();

    // Non-previewable docx has no Eye button
    expect(container.querySelector('button[aria-label="Xem nhanh hop-dong-thep.docx"]')).toBeNull();

    // Click image filename to preview
    const imgNameBtn = Array.from(container.querySelectorAll('button.po-attach-slot__filename--link')).find(b =>
      b.textContent?.includes('bbgh-cong-truong.jpg'),
    ) as HTMLButtonElement;
    expect(imgNameBtn).toBeTruthy();

    await act(async () => {
      imgNameBtn.click();
    });
    await flush();

    expect(purchaseOrdersService.downloadAttachment).toHaveBeenCalledWith('PO-2026-041', 'att-img-1');
    const dialog1 = document.body.querySelector('[role="dialog"]');
    expect(dialog1).toBeTruthy();
    expect(dialog1?.getAttribute('aria-label')).toBe('Xem trước ảnh');
    const imgEl = dialog1?.querySelector('img') as HTMLImageElement;
    expect(imgEl).toBeTruthy();
    expect(imgEl.getAttribute('src')).toBe('blob:po-att-1');

    // Zoom in control works in PO attachment lightbox
    const zoomInBtn = dialog1?.querySelector('button[aria-label="Phóng to"]') as HTMLButtonElement;
    expect(zoomInBtn).toBeTruthy();
    await act(async () => {
      zoomInBtn.click();
    });
    expect(dialog1?.textContent).toContain('125%');

    // Download from lightbox
    const modalDownloadBtn = dialog1?.querySelector('button[aria-label="Tải ảnh về"]') as HTMLButtonElement;
    expect(modalDownloadBtn).toBeTruthy();
    await act(async () => {
      modalDownloadBtn.click();
    });
    await flush();
    expect(saveBlob).toHaveBeenCalledWith(imgBlob, 'bbgh-cong-truong.jpg');

    // Close lightbox -> revokes blob:po-att-1
    const closeBtn = dialog1?.querySelector('button[aria-label="Đóng xem trước"]') as HTMLButtonElement;
    expect(closeBtn).toBeTruthy();
    await act(async () => {
      closeBtn.click();
    });
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:po-att-1');
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();

    // Click Eye button on PDF when popup is allowed -> opens in new tab without Modal
    const mockTab = {
      opener: {} as Window | null,
      closed: false,
      location: { href: '' },
      close: vi.fn(),
    };
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(mockTab as unknown as Window);

    const pdfEyeBtn = container.querySelector('button[aria-label="Xem nhanh co-xuat-xu.pdf"]') as HTMLButtonElement;
    expect(pdfEyeBtn).toBeTruthy();
    await act(async () => {
      pdfEyeBtn.click();
    });
    await flush();

    expect(openSpy).toHaveBeenCalledWith('', '_blank');
    expect(mockTab.opener).toBeNull();
    expect(purchaseOrdersService.downloadAttachment).toHaveBeenCalledWith('PO-2026-041', 'att-pdf-2');
    expect(mockTab.location.href).toBe('blob:po-att-2');
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();

    // Unmount revokes blob:po-att-2
    await act(async () => {
      root.unmount();
    });
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:po-att-2');
    root = createRoot(container);
  });

  it('falls back to wide PDF Modal with iframe and "Mở tab mới" button when popup is blocked', async () => {
    const attachments: PurchaseOrderAttachmentApiDto[] = [
      {
        id: 'att-pdf-2',
        poCode: 'PO-2026-041',
        docType: 'co',
        fileName: 'co-xuat-xu.pdf',
        storageKey: 'purchasing/orders/PO-2026-041/co/2.pdf',
        uploadedAt: '2026-12-14T08:10:00Z',
        uploadedByName: 'Nguyễn Văn Hoàng',
      },
    ];
    const pdfBlob = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' });

    vi.mocked(purchaseOrdersService.listAttachments).mockResolvedValue(attachments);
    vi.mocked(purchaseOrdersService.downloadAttachment).mockResolvedValue(pdfBlob);
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(PoAttachmentsPanel, {
            poCode: 'PO-2026-041',
            canUpload: true,
          }),
        ),
      );
    });
    await flush();

    const pdfEyeBtn = container.querySelector('button[aria-label="Xem nhanh co-xuat-xu.pdf"]') as HTMLButtonElement;
    expect(pdfEyeBtn).toBeTruthy();
    await act(async () => {
      pdfEyeBtn.click();
    });
    await flush();

    expect(openSpy).toHaveBeenCalledWith('', '_blank');
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    const iframeEl = dialog?.querySelector('iframe') as HTMLIFrameElement;
    expect(iframeEl).toBeTruthy();
    expect(iframeEl.getAttribute('src')).toBe('blob:po-att-1#navpanes=0&view=FitH');

    const openNewTabBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(b =>
      b.textContent?.includes('Mở tab mới'),
    ) as HTMLButtonElement;
    expect(openNewTabBtn).toBeTruthy();
    await act(async () => {
      openNewTabBtn.click();
    });
    expect(openSpy).toHaveBeenCalledWith('blob:po-att-1', '_blank', 'noopener,noreferrer');

    // Unmount revokes blob:po-att-1
    await act(async () => {
      root.unmount();
    });
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:po-att-1');
    root = createRoot(container);
  });

  it('CSS invariant: search-autocomplete__name and search-autocomplete__code wrap cleanly without truncation', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/components.css'), 'utf8');
    expect(css).toMatch(/\.search-autocomplete__name\s*\{[^}]*white-space:\s*normal/);
    expect(css).toMatch(/\.search-autocomplete__name\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/\.search-autocomplete__code\s*\{[^}]*white-space:\s*normal/);
    expect(css).toMatch(/\.search-autocomplete__code\s*\{[^}]*overflow-wrap:\s*anywhere/);

    const projectAcSource = readFileSync(
      resolve(process.cwd(), 'src/components/purchasing/ProjectAutocomplete.tsx'),
      'utf8',
    );
    expect(projectAcSource).not.toContain('truncate');
  });
});
