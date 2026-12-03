import { describe, it, expect } from 'vitest';
import type { Transfer } from '../../../types';
import {
  isCrossProjectTransfer,
  isFactoryIssueTransfer,
  isReturnToFactoryTransfer,
  transferModeBadge,
  destinationLabel,
} from './transferUtils';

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
        fromWarehouseName: 'Kho Nhà máy (Vật tư phụ)',
        toProject: 'DA-VSIP3',
        toProjectName: 'VSIP III',
        isFactoryDirectIssue: false,
      });
      expect(isFactoryIssueTransfer(factoryToProject)).toBe(true);
      expect(isCrossProjectTransfer(factoryToProject)).toBe(false);
      expect(transferModeBadge(factoryToProject).label).toBe('Kho Nhà máy → Kho Dự án');
      expect(destinationLabel(factoryToProject)).toBe('VSIP III');

      const factoryDirect = createMockTransfer({
        fromWarehouseId: 'wh-factory',
        fromWarehouseName: 'Kho Nhà máy (Vật tư phụ)',
        toProject: 'DA-VSIP3',
        toProjectName: 'VSIP III',
        isFactoryDirectIssue: true,
      });
      expect(transferModeBadge(factoryDirect).label).toBe('Nhà máy → Công trường');
      expect(destinationLabel(factoryDirect)).toBe('VSIP III (Xuất thẳng)');

      const returnFactory = createMockTransfer({
        project: 'DA-VSIP3',
        toWarehouseId: 'wh-factory',
        toWarehouseName: 'Kho Nhà máy (Vật tư phụ)',
      });
      expect(isReturnToFactoryTransfer(returnFactory)).toBe(true);
      expect(transferModeBadge(returnFactory).label).toBe('Hoàn trả Nhà máy');
    });
  });
});
