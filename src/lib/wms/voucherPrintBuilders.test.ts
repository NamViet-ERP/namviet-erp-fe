import { describe, expect, it } from 'vitest';
import type { Export, ExportReturn, Import, Transfer } from '../../types';
import { buildVoucherPrintHtml } from './printVoucher';
import {
  buildExportPrintPayload,
  buildExportReturnPrintPayload,
  buildImportPrintPayload,
  buildTransferPrintPayload,
} from './voucherPrintBuilders';

const EXPECTED_THREE_SIGNATURES = [
  'Người lập phiếu',
  'Thủ kho (xuất/nhận) / Chỉ huy công trình',
  'Trưởng bộ phận',
];

describe('Wave 2 A.2 & Creator Traceability voucherPrintBuilders & buildVoucherPrintHtml', () => {
  it('buildExportPrintPayload includes Ghi chú column, line note, 3 signatures, signatureNames, and Người duyệt when approved', () => {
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
      approvedBy: 'Trần Thủ Kho',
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
    expect(payload.signatureNames).toEqual(['Nguyễn Văn A', undefined, undefined]);
    expect(payload.fields).toContainEqual({ label: 'Người duyệt', value: 'Trần Thủ Kho' });

    const html = buildVoucherPrintHtml(payload);
    expect(html).toContain('<th>Ghi chú</th>');
    expect(html).toContain('Cắt dài 6m tại xưởng &amp; giao cổng số 2');
    expect(html).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(html).toContain('<div class="signature-name">Nguyễn Văn A</div>');
    expect(html).toContain('<span>Người duyệt</span><strong>Trần Thủ Kho</strong>');
    for (const label of EXPECTED_THREE_SIGNATURES) {
      expect(html).toContain(label);
    }

    const pendingPayload = buildExportPrintPayload({ ...exp, status: 'pending' }, '[DA-NT3] Nhiệt điện Nhơn Trạch 3');
    expect(pendingPayload.fields.some(f => f.label === 'Người duyệt')).toBe(false);
  });

  it('buildTransferPrintPayload includes exact 3 signatures, signatureNames, and Người duyệt when approved', () => {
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
      approvedBy: 'Phạm Duyệt Kho',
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
    expect(payload.signatureNames).toEqual(['Lê Thị C', undefined, undefined]);
    expect(payload.fields).toContainEqual({ label: 'Người duyệt', value: 'Phạm Duyệt Kho' });

    const html = buildVoucherPrintHtml(payload);
    expect(html).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(html).toContain('<div class="signature-name">Lê Thị C</div>');
    expect(html).toContain('<span>Người duyệt</span><strong>Phạm Duyệt Kho</strong>');
    for (const label of EXPECTED_THREE_SIGNATURES) {
      expect(html).toContain(label);
    }

    const emptySigHtml = buildVoucherPrintHtml({
      ...payload,
      signatureNames: ['  ', undefined, undefined],
    });
    expect(emptySigHtml).not.toContain('<div class="signature-name">');
  });

  it('buildImportPrintPayload and buildExportReturnPrintPayload include Người duyệt only when approved with approver name', () => {
    const imp: Import = {
      id: 'imp-1',
      voucherCode: 'NK-2026-011',
      date: '26/12/2026',
      createdAt: '2026-12-26T08:00:00Z',
      supplier: 'Thép Hòa Phát',
      referenceCode: 'PO-2026-011',
      totalValue: 10_000_000,
      status: 'approved',
      warehouseApproval: 'approved',
      approvedBy: 'Trần Minh Quang',
      warehouseKeeper: 'Trần Minh Quang',
      createdBy: 'Nguyễn Văn Thành',
      note: 'Đủ chứng từ',
      warehouseId: 'WH-1',
      project: 'DA-1',
      items: [],
    };
    expect(buildImportPrintPayload(imp, 'DA-1').fields).toContainEqual({
      label: 'Người duyệt',
      value: 'Trần Minh Quang',
    });
    expect(buildImportPrintPayload({ ...imp, status: 'pending' }, 'DA-1').fields.some(f => f.label === 'Người duyệt')).toBe(false);

    const ret: ExportReturn = {
      id: 'ret-1',
      voucherCode: 'HT-2026-005',
      date: '26/12/2026',
      createdAt: '2026-12-26T10:00:00Z',
      sourceExportId: 'exp-1',
      sourceExportCode: 'XK-2026-077',
      project: 'DA-1',
      projectName: 'Dự án 1',
      status: 'approved',
      createdBy: 'Lê Hoàng Nam',
      approvedBy: 'Trần Minh Quang',
      note: 'Hoàn trả thừa',
      items: [],
    };
    expect(buildExportReturnPrintPayload(ret, 'Dự án 1').fields).toContainEqual({
      label: 'Người duyệt',
      value: 'Trần Minh Quang',
    });
    expect(buildExportReturnPrintPayload({ ...ret, approvedBy: '' }, 'Dự án 1').fields.some(f => f.label === 'Người duyệt')).toBe(false);
  });
});
