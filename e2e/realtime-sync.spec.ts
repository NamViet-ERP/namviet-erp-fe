import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { test, expect, type Page } from '@playwright/test';
import { deleteImport, loginToken, type VoucherApiDto } from './helpers/api';
import { expectSnackbar } from './helpers/ui';
import {
  createPoImportFixture,
  fixtureRequest,
  type PurchasingFixture,
} from './helpers/purchasingFixtures';

const today = () => new Date().toISOString().slice(0, 10);

async function createPlacedPoFixtureTwoLevel(token: string): Promise<PurchasingFixture> {
  const suffix = randomUUID().slice(0, 8);
  const [user, categories, units] = await Promise.all([
    fixtureRequest<{ id: string }>(token, 'GET', '/api/auth/me'),
    fixtureRequest<Array<{ id: number; level: number }>>(token, 'GET', '/api/categories'),
    fixtureRequest<Array<{ name: string; isActive: boolean }>>(token, 'GET', '/api/material-units'),
  ]);
  const category = categories.find(item => item.level >= 2);
  const unit = units.find(item => item.isActive);
  if (!category || !unit) {
    throw new Error('The local test seed must include a material category and an active unit.');
  }
  const projectCode = `E2E-WMS-${suffix}`;
  const projectName = `E2E WMS ${suffix}`;
  const materialCode = `E2E-MAT-${suffix}`;
  const materialName = `E2E material ${suffix}`;
  await fixtureRequest(token, 'POST', '/api/warehouse/projects', {
    projectCode,
    projectName,
    projectType: 'Project',
    pmId: user.id,
    pmName: 'E2E administrator',
    startDate: today(),
    materialBudget: 100_000_000,
    stage: 'procurement',
  });
  await fixtureRequest(token, 'POST', '/api/warehouse/materials', {
    materialCode,
    materialName,
    categoryId: category.id,
    unit: unit.name,
    isConsumable: false,
    ceilingPrice: 1000,
  });
  const supplier = await fixtureRequest<{ id: number; supplierName: string }>(
    token,
    'POST',
    '/api/warehouse/suppliers',
    {
      supplierCode: `E2E-NCC-${suffix}`,
      supplierName: `E2E supplier ${suffix}`,
      maxDebtDays: 30,
    },
  );
  await fixtureRequest(token, 'POST', `/api/warehouse/suppliers/${supplier.id}/approve`);
  const quantity = 10;
  const plan = await fixtureRequest<{ code: string; lines: Array<{ id: number }> }>(
    token,
    'POST',
    '/api/purchasing/plans',
    {
      projectCode,
      kind: 'plan',
      note: 'Isolated E2E WMS fixture',
      lines: [
        {
          materialCode,
          productName: materialName,
          unit: unit.name,
          quantity,
          budgetUnitPrice: 1000,
          budgetAmount: 10_000,
          selectedUnitPrice: 1000,
          selectedAmount: 10_000,
          selectedSupplierName: supplier.supplierName,
        },
      ],
    },
  );
  for (const action of ['submit', 'approve-l1', 'approve-l2']) {
    await fixtureRequest(token, 'POST', `/api/purchasing/plans/${plan.code}/${action}`);
  }
  const order = await fixtureRequest<{ code: string; lines: Array<{ id: number }> }>(
    token,
    'POST',
    '/api/purchasing/orders',
    {
      planCode: plan.code,
      supplierId: supplier.id,
      orderDate: today(),
      note: 'Isolated E2E WMS fixture',
      lines: [{ planLineId: plan.lines[0].id, qty: quantity, unitPrice: 1000 }],
      installments: [{ stageNumber: 1, percent: 100, requiredDocTypes: ['INVOICE'] }],
    },
  );
  for (const action of ['submit', 'approve-l1', 'approve-l2', 'place']) {
    await fixtureRequest(token, 'POST', `/api/purchasing/orders/${order.code}/${action}`);
  }
  return {
    projectCode,
    projectName,
    materialCode,
    materialName,
    unit: unit.name,
    orderCode: order.code,
    orderLineId: order.lines[0].id,
    quantity,
  };
}

interface ErrorCollectors {
  pageErrors: string[];
  consoleErrors: string[];
  badHttpResponses: string[];
}

function attachErrorCollectors(
  targetPage: Page,
  label: string,
  collectors: ErrorCollectors,
): void {
  targetPage.on('pageerror', err => {
    collectors.pageErrors.push(`[${label}] ${err.message}`);
  });
  targetPage.on('console', msg => {
    if (msg.type() === 'error') {
      collectors.consoleErrors.push(`[${label}] ${msg.text()}`);
    }
  });
  targetPage.on('response', res => {
    if (res.status() >= 400) {
      collectors.badHttpResponses.push(
        `[${label}] ${res.status()} ${res.request().method()} ${res.url()}`,
      );
    }
  });
}

