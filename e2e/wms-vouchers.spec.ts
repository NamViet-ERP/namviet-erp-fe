import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { deleteExport, deleteImport, deleteTransfer, loginToken, type VoucherApiDto } from './helpers/api';
import { expectSnackbar } from './helpers/ui';
import { createPlacedPoFixture, createPoImportFixture, createStockFixture, fillStockVoucherForm, fixtureItem, fixtureRequest, getFixtureStock, openPoImportForm } from './helpers/purchasingFixtures';

test.describe('WMS voucher create (draft)', () => {
  test('import draft creates NK voucher from its placed PO', async ({ page }) => {
    const token = await loginToken();
    const fixture = await createPlacedPoFixture(token);
    let voucher: VoucherApiDto | undefined;
    try {
      const dialog = await openPoImportForm(page, fixture);
      const saved = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(`/api/imports/from-po/${fixture.orderCode}`));
      await dialog.getByRole('button', { name: 'Lưu nháp' }).click();
      const response = await saved;
      expect(response.ok(), await response.text()).toBeTruthy();
      voucher = await response.json() as VoucherApiDto;
      await expectSnackbar(page, `Phiếu nháp ${voucher.voucherCode}`);
      await expect(dialog).toBeHidden();
      await expect(page.getByRole('region', { name: 'Phiếu nhập kho', exact: true }).getByText(voucher.voucherCode, { exact: true })).toBeVisible();
      expect((await fixtureRequest<VoucherApiDto>(token, 'GET', `/api/imports/${voucher.id}`)).status).toBe('draft');
      expect(await getFixtureStock(token, fixture)).toBe(0);
    } finally {
      if (voucher) await deleteImport(voucher.id, token);
    }
  });

  for (const kind of ['export', 'transfer'] as const) {
    test(`${kind} draft creates a voucher from isolated project stock`, async ({ page }) => {
      const token = await loginToken();
      const fixture = await createStockFixture(token);
      const title = kind === 'export' ? 'Tạo phiếu xuất' : 'Tạo phiếu chuyển';
      const route = kind === 'export' ? 'exports' : 'transfers';
      let voucher: VoucherApiDto | undefined;
      try {
        await page.goto(`/warehouse/${kind}`);
        await page.getByRole('button', { name: title, exact: true }).click();
        const dialog = page.getByRole('dialog', { name: `${title} kho dự án` });
        await fillStockVoucherForm(page, dialog, fixture);
        const saved = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(`/api/${route}`));
        await dialog.getByRole('button', { name: 'Lưu nháp' }).click();
        const response = await saved;
        expect(response.ok(), await response.text()).toBeTruthy();
        voucher = await response.json() as VoucherApiDto;
        await expectSnackbar(page, `Phiếu nháp ${voucher.voucherCode}`);
        await expect(dialog).toBeHidden();
        expect(voucher.status).toBe('draft');
        expect(await getFixtureStock(token, fixture)).toBe(10);
      } finally {
        if (voucher) await (kind === 'export' ? deleteExport : deleteTransfer)(voucher.id, token);
      }
    });
  }
});

test('import draft opens detail in its PO', async ({ page }) => {
  const token = await loginToken();
  const fixture = await createPlacedPoFixture(token);
  const voucher = await createPoImportFixture(token, fixture);
  try {
    await page.goto(`/purchasing/orders/${encodeURIComponent(fixture.orderCode)}`);
    await page.getByRole('region', { name: 'Phiếu nhập kho', exact: true }).getByText(voucher.voucherCode, { exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: voucher.voucherCode })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Sửa phiếu', exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  } finally {
    await deleteImport(voucher.id, token);
  }
});

