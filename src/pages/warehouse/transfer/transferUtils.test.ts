import { describe, it, expect } from 'vitest';
import type { Transfer } from '../../../types';
import {
  isCrossProjectTransfer,
  isFactoryIssueTransfer,
  isGeneralIssueTransfer,
  isReturnToFactoryTransfer,
  transferModeBadge,
  destinationLabel,
} from './transferUtils';
import { buildTransferPrintPayload } from '../../../lib/wms/voucherPrintBuilders';

function createMockTransfer(overrides: Partial<Transfer> = {}): Transfer {
  return {
    id: 'tf-1',
    voucherCode: 'KC-0001',
    date: '2026-09-23',
    fromWarehouseId: 'w-1',
    fromWarehouseName: 'Kho Liên Hạnh',
    toWarehouseId: 'w-2',
    toWarehouseName: 'Kho trung tâm',
    items: [],
    status: 'approved',
    createdBy: 'admin',
    note: '',
    ...overrides,
  };
}

describe('transferUtils', () => {
  describe('isCrossProjectTransfer', () => {
    it('returns false for returns to general warehouse', () => {
      const tf = createMockTransfer({
        toProject: undefined,
        toProjectName: undefined,
        toWarehouseName: 'Kho trung tâm',
      });
      expect(isCrossProjectTransfer(tf)).toBe(false);
    });

    it('returns true when toProject is set', () => {
      const tf = createMockTransfer({
        toProject: 'DA-INTERFRESH',
        toProjectName: 'INTERFRESH',
      });
      expect(isCrossProjectTransfer(tf)).toBe(true);
    });

    it('returns true when only toProjectName is set', () => {
      const tf = createMockTransfer({
        toProject: undefined,
        toProjectName: 'INTERFRESH',
      });
      expect(isCrossProjectTransfer(tf)).toBe(true);
    });
  });

  describe('destinationLabel', () => {
    it('prioritizes toProjectName', () => {
      const tf = createMockTransfer({
        toProject: 'DA-01',
        toProjectName: 'Dự án Alpha',
      });
      expect(destinationLabel(tf)).toBe('Dự án Alpha');
    });

    it('falls back to toProject if toProjectName missing', () => {
      const tf = createMockTransfer({
        toProject: 'DA-01',
        toProjectName: undefined,
      });
      expect(destinationLabel(tf)).toBe('DA-01');
    });

    it('falls back to toWarehouseName for general return', () => {
      const tf = createMockTransfer({
        toWarehouseName: 'Kho trung tâm',
      });
      expect(destinationLabel(tf)).toBe('Kho trung tâm');
    });

    it('identifies factory-issue and return-factory transfers and returns accurate badges', () => {
      const factoryToProject = createMockTransfer({
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho vật tư phụ',
        toProject: 'DA-VSIP3',
        toProjectName: 'VSIP III',
        isFactoryDirectIssue: false,
      });
      expect(isFactoryIssueTransfer(factoryToProject)).toBe(true);
      expect(isCrossProjectTransfer(factoryToProject)).toBe(false);
      expect(transferModeBadge(factoryToProject).label).toBe('Kho vật tư phụ → Kho dự án');
      expect(destinationLabel(factoryToProject)).toBe('VSIP III');

      const factoryDirect = createMockTransfer({
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho vật tư phụ',
        toProject: 'DA-VSIP3',
        toProjectName: 'VSIP III',
        isFactoryDirectIssue: true,
      });
      expect(transferModeBadge(factoryDirect).label).toBe('Kho vật tư phụ → Công trường');
      expect(destinationLabel(factoryDirect)).toBe('VSIP III (Xuất thẳng)');

      const generalToProject = createMockTransfer({
        fromWarehouseId: 'wh-general',
        fromWarehouseName: 'Kho tồn',
        toProject: 'DA-VSIP3',
        toProjectName: 'VSIP III',
      });
      expect(isGeneralIssueTransfer(generalToProject)).toBe(true);
      expect(transferModeBadge(generalToProject).label).toBe('Kho tồn → Kho dự án');
      expect(destinationLabel(generalToProject)).toBe('VSIP III');

      const returnFactory = createMockTransfer({
        project: 'DA-VSIP3',
        toWarehouseId: 'wh-factory',
        toWarehouseName: 'Kho vật tư phụ',
      });
      expect(isReturnToFactoryTransfer(returnFactory)).toBe(true);
      expect(transferModeBadge(returnFactory).label).toBe('Hoàn trả Kho vật tư phụ');
    });

    it('includes Mục đích xuất in buildTransferPrintPayload for factory-issue vouchers', () => {
      const tf = createMockTransfer({
        voucherCode: 'CK-2026-200',
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho vật tư phụ',
        project: '',
        toProject: 'DA-VSIP3',
        toProjectName: 'VSIP III',
        exportPurpose: 'che_tao',
        exportPurposeLabel: 'CHẾ TẠO',
      });
      const payload = buildTransferPrintPayload(tf);
      expect(payload.fields).toEqual(
        expect.arrayContaining([
          { label: 'Mục đích xuất', value: 'CHẾ TẠO' },
        ]),
      );
    });
  });
});
