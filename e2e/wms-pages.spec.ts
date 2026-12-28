import { test, expect } from '@playwright/test';

const wmsPages: Array<{ path: string; title: string | RegExp }> = [
  { path: '/warehouse/dashboard-warehouse', title: 'Tổng quan kho hàng' },
  { path: '/warehouse/projects', title: 'Kho dự án' },
  { path: '/warehouse/stock', title: 'Tồn kho' },
  { path: '/warehouse/import', title: 'Nhập kho' },
  { path: '/warehouse/export', title: 'Xuất kho' },
  { path: '/warehouse/transfer', title: 'Chuyển kho' },
  { path: '/warehouse/material-return', title: 'Hoàn trả vật tư' },
  { path: '/warehouse/materials', title: 'Danh mục vật tư' },
  { path: '/warehouse/reports', title: 'Báo cáo kho' },
  { path: '/warehouse/settings/material-categories', title: 'Cây vật tư' },
  { path: '/warehouse/settings/material-units', title: 'Đơn vị tính' },
  { path: '/warehouse/defects', title: 'Hàng lỗi và Bảo hành' },
  { path: '/warehouse/arrival-plans', title: 'Kế hoạch hàng về' },
  { path: '/stocktake/list', title: /KIỂM KÊ KHO DỰ ÁN/i },
];

test.describe('WMS pages', () => {
  for (const { path, title } of wmsPages) {
    test(`loads ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    });
  }

  test('dashboard shows KPI cards', async ({ page }) => {
    await page.goto('/warehouse/dashboard-warehouse');
    await expect(page.getByText('Tồn tất cả kho')).toBeVisible();
    await expect(page.getByText('Tổng giá trị')).toBeVisible();
    await expect(page.getByText('Kho dự án hoạt động')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Xu hướng Nhập / Xuất' })).toBeVisible();
  });

  test('stock matrix table renders', async ({ page }) => {
    await page.goto('/warehouse/stock');
    await expect(page.getByRole('columnheader', { name: 'Mã vật tư' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Tên vật tư' })).toBeVisible();
  });

  test('project warehouse stock tab displays updated columns without Tồn tối thiểu', async ({ page }) => {
    await page.goto('/warehouse/projects');
    const rows = page.locator('table.project-warehouse-table tbody tr.table-row');
    await expect(rows.first()).toBeVisible();

    const nonZeroRows = rows.filter({
      hasNot: page.locator('td.project-col-count', { hasText: /^0$/ }),
    });
    const targetRow = (await nonZeroRows.count()) > 0 ? nonZeroRows.first() : rows.first();
    await targetRow.click();
    await expect(page).toHaveURL(/\/warehouse\/projects\/.+/);

    const stockTable = page.locator('table.project-detail-stock-table');
    const emptyState = page.getByText('Chưa có vật tư tại kho dự án');
    await expect(stockTable.or(emptyState)).toBeVisible();

    if (await stockTable.isVisible()) {
      for (const header of ['SL dự toán', 'SL KHMH', 'Nhập thực tế', 'SL chưa nhập', 'Xuất thực tế', 'Tồn thực tế']) {
        await expect(stockTable.getByRole('columnheader', { name: header, exact: true })).toBeVisible();
      }
      await expect(stockTable.getByRole('columnheader', { name: 'Tồn tối thiểu' })).toHaveCount(0);
    }
    await expect(page.getByText('mặt hàng đang dưới tồn tối thiểu')).toHaveCount(0);
  });
});
