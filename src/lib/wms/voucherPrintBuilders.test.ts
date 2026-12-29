import { describe, expect, it } from 'vitest';
import type { Export, Transfer } from '../../types';
import { buildVoucherPrintHtml } from './printVoucher';
import { buildExportPrintPayload, buildTransferPrintPayload } from './voucherPrintBuilders';

const EXPECTED_THREE_SIGNATURES = [
  'Người lập phiếu',
  'Thủ kho (xuất/nhận) / Chỉ huy công trình',
  'Trưởng bộ phận',
];

describe('Wave 2 A.2 voucherPrintBuilders & buildVoucherPrintHtml', () => {
  it('buildExportPrintPayload includes Ghi chú column, line note, and 3 Chị Quỳnh signatures', () => {
    const exp: Export = {
      id: 'exp-1',
      voucherCode: 'XK-2026-077',
      date: '25/12/2026',
      createdAt: '2026-12-25T08:00:00Z',
      customer: 'Công trường Nhơn Trạch 3',
      soCode: 'SO-077',
      project: 'DA-NT3',
      projectName: 'Nhiệt điện Nhơn Trạch 3',
      warehouseId: 'WH-NT3',
      warehouseName: 'Kho Nhơn Trạch 3',
      status: 'approved',
      createdBy: 'Nguyễn Văn A',
      note: 'Xuất lắp dựng khung thép',
      items: [
        {
          productId: 'VT-THEP-I300',
          sku: 'VT-THEP-I300',
          name: 'Thép hình I300',
          qty: 12,
          unit: 'Cây',
          notes: 'Cắt dài 6m tại xưởng & giao cổng số 2',
        },
      ],
    };

    const payload = buildExportPrintPayload(exp, '[DA-NT3] Nhiệt điện Nhơn Trạch 3');
    expect(payload.columns).toEqual(['Vật tư', 'ĐVT', 'SL', 'Ghi chú']);
    expect(payload.lines[0]?.note).toBe('Cắt dài 6m tại xưởng & giao cổng số 2');
    expect(payload.signatures).toEqual(EXPECTED_THREE_SIGNATURES);

    const html = buildVoucherPrintHtml(payload);
    expect(html).toContain('<th>Ghi chú</th>');
    expect(html).toContain('Cắt dài 6m tại xưởng &amp; giao cổng số 2');
    expect(html).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    for (const label of EXPECTED_THREE_SIGNATURES) {
      expect(html).toContain(label);
    }
  });

  it('buildTransferPrintPayload includes exact 3 Chị Quỳnh signatures in HTML output', () => {
    const transfer: Transfer = {
      id: 'tf-1',
      voucherCode: 'CK-2026-088',
      date: '25/12/2026',
      createdAt: '2026-12-25T09:00:00Z',
      fromWarehouseId: 'wh-factory',
      fromWarehouseName: 'Kho vật tư phụ',
      toWarehouseId: 'WH-NT3',
      toWarehouseName: 'Công trình Nhơn Trạch 3',
      project: '',
      projectName: '',
      toProject: 'DA-NT3',
      toProjectName: 'Nhiệt điện Nhơn Trạch 3',
      isFactoryDirectIssue: true,
      exportPurpose: 'lap_dat',
      exportPurposeLabel: 'LẮP ĐẶT',
      status: 'approved',
      createdBy: 'Lê Thị C',
      note: 'Xuất lắp đặt ngoài công trường',
      items: [
        {
          productId: 'VT-BULONG-M16',
          sku: 'VT-BULONG-M16',
          name: 'Bu lông M16x50',
          qty: 200,
          unit: 'Bộ',
        },
      ],
    };

    const payload = buildTransferPrintPayload(transfer);
    expect(payload.signatures).toEqual(EXPECTED_THREE_SIGNATURES);

    const html = buildVoucherPrintHtml(payload);
    expect(html).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    for (const label of EXPECTED_THREE_SIGNATURES) {
      expect(html).toContain(label);
    }
  });
});