test('export detail downloads single-voucher Excel file', async ({ page }) => {
  const token = await loginToken();
  const fixture = await createStockFixture(token);
  const voucher = await fixtureRequest<VoucherApiDto>(token, 'POST', '/api/exports', {
    voucherCode: '',
    date: new Date().toISOString().slice(0, 10),
    soCode: 'E2E-EXCEL',
    customer: 'E2E crew',
    warehouseId: fixture.projectCode,
    project: fixture.projectCode,
    items: [fixtureItem(fixture, 2)],
    status: 'draft',
    note: 'E2E export Excel download',
  });
  try {
    await page.goto('/warehouse/export');
    await page.getByRole('searchbox').fill(voucher.voucherCode);
    await page.locator('tbody tr').filter({ hasText: voucher.voucherCode }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: voucher.voucherCode })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Xuất Excel', exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.xlsx$/i);
    const outPath = path.join(os.tmpdir(), `e2e-${Date.now()}-${download.suggestedFilename()}`);
    await download.saveAs(outPath);
    expect(fs.statSync(outPath).size).toBeGreaterThan(0);
    fs.rmSync(outPath, { force: true });
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  } finally {
    await deleteExport(voucher.id, token);
  }
});

test('import invoice update sets Số hóa đơn and Đã xuất hóa đơn filter', async ({ page }) => {
  const token = await loginToken();
  const fixture = await createPlacedPoFixture(token);
  const receipt = await createPoImportFixture(token, fixture, 'approved');
  const invoiceNo = `HD-E2E-${Date.now()}`;

  await page.goto('/warehouse/import');
  await expect(page.getByRole('columnheader', { name: 'Số hóa đơn', exact: true })).toBeVisible();
  await page.getByRole('searchbox').fill(receipt.voucherCode);
  const row = page.locator('tbody tr').filter({ hasText: receipt.voucherCode });
  await expect(row.getByText('Chưa xuất HĐ', { exact: true })).toBeVisible();

  await row.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: receipt.voucherCode })).toBeVisible();
  await dialog.getByLabel('Số hóa đơn GTGT', { exact: true }).fill(invoiceNo);
  await dialog.getByLabel('Ngày hóa đơn', { exact: true }).fill('2026-12-25');
  await dialog.getByLabel('Số ĐNTT', { exact: true }).fill('DNTT-2026-E2E');

  const savedInvoice = page.waitForResponse(
    res => res.request().method() === 'PUT' && res.url().endsWith(`/api/imports/${receipt.id}/invoice`),
  );
  await dialog.getByRole('button', { name: 'Xác nhận đã xuất hóa đơn', exact: true }).click();
  expect((await savedInvoice).status()).toBe(200);
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();

  await page.getByRole('radiogroup', { name: 'Lọc trạng thái hóa đơn' })
    .getByRole('radio', { name: 'Đã xuất hóa đơn', exact: true })
    .click();
  await expect(row).toBeVisible();
  await expect(row.getByText(invoiceNo, { exact: true })).toBeVisible();
  await expect(row.getByText('Đã xuất hóa đơn', { exact: true })).toBeVisible();
});

test('transfer create modal supports Kho tồn → Kho dự án, Xuất Kho vật tư phụ → Dự án (CHẾ TẠO / LẮP ĐẶT), and project/purpose filters', async ({ page }) => {
  await page.goto('/warehouse/transfer');
  await expect(page.getByLabel('Lọc theo dự án', { exact: true })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Lọc mục đích xuất' })).toBeVisible();

  await page.getByRole('button', { name: 'Tạo phiếu chuyển', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const modeGroup = dialog.getByRole('radiogroup', { name: 'Loại phiếu chuyển kho' });
  await modeGroup.getByRole('radio', { name: 'Kho tồn → Kho dự án', exact: true }).click();
  await expect(dialog.locator('.form-field', { hasText: 'Kho nguồn' }).locator('input')).toHaveValue('Kho tồn');

  await modeGroup.getByRole('radio', { name: 'Xuất Kho vật tư phụ → Dự án', exact: true }).click();
  await expect(dialog.locator('.form-field', { hasText: 'Kho nguồn' }).locator('input')).toHaveValue('Kho vật tư phụ');

  const purposeGroup = dialog.getByRole('radiogroup', { name: 'Mục đích xuất' });
  await expect(purposeGroup.getByRole('radio', { name: 'CHẾ TẠO', exact: true })).toBeVisible();
  await expect(purposeGroup.getByRole('radio', { name: 'LẮP ĐẶT', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
});
