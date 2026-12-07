import { describe, it, expect } from 'vitest';
import { hasPermission, hasAnyPermission } from '../../lib/permissions';

describe('Living Invariant 2: Purchasing Plan & Project Access Rights', () => {
  it('ensures purchasing plan creators and viewers have project view permissions in their profile', () => {
    // Procurement and Purchasing roles must include project access to select target projects
    const purchasingOfficerPermissions = [
      'purchasing.dashboard.view',
      'purchasing.plans.view',
      'purchasing.plans.create',
      'purchasing.plans.update',
      'wms.projects.view:all',
    ];

    expect(hasPermission(purchasingOfficerPermissions, 'purchasing.plans.create')).toBe(true);
    expect(hasPermission(purchasingOfficerPermissions, 'purchasing.plans.view')).toBe(true);
    expect(hasPermission(purchasingOfficerPermissions, 'wms.projects.view:all')).toBe(true);
  });

  it('allows access to active project resources when checking required project permissions', () => {
    const purchasingPermissions = [
      'purchasing.plans.create',
      'purchasing.plans.view',
      'wms.projects.view:all',
    ];

    const canViewProjects = hasAnyPermission(purchasingPermissions, [
      'wms.projects.view:all',
      'wms.projects.view:own',
    ]);
    expect(canViewProjects).toBe(true);
  });

  it('denies project view access if user lacks wms.projects.view permissions', () => {
    const unprivilegedPermissions = ['purchasing.plans.create'];
    expect(hasPermission(unprivilegedPermissions, 'wms.projects.view:all')).toBe(false);
  });

  it('enforces 2-level PO approval separation across Procurement, Procurement_Lead, Department_Manager, BOD, and Procurement_Boss', () => {
    const procurementStaff = ['purchasing.orders.view', 'purchasing.orders.create', 'purchasing.orders.submit'];
    const procurementLead = ['purchasing.orders.view', 'purchasing.orders.submit', 'purchasing.orders.approve_l1', 'purchasing.orders.reject'];
    const l2Approver = ['purchasing.orders.view', 'purchasing.orders.approve_l2', 'purchasing.orders.reject'];

    expect(hasPermission(procurementStaff, 'purchasing.orders.submit')).toBe(true);
    expect(hasPermission(procurementStaff, 'purchasing.orders.approve_l1')).toBe(false);
    expect(hasPermission(procurementStaff, 'purchasing.orders.approve_l2')).toBe(false);

    expect(hasPermission(procurementLead, 'purchasing.orders.approve_l1')).toBe(true);
    expect(hasPermission(procurementLead, 'purchasing.orders.reject')).toBe(true);
    expect(hasPermission(procurementLead, 'purchasing.orders.approve_l2')).toBe(false);

    expect(hasPermission(l2Approver, 'purchasing.orders.approve_l2')).toBe(true);
    expect(hasPermission(l2Approver, 'purchasing.orders.reject')).toBe(true);
    expect(hasPermission(l2Approver, 'purchasing.orders.approve_l1')).toBe(false);
  });
});
