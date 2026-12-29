import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

describe('Living Invariant 3: UI Anti-Slop & Text Wrapping Standards', () => {
  const modalFilePath = path.resolve(
    currentDir,
    '../../components/warehouse/AdminOpeningStockModal.tsx',
  );

  it('AdminOpeningStockModal exists and contains no cramped radio labels', () => {
    expect(fs.existsSync(modalFilePath)).toBe(true);
    const content = fs.readFileSync(modalFilePath, 'utf-8');

    // Invariant 3: Không rớt dòng nhãn radio (phải có whitespace-nowrap hoặc Segmented Switcher)
    expect(content).toContain('whitespace-nowrap');
    expect(content).toMatch(/Segmented.*Switcher/i);

    // Labels for target warehouses must not be isolated single characters or multiline split
    expect(content).not.toMatch(/Kho\s*\n\s*Dự\s*\n\s*Án/);
    expect(content).not.toMatch(/Kho\s*\n\s*Tổng/);
  });

  it('CSS nth-child column-width rules align with current column counts in PurchasePlanCreateLinesTable, EstimateLinesEditor, PurchasePlanDetailLinesTable, and TransferCreateModal', () => {
    const detailCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/purchasing/detail-and-forms.css'),
      'utf-8',
    );
    const voucherCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/voucher-forms.css'),
      'utf-8',
    );
    const estimateCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/purchasing/pricebook-estimates-rfq.css'),
      'utf-8',
    );
    const wmsPanelsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/wms-panels-trees.css'),
      'utf-8',
    );

    // 1. PurchasePlanCreateLinesTable (10 cols: min-width 1260px, 2>=18rem, 4=8.25rem, 5=10rem, 6=11.5rem, 7=9.75rem, 8=10.25rem, 9-10=3rem)
    expect(detailCss).toMatch(/\.pur-create-plan__table\s*\{[^}]*min-width:\s*1260px;/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(2\)[^}]*min-width:\s*18rem/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(4\)[^}]*width:\s*8\.25rem/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(5\)[^}]*width:\s*10rem/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(6\)[^}]*width:\s*11\.5rem/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(7\)[^}]*width:\s*9\.75rem/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(8\)[^}]*width:\s*10\.25rem/);
    expect(detailCss).toMatch(/\.pur-create-plan__table[\s\S]*?:nth-child\(9\),[\s\S]*?:nth-child\(10\)[^}]*width:\s*3rem/);
    expect(voucherCss).toMatch(/\.form-table\.pur-create-plan__table[^{]*?:nth-child\(9\),[^{]*?:nth-child\(10\)[^}]*width:\s*3rem/);
    expect(voucherCss).not.toMatch(/\.form-table\.pur-create-plan__table[^{]*?:nth-child\([78]\)/);

    // 2. EstimateLinesEditor (6 cols: min-width 924px, 3=9.75rem, 4=11rem, 5=Giá dự toán, 6=Xóa)
    expect(estimateCss).toMatch(/\.pur-estimate-edit__table\s*\{[^}]*min-width:\s*924px;/);
    expect(estimateCss).toMatch(/\.pur-estimate-edit__table[\s\S]*?:nth-child\(3\)[^}]*width:\s*9\.75rem/);
    expect(estimateCss).toMatch(/\.pur-estimate-edit__table[\s\S]*?:nth-child\(4\)[^}]*width:\s*11rem/);
    expect(estimateCss).toMatch(/\.pur-estimate-edit__table[\s\S]*?:nth-child\(5\)\s*\{\s*width:\s*12rem/);
    expect(estimateCss).toMatch(/\.pur-estimate-edit__table[\s\S]*?:nth-child\(6\)\s*\{\s*width:\s*3\.5rem/);
    expect(estimateCss).toMatch(/\.pur-estimate-edit__table\s+tbody\s+\.table-cell:nth-child\(5\)\s*\{\s*overflow:\s*visible;/);
    expect(estimateCss).not.toMatch(/\.pur-estimate-edit__table\s+tbody\s+\.table-cell:nth-child\(3\)/);

    // 3. PurchasePlanDetailLinesTable (34 cols: 6=Tên sản phẩm, 7=Quy cách, 12=Ghi chú, 24=Lý do chọn)
    expect(detailCss).toMatch(/\.pur-erp__table--plan\s+td:nth-child\(6\)/);
    expect(detailCss).toMatch(/\.pur-erp__table--plan\s+td:nth-child\(7\)/);
    expect(detailCss).toMatch(/\.pur-erp__table--plan\s+td:nth-child\(12\)/);
    expect(detailCss).toMatch(/\.pur-erp__table--plan\s+td:nth-child\(24\)/);
    expect(detailCss).not.toMatch(/\.pur-erp__table--plan\s+td:nth-child\(11\)/);
    expect(detailCss).not.toMatch(/\.pur-erp__table--plan\s+td:nth-child\(23\)/);

    // 4. TransferCreateModal (.import-items-table--transfer: semantic col widths + :last-child action col)
    expect(wmsPanelsCss).toMatch(/\.import-items-table--transfer\.import-items-table--transfer-priced\s*\{\s*min-width:\s*1040px;\s*\}/);
    expect(wmsPanelsCss).toMatch(/\.import-items-table--transfer\s+\.import-transfer-col-avail\s*\{\s*width:\s*11rem;\s*min-width:\s*11rem;\s*\}/);
    expect(wmsPanelsCss).toMatch(/\.import-items-table--transfer\s+\.import-transfer-col-price\s*\{\s*width:\s*10\.5rem;\s*min-width:\s*10\.5rem;\s*\}/);
    expect(wmsPanelsCss).toMatch(/\.import-items-table--transfer\s+\.import-transfer-col-phase\s*\{\s*width:\s*11\.5rem;\s*min-width:\s*11\.5rem;\s*\}/);
    expect(wmsPanelsCss).toMatch(/\.import-items-table--transfer\s+:is\(th,\s*td\):last-child\s*\{\s*width:\s*40px;\s*\}/);
    expect(wmsPanelsCss).not.toMatch(/\.import-items-table--transfer\s+:is\(th,\s*td\):nth-child\(6\)/);
  });

  it('KPI grid items and button.kpi-card never set height: 100% or min-height: 100% (prevents WebKit/Safari height explosion over tables)', () => {
    const sharedKitCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/shared-kit.css'),
      'utf-8',
    );
    const dashboardChartsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/dashboard-charts.css'),
      'utf-8',
    );
    const purchasingDashboardCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/purchasing/dashboard-and-cockpit.css'),
      'utf-8',
    );
    const cskhCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/cskh.css'),
      'utf-8',
    );
    const componentsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components.css'),
      'utf-8',
    );

    const kpiRuleBlocks: Array<{ label: string; css: string; pattern: RegExp }> = [
      {
        label: 'shared-kit.css (.dashboard-kpi-grid.erp-metrics-strip > *)',
        css: sharedKitCss,
        pattern: /\.dashboard-kpi-grid\.erp-metrics-strip\s*>\s*\*\s*\{[^}]*\}/,
      },
      {
        label: 'dashboard-charts.css (.erp-metrics-strip.warehouse-movement-strip .kpi-card)',
        css: dashboardChartsCss,
        pattern: /\.erp-metrics-strip\.warehouse-movement-strip\s+\.kpi-card\s*\{[^}]*\}/,
      },
      {
        label: 'dashboard-and-cockpit.css (.pur-dash .dashboard-kpi-grid > *)',
        css: purchasingDashboardCss,
        pattern: /\.pur-dash\s+\.dashboard-kpi-grid\s*>\s*\*\s*\{[^}]*\}/,
      },
      {
        label: 'cskh.css (.cskh-desk__kpi-card.kpi-card.card-md)',
        css: cskhCss,
        pattern: /\.cskh-desk__kpi-card\.kpi-card\.card-md\s*\{[^}]*\}/,
      },
      {
        label: 'cskh.css (.cskh-desk__kpi > .cskh-desk__kpi-card)',
        css: cskhCss,
        pattern: /\.cskh-desk__kpi\s*>\s*\.cskh-desk__kpi-card\s*\{[^}]*\}/,
      },
      {
        label: 'cskh.css (.cskh-project__kpi > .cskh-desk__kpi-card)',
        css: cskhCss,
        pattern: /\.cskh-project__kpi\s*>\s*\.cskh-desk__kpi-card\s*\{[^}]*\}/,
      },
    ];

    for (const { label, css, pattern } of kpiRuleBlocks) {
      const matches = [...css.matchAll(new RegExp(pattern.source, 'g'))];
      expect(matches.length, `Expected CSS rule block for ${label}`).toBeGreaterThan(0);
      for (const match of matches) {
        expect(match[0], `${label} must not set height: 100%`).not.toMatch(/\bheight:\s*100%/);
        expect(match[0], `${label} must not set min-height: 100%`).not.toMatch(/\bmin-height:\s*100%/);
      }
    }

    const buttonKpiMatch = componentsCss.match(/\bbutton\.kpi-card\s*\{[^}]*\}/);
    expect(buttonKpiMatch).not.toBeNull();
    if (!buttonKpiMatch) return;
    expect(buttonKpiMatch[0]).toContain('-webkit-appearance: none;');
    expect(buttonKpiMatch[0]).toContain('appearance: none;');
    expect(buttonKpiMatch[0]).toContain('height: auto;');
  });

  it('Project detail KPI strip uses mobileColumns={1}, safe word wrapping, and regular space before VNĐ to prevent clipping and mid-word VNĐ wrap', () => {
    const componentsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components.css'),
      'utf-8',
    );
    const wmsPanelsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/wms-panels-trees.css'),
      'utf-8',
    );

    const globalKpiValue = componentsCss.match(/\.kpi-card__value\s*\{[^}]*\}/);
    expect(globalKpiValue?.[0]).toContain('overflow-wrap: break-word;');

    const projectStatValue = wmsPanelsCss.match(
      /\.project-detail-page\s+\.project-detail-stat-grid\s+\.kpi-card__value\s*\{[^}]*\}/,
    );
    expect(projectStatValue).not.toBeNull();
    expect(projectStatValue?.[0]).toContain('font-size: clamp(0.9rem, 1.15vw, 1.3rem);');
    expect(projectStatValue?.[0]).toContain('overflow-wrap: break-word;');
    expect(projectStatValue?.[0]).toContain('word-break: normal;');
    expect(projectStatValue?.[0]).not.toContain('word-break: keep-all');
    expect(projectStatValue?.[0]).not.toContain('overflow-wrap: normal');

    for (const relPath of [
      '../../pages/warehouse/ProjectDetailPage.tsx',
      '../../pages/operations/OperationsProjectDetailPage.tsx',
      '../../components/warehouse/ProjectBudgetTab.tsx',
    ]) {
      const source = fs.readFileSync(path.resolve(currentDir, relPath), 'utf-8');
      expect(source, `${relPath} must use mobileColumns={1} on .project-detail-stat-grid`).toMatch(
        /<MetricsStrip[^>]*mobileColumns=\{1\}[^>]*className="[^"]*project-detail-stat-grid/,
      );
    }
  });

  it('Wave 2 anti-slop: PO lines table uses semantic column classes (no :nth-child), Export lines keep notes column wide, Print preserves 3 signatures, and Import VAT obeys showPrices', () => {
    const detailCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/purchasing/detail-and-forms.css'),
      'utf-8',
    );
    expect(detailCss).not.toMatch(/\.pur-detail__lines-table--po\s+(th|td):nth-child\(/);
    expect(detailCss).toContain('.pur-po-cell--name');
    expect(detailCss).toContain('.pur-po-col--vat');
    expect(detailCss).toContain('.pur-po-cell--note');

    const wmsPanelsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/wms-panels-trees.css'),
      'utf-8',
    );
    const exportTableMatch = wmsPanelsCss.match(/\.import-items-table--export\s*\{[^}]*\}/);
    expect(exportTableMatch?.[0]).toContain('min-width: 760px;');
    expect(wmsPanelsCss).toContain('.import-export-col-notes');

    const printBuilders = fs.readFileSync(
      path.resolve(currentDir, '../../lib/wms/voucherPrintBuilders.ts'),
      'utf-8',
    );
    expect(printBuilders).toContain('Người lập phiếu');
    expect(printBuilders).toContain('Thủ kho (xuất/nhận) / Chỉ huy công trình');
    expect(printBuilders).toContain('Trưởng bộ phận');

    const settlementTable = fs.readFileSync(
      path.resolve(currentDir, '../../pages/warehouse/import/ImportDetailSettlementTable.tsx'),
      'utf-8',
    );
    expect(settlementTable).toMatch(/displayPrices\s*\?[\s\S]*VAT \(%\)/);
    expect(settlementTable).toMatch(/displayPrices\s*\?[\s\S]*Tổng sau VAT/);
  });

  it('Unified ApprovalActorBlock & VoucherCodeCell invariant: all actor cells use ApprovalActorBlock, all Column 1 code cells use VoucherCodeCell, and PO nth-child widths align to Col 1/2', () => {
    const actorTables = [
      '../../pages/purchasing/plans/PurchasePlansTable.tsx',
      '../../pages/purchasing/orders/PurchaseOrdersTable.tsx',
      '../../pages/purchasing/payments/PurchasePaymentsTable.tsx',
      '../../components/warehouse/VoucherStatusCell.tsx',
      '../../pages/warehouse/defects/DefectStatusCell.tsx',
      '../../pages/suppliers/payables/PayablesBoard.tsx',
    ];

    for (const relPath of actorTables) {
      const source = fs.readFileSync(path.resolve(currentDir, relPath), 'utf-8');
      expect(source, `${relPath} must import ApprovalActorBlock`).toMatch(/import\s+ApprovalActorBlock\s+from/);
      expect(source, `${relPath} must render <ApprovalActorBlock`).toContain('<ApprovalActorBlock');
      expect(source, `${relPath} must not retain pur-plan-status-meta drift`).not.toContain('pur-plan-status-meta');
    }

    const codeCellTables = [
      '../../pages/warehouse/import/ImportTable.tsx',
      '../../pages/warehouse/export/ExportTable.tsx',
      '../../pages/warehouse/transfer/TransferTable.tsx',
      '../../pages/warehouse/materialReturn/ExportReturnTable.tsx',
      '../../pages/warehouse/defects/DefectsTable.tsx',
      '../../pages/stocktake/StocktakeListPage.tsx',
      '../../pages/purchasing/plans/PurchasePlansTable.tsx',
      '../../pages/purchasing/orders/PurchaseOrdersTable.tsx',
      '../../pages/purchasing/payments/PurchasePaymentsTable.tsx',
      '../../pages/purchasing/estimates/EstimatesListTable.tsx',
      '../../pages/purchasing/contracts/PurchaseContractsTable.tsx',
      '../../pages/purchasing/warranties/WarrantyComplaintsPanel.tsx',
      '../../pages/purchasing/purchaseOrderDetail/PoRelatedImportsSection.tsx',
    ];

    for (const relPath of codeCellTables) {
      const source = fs.readFileSync(path.resolve(currentDir, relPath), 'utf-8');
      expect(source, `${relPath} must import VoucherCodeCell`).toMatch(/import\s+VoucherCodeCell\s+from/);
      expect(source, `${relPath} must render <VoucherCodeCell`).toContain('<VoucherCodeCell');
      expect(source, `${relPath} must not retain table-user-avatar creator drift`).not.toContain('table-user-avatar');
    }

    const plansAndOrdersCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/purchasing/plans-and-orders.css'),
      'utf-8',
    );
    expect(plansAndOrdersCss).toMatch(/\.pur-erp__table--po\s+th:nth-child\(1\)/);
    expect(plansAndOrdersCss).toMatch(/\.pur-erp__table--po\s+td:nth-child\(1\)/);
    expect(plansAndOrdersCss).toMatch(/\.pur-erp__table--po\s+th:nth-child\(2\)/);
    expect(plansAndOrdersCss).toMatch(/\.pur-erp__table--po\s+td:nth-child\(2\)/);
    expect(plansAndOrdersCss).not.toMatch(/\.pur-erp__table--po\s+(?:th|td):nth-child\(3\)/);
  });

  it('PO list table prevents 1920x1080 horizontal overflow and keeps 1-line approver names across KHMH, PO, and WMS', () => {
    const tableActorsCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/components/table-actors.css'),
      'utf-8',
    );
    expect(tableActorsCss).toMatch(/\.nv-approval-actor__user\s*\{[^}]*max-width:\s*11\.5rem;/);
    expect(tableActorsCss).toMatch(
      /\.nv-approval-actor--center\s+\.nv-approval-actor__user\s*\{[^}]*max-width:\s*min\(11\.5rem,\s*100%\);/,
    );

    const plansAndOrdersCss = fs.readFileSync(
      path.resolve(currentDir, '../../styles/modules/purchasing/plans-and-orders.css'),
      'utf-8',
    );
    expect(plansAndOrdersCss).toMatch(/\.pur-erp--po\s+\.pur-erp__table--po\s*\{[^}]*min-width:\s*1280px;/);
    expect(plansAndOrdersCss).toMatch(
      /\.pur-erp--po\s+\.pur-erp__table--po\s+\.pur-erp__td-project\s*\{[^}]*min-width:\s*10rem;[^}]*max-width:\s*18rem;/,
    );
    expect(plansAndOrdersCss).toMatch(
      /\.pur-erp--po\s+\.pur-erp__table--po\s+th:nth-child\(1\),[\s\S]*?td:nth-child\(1\)\s*\{[^}]*min-width:\s*8\.75rem;[^}]*width:\s*8\.75rem;/,
    );
    expect(plansAndOrdersCss).toMatch(
      /\.pur-erp--po\s+\.pur-erp__table--po\s+th:nth-child\(2\),[\s\S]*?td:nth-child\(2\)\s*\{[^}]*min-width:\s*6\.75rem;[^}]*width:\s*6\.75rem;/,
    );
    expect(plansAndOrdersCss).toMatch(
      /\.pur-erp--po\s+\.pur-erp__table--po\s+thead\s+th\.pur-erp__th-status,[\s\S]*?\.erp-table-shell__sticky-table\.pur-erp__table--po\s+thead\s+th\.pur-erp__th-status\s*\{[^}]*white-space:\s*normal;[^}]*line-height:\s*1\.25;[^}]*min-width:\s*6\.25rem;[^}]*max-width:\s*7\.75rem;/,
    );
    expect(plansAndOrdersCss).toMatch(
      /\.pur-erp--po\s+\.pur-erp__table--po\s+\.pur-erp__td-status\s*\{[^}]*min-width:\s*6\.25rem;/,
    );
    expect(plansAndOrdersCss).toMatch(
      /thead\s+th\.pur-erp__th-status--approval[\s\S]*?\.pur-erp__td-status--approval[\s\S]*?\{[^}]*min-width:\s*11\.25rem;[^}]*max-width:\s*none;[^}]*white-space:\s*nowrap;/,
    );

    const poTableSource = fs.readFileSync(
      path.resolve(currentDir, '../../pages/purchasing/orders/PurchaseOrdersTable.tsx'),
      'utf-8',
    );
    expect(poTableSource).toContain('<th className="pur-erp__th-status pur-erp__th-status--approval">Trạng thái</th>');
    expect(poTableSource).toContain('className="pur-erp__td-status pur-erp__td-status--approval"');
  });
});
