import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import VoucherStatusCell, { VoucherApprovalDetail } from './VoucherStatusCell';

describe('VoucherStatusCell & VoucherApprovalDetail', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  it('renders centered Badge + ApprovalActorBlock for approved vouchers', async () => {
    await act(async () => {
      root.render(
        createElement(VoucherStatusCell, {
          status: 'approved',
          voucherKind: 'import',
          approvedBy: 'Trần Minh Quang',
          approvedAt: '2026-12-10T09:00:00Z',
        }),
      );
    });

    const cell = container.querySelector('.nv-approval-cell.nv-approval-cell--center');
    expect(cell).not.toBeNull();
    expect(cell?.textContent).toContain('Nhập thực tế');
    expect(cell?.querySelector('.nv-approval-actor.nv-approval-actor--center')).not.toBeNull();
    expect(cell?.querySelector('.nv-approval-actor__avatar')?.textContent).toBe('TQ');
    expect(cell?.querySelector('.nv-approval-actor__name')?.textContent).toBe('Trần Minh Quang');
    expect(cell?.querySelector('.nv-approval-actor__time')?.textContent).toBeTruthy();
  });

  it('hides ApprovalActorBlock for pending vouchers and preserves VoucherApprovalDetail output', async () => {
    await act(async () => {
      root.render(
        createElement(VoucherStatusCell, {
          status: 'pending',
          voucherKind: 'export',
          approvedBy: 'Trần Minh Quang',
          approvedAt: '2026-12-10T09:00:00Z',
        }),
      );
    });

    expect(container.textContent).toContain('Xuất dự kiến');
    expect(container.querySelector('.nv-approval-actor')).toBeNull();

    await act(async () => {
      root.render(
        createElement(VoucherApprovalDetail, {
          status: 'approved',
          approvedBy: 'Trần Minh Quang',
          approvedAt: '2026-12-10T09:00:00Z',
        }),
      );
    });

    expect(container.textContent).toContain('Duyệt lúc:');
    expect(container.textContent).toContain('Người duyệt:');
    expect(container.textContent).toContain('Trần Minh Quang');
  });
});
