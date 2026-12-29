import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { expect, test, type Page } from '@playwright/test';
import {
  cancelStocktake,
  listStocktakes,
  loginToken,
} from './helpers/api';
import {
  expectSnackbar,
  extractVoucherCode,
  pickFirstAutocomplete,
} from './helpers/ui';

const SCRATCH_DIR = process.env.PLAYWRIGHT_OUTPUT_DIR || 'test-results/wms-accounting';

function attachErrorTrackers(page: Page) {
  const consoleErrors: string[] = [];
  const apiFailures: string[] = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('response', res => {
    if (res.url().includes('/api/') && res.status() >= 400) {
      apiFailures.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, apiFailures };
}

test.describe('WMS Accounting XNT Reports & Company Warehouse Stocktake', () => {
  test('accounting XNT 4-tab report, source filter, 4-sheet xlsx export, and desktop/mobile screenshots', async ({
    page,
  }) => {
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const { consoleErrors, apiFailures } = attachErrorTrackers(page);

    await page.setViewportSize({ width: 1920, height: 1080 });

    const summaryResPromise = page.waitForResponse(
      res =>
        res.url().includes('/api/warehouse/reports/accounting-summary') &&
        res.request().method() === 'GET',
    );
    await page.goto('/warehouse/reports');
    const summaryRes = await summaryResPromise;
    expect(summaryRes.status()).toBe(200);

    await expect(
      page.getByText('Báo cáo Xuất – Nhập – Tồn (Mẫu Kế toán)'),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(SCRATCH_DIR, 'e2e_reports_desktop.png'),
      fullPage: true,
    });

    // Tab 2: Tổng Xuất – Nhập – Tồn dự án
    const projectSummaryPromise = page.waitForResponse(
      res =>
        res.url().includes('/api/warehouse/reports/project-summary') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Tổng Xuất – Nhập – Tồn dự án', exact: true }).click();
    const projectSummaryRes = await projectSummaryPromise;
    expect(projectSummaryRes.status()).toBe(200);

    // Source Type pill transitions
    const sourceFilterGroup = page.getByRole('radiogroup', { name: 'Lọc nguồn vật tư Xuất – Nhập – Tồn' });
    for (const pillLabel of ['Qua kho', 'Xuất thẳng công trình']) {
      const filterResPromise = page.waitForResponse(
        res =>
          res.url().includes('/api/warehouse/reports/project-summary') &&
          res.request().method() === 'GET',
      );
      const pillBtn = sourceFilterGroup.getByRole('radio', { name: pillLabel, exact: true });
      await pillBtn.click();
      const filterRes = await filterResPromise;
      expect(filterRes.status()).toBe(200);
      await expect(pillBtn).toHaveAttribute('aria-checked', 'true');
    }

    // Returning to 'Tất cả nguồn' serves from TanStack Query cache (already fetched on tab open)
    const allBtn = sourceFilterGroup.getByRole('radio', { name: 'Tất cả nguồn', exact: true });
    await allBtn.click();
    await expect(allBtn).toHaveAttribute('aria-checked', 'true');

    // Tab 3: Chi tiết Xuất – Nhập – Tồn dự án
    const projectDetailPromise = page.waitForResponse(
      res =>
        res.url().includes('/api/warehouse/reports/project-detail') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Chi tiết Xuất – Nhập – Tồn dự án', exact: true }).click();
    const projectDetailRes = await projectDetailPromise;
    expect(projectDetailRes.status()).toBe(200);

    // Tab 4: Tổng hợp Kho tổng
    const companyTotalPromise = page.waitForResponse(
      res =>
        res.url().includes('/api/warehouse/reports/company-total') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Tổng hợp Kho tổng', exact: true }).click();
    const companyTotalRes = await companyTotalPromise;
    expect(companyTotalRes.status()).toBe(200);
    for (const colHeader of [
      'Kho tồn',
      'Kho dự án',
      'Kho vật tư phụ',
      'Tổng tồn (Kho tổng)',
    ]) {
      await expect(
        page.getByRole('columnheader', { name: colHeader, exact: true }),
      ).toBeVisible();
    }

    // Export 4-sheet .xlsx
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Xuất Excel (4 sheet)' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.xlsx$/i);

    const savedXlsxPath = path.join(SCRATCH_DIR, download.suggestedFilename());
    await download.saveAs(savedXlsxPath);
    const stats = fs.statSync(savedXlsxPath);
    console.log(`Downloaded ${download.suggestedFilename()} size: ${stats.size} bytes`);
    expect(stats.size).toBeGreaterThan(0);

    // Mobile screenshot
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({
      path: path.join(SCRATCH_DIR, 'e2e_reports_mobile.png'),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
    expect(apiFailures).toEqual([]);
  });

  test('company warehouse stocktake flow (wh-general & wh-factory)', async ({ page }) => {
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const { consoleErrors, apiFailures } = attachErrorTrackers(page);
    const e2eNote = `E2E-KK-FACTORY-${Date.now()}`;
    let createdId: string | undefined;

    try {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto('/stocktake/list');
      await page.getByRole('button', { name: /TẠO MỚI|Tạo phiếu kiểm kê/i }).click();

      const dialog = page.getByRole('dialog', { name: 'Tạo phiếu kiểm kê' });
      await expect(dialog).toBeVisible();

      const warehouseSelect = dialog.locator('select.form-select').first();

      // Select wh-general
      const generalInvPromise = page.waitForResponse(
        res =>
          res.url().includes('/api/stock/warehouse/wh-general') &&
          res.request().method() === 'GET',
      );
      await warehouseSelect.selectOption('wh-general');
      const generalInvRes = await generalInvPromise;
      expect(generalInvRes.status()).toBe(200);

      // Select wh-factory
      const factoryInvPromise = page.waitForResponse(
        res =>
          res.url().includes('/api/stock/warehouse/wh-factory') &&
          res.request().method() === 'GET',
      );
      await warehouseSelect.selectOption('wh-factory');
      const factoryInvRes = await factoryInvPromise;
      expect(factoryInvRes.status()).toBe(200);

      await dialog.getByPlaceholder('Kiểm kê cuối tháng...').fill(e2eNote);

      const autocompleteInput = dialog.locator('.search-autocomplete__input').first();
      if (await autocompleteInput.isVisible()) {
        await pickFirstAutocomplete(page, autocompleteInput);
        await dialog.locator('input[type="number"]').first().fill('1');
      }

      await dialog.getByRole('button', { name: 'Tạo phiếu kiểm kê' }).click();

      const toast = await expectSnackbar(page, /Phiếu kiểm kê KK-\d{4}/);
      const voucherCode = extractVoucherCode(await toast.textContent(), 'KK');
      expect(voucherCode).toBeTruthy();

      const token = await loginToken();
      const stocktakes = await listStocktakes(token);
      createdId = stocktakes.find(s => s.voucherCode === voucherCode)?.id;
      expect(createdId).toBeTruthy();

      const row = page.locator('tr', { has: page.getByRole('cell', { name: voucherCode! }) });
      await expect(row.getByText('Kho vật tư phụ', { exact: true }).first()).toBeVisible();

      await page.screenshot({
        path: path.join(SCRATCH_DIR, 'e2e_stocktake_desktop.png'),
        fullPage: true,
      });

      expect(consoleErrors).toEqual([]);
      expect(apiFailures).toEqual([]);
    } finally {
      if (createdId) {
        const token = await loginToken();
        await cancelStocktake(createdId, token);
      }
    }
  });
});
