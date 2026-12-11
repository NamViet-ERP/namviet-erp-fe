import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, saveBlob } from '../lib/apiClient';
import { supplierPriceBookService } from './supplierPriceBookService';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    getBlob: vi.fn(),
    postForm: vi.fn(),
  },
  saveBlob: vi.fn(),
}));

describe('supplierPriceBookService', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('list calls GET /api/suppliers/price-book with normalized query params', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ items: [], summary: { total: 0, active: 0, pending: 0, rejected: 0, superseded: 0, expired: 0 } });

    await supplierPriceBookService.list({
      supplierId: 12,
      categoryId: 5,
      search: '  thép  ',
      status: 'Active',
      includeHistory: true,
    });

    expect(apiClient.get).toHaveBeenCalledWith('/api/suppliers/price-book', {
      supplierId: 12,
      categoryId: 5,
      search: 'thép',
      status: 'Active',
      includeHistory: true,
    });
  });

  it('history and suggest call expected endpoints', async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    await supplierPriceBookService.history('VT-001', 7);
    expect(apiClient.get).toHaveBeenCalledWith('/api/suppliers/price-book/history', {
      materialCode: 'VT-001',
      supplierId: 7,
    });

    await supplierPriceBookService.suggest('VT-001', null, '2026-12-11');
    expect(apiClient.get).toHaveBeenCalledWith('/api/suppliers/price-book/suggest', {
      materialCode: 'VT-001',
      supplierId: undefined,
      asOfDate: '2026-12-11',
    });

    await supplierPriceBookService.getLatestPurchase('VT-001', 9);
    expect(apiClient.get).toHaveBeenCalledWith('/api/suppliers/price-book/latest-purchase', {
      materialCode: 'VT-001',
      supplierId: 9,
    });

    await supplierPriceBookService.getLatestPurchase('VT-001', null);
    expect(apiClient.get).toHaveBeenCalledWith('/api/suppliers/price-book/latest-purchase', {
      materialCode: 'VT-001',
      supplierId: undefined,
    });
  });

  it('create, approve, reject, and remove call expected endpoints', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({});
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);

    await supplierPriceBookService.create({
      materialCode: 'VT-001',
      supplierId: 3,
      unitPrice: 125000,
      kgPerUnit: 10,
      autoApprove: true,
    });
    expect(apiClient.post).toHaveBeenCalledWith('/api/suppliers/price-book', {
      materialCode: 'VT-001',
      supplierId: 3,
      unitPrice: 125000,
      kgPerUnit: 10,
      autoApprove: true,
    });

    await supplierPriceBookService.approve('entry-1');
    expect(apiClient.post).toHaveBeenCalledWith('/api/suppliers/price-book/entry-1/approve');

    await supplierPriceBookService.reject('entry-1', { rejectReason: 'Giá cao' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/suppliers/price-book/entry-1/reject', {
      rejectReason: 'Giá cao',
    });

    await supplierPriceBookService.remove('entry-1');
    expect(apiClient.delete).toHaveBeenCalledWith('/api/suppliers/price-book/entry-1');
  });

  it('downloadImportTemplate, previewImport, and commitImport work as expected', async () => {
    const fakeBlob = new Blob(['xlsx'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    vi.mocked(apiClient.getBlob).mockResolvedValueOnce(fakeBlob);
    vi.mocked(apiClient.postForm).mockResolvedValueOnce({ totalRows: 1, validRows: 1, errorRows: 0, warningRows: 0, rows: [] });
    vi.mocked(apiClient.post).mockResolvedValueOnce({ totalRows: 1, insertedCount: 1, skippedCount: 0, failedCount: 0, errors: [], insertedItems: [] });

    await supplierPriceBookService.downloadImportTemplate();
    expect(apiClient.getBlob).toHaveBeenCalledWith('/api/suppliers/price-book/import-template');
    expect(saveBlob).toHaveBeenCalledWith(fakeBlob, 'Mau_Bang_Gia_NCC.xlsx');

    const file = new File(['abc'], 'prices.xlsx');
    await supplierPriceBookService.previewImport(file);
    expect(apiClient.postForm).toHaveBeenCalledWith('/api/suppliers/price-book/import-preview', expect.any(FormData));

    await supplierPriceBookService.commitImport({ rows: [] });
    expect(apiClient.post).toHaveBeenCalledWith('/api/suppliers/price-book/import-commit', { rows: [] });
  });

  it('update, deactivate, exportExcel, getSettings, and updateSettings call expected endpoints', async () => {
    const fakeBlob = new Blob(['xlsx'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    vi.mocked(apiClient.put).mockResolvedValue({});
    vi.mocked(apiClient.post).mockResolvedValue({});
    vi.mocked(apiClient.getBlob).mockResolvedValueOnce(fakeBlob);
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      deviationThresholdPercent: 30,
      expiringSoonDays: 15,
      requireDeviationReason: true,
      blockExpiredOnPo: false,
    });

    await supplierPriceBookService.update('entry-1', {
      unitPrice: 500000,
      validFrom: '2026-12-01',
      validTo: '2027-06-30',
      minQty: 20,
    });
    expect(apiClient.put).toHaveBeenCalledWith('/api/suppliers/price-book/entry-1', {
      unitPrice: 500000,
      validFrom: '2026-12-01',
      validTo: '2027-06-30',
      minQty: 20,
    });

    await supplierPriceBookService.deactivate('entry-1');
    expect(apiClient.post).toHaveBeenCalledWith('/api/suppliers/price-book/entry-1/deactivate');

    await supplierPriceBookService.exportExcel({ supplierId: 5, search: '  thép ', includeHistory: false });
    expect(apiClient.getBlob).toHaveBeenCalledWith('/api/suppliers/price-book/export', {
      supplierId: 5,
      categoryId: undefined,
      search: 'thép',
      status: undefined,
      includeHistory: false,
    });
    expect(saveBlob).toHaveBeenCalledWith(fakeBlob, 'Bao_Cao_So_Gia_NCC.xlsx');

    await supplierPriceBookService.getSettings();
    expect(apiClient.get).toHaveBeenCalledWith('/api/suppliers/price-book/settings');

    await supplierPriceBookService.updateSettings({
      deviationThresholdPercent: 25,
      expiringSoonDays: 10,
      requireDeviationReason: false,
      blockExpiredOnPo: true,
    });
    expect(apiClient.put).toHaveBeenCalledWith('/api/suppliers/price-book/settings', {
      deviationThresholdPercent: 25,
      expiringSoonDays: 10,
      requireDeviationReason: false,
      blockExpiredOnPo: true,
    });
  });

  it('clearAll and uploadImage call expected endpoints', async () => {
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ deletedCount: 5, message: 'ok' });
    vi.mocked(apiClient.postForm).mockResolvedValueOnce({
      imageUrl: '/uploads/price-book/THEP-I200.png',
      storageKey: 'price-book/THEP-I200.png',
    });

    await supplierPriceBookService.clearAll();
    expect(apiClient.delete).toHaveBeenCalledWith('/api/suppliers/price-book/clear-all');

    const imgFile = new File(['png'], 'quote.png', { type: 'image/png' });
    const uploadRes = await supplierPriceBookService.uploadImage(imgFile, 'THEP-I200');
    expect(apiClient.postForm).toHaveBeenCalledWith('/api/suppliers/price-book/upload-image', expect.any(FormData));
    expect(uploadRes.imageUrl).toBe('/uploads/price-book/THEP-I200.png');
  });
});