test('cancelling a PO in Procurement closes open NK modal and removes NK row in Warehouse without reload', async ({
  page,
  context,
}) => {
  const collectors: ErrorCollectors = {
    pageErrors: [],
    consoleErrors: [],
    badHttpResponses: [],
  };
  const screenshotDir = process.env.E2E_SCREENSHOT_DIR?.trim();
  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  attachErrorCollectors(page, 'TabA-Warehouse', collectors);

  const token = await loginToken();
  const fixture = await createPlacedPoFixtureTwoLevel(token);
  let voucher: VoucherApiDto | undefined;

  try {
    // Tab A (Kho)
    await page.setViewportSize({ width: 1920, height: 1080 });
    const negotiatePromise = page.waitForResponse(
      res => res.url().includes('/hubs/activity/negotiate') && res.status() === 200,
    );
    await page.goto('/warehouse/import');
    await Promise.all([
      expect(page.getByRole('heading', { name: 'Nhập kho' })).toBeVisible(),
      negotiatePromise,
    ]);
    await page.waitForTimeout(500);

    // Create and submit NK voucher via API while Tab A is already open
    voucher = await createPoImportFixture(token, fixture, 'pending');

    // Verify Tab A receives the new pending NK live without reloading
    const nkRow = page.locator('tr').filter({ hasText: voucher.voucherCode }).first();
    await expect(nkRow).toBeVisible({ timeout: 15_000 });

    // Click NK row in Tab A to open ImportDetailModal
    await nkRow.click();
    const detailDialog = page.getByRole('dialog');
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog).toContainText(voucher.voucherCode);

    if (screenshotDir) {
      await page.screenshot({
        path: path.join(screenshotDir, 'e2e-realtime-before-cancel-desktop.png'),
        fullPage: true,
      });
    }

    // Tab B (Cung ứng)
    const tabB = await context.newPage();
    try {
      await tabB.setViewportSize({ width: 1920, height: 1080 });
      attachErrorCollectors(tabB, 'TabB-Procurement', collectors);

      await tabB.goto(`/purchasing/orders/${encodeURIComponent(fixture.orderCode)}`);
      await tabB.getByRole('button', { name: 'Hủy PO' }).click();
      await tabB
        .getByPlaceholder('Lý do hủy PO (tuỳ chọn)')
        .fill('Kiểm thử đồng bộ realtime hủy PO');

      const cancelRespPromise = tabB.waitForResponse(
        res => res.request().method() === 'POST' && res.url().includes('/cancel'),
      );
      await tabB.getByRole('button', { name: 'Xác nhận hủy PO' }).click();
      const cancelResp = await cancelRespPromise;
      expect(cancelResp.ok(), await cancelResp.text()).toBeTruthy();

      // Assert Tab A reacts live WITHOUT page.reload()
      const expectedToast = `Phiếu nhập kho ${voucher.voucherCode} đã bị hủy.`;
      const [, snackbar] = await Promise.all([
        expect(detailDialog).toBeHidden({ timeout: 15_000 }),
        expectSnackbar(page, expectedToast),
      ]);
      await expect(snackbar).toHaveText(expectedToast);
      await expect(snackbar).not.toContainText('bởi người khác');
      await expect(snackbar).not.toContainText('Nguyễn Văn A');
      await expect(page.locator('tr').filter({ hasText: voucher.voucherCode })).toHaveCount(0, {
        timeout: 15_000,
      });

      if (screenshotDir) {
        await page.screenshot({
          path: path.join(screenshotDir, 'e2e-realtime-after-cancel-desktop.png'),
          fullPage: true,
        });
      }

      await page.setViewportSize({ width: 375, height: 812 });
      await page.waitForTimeout(300);
      if (screenshotDir) {
        await page.screenshot({
          path: path.join(screenshotDir, 'e2e-realtime-after-cancel-mobile.png'),
          fullPage: true,
        });
      }
    } finally {
      await tabB.close();
    }

    expect(collectors.pageErrors, collectors.pageErrors.join('\n')).toEqual([]);
    expect(collectors.consoleErrors, collectors.consoleErrors.join('\n')).toEqual([]);
    expect(collectors.badHttpResponses, collectors.badHttpResponses.join('\n')).toEqual([]);
  } finally {
    if (voucher) {
      await deleteImport(voucher.id, token).catch(() => undefined);
    }
  }
});
