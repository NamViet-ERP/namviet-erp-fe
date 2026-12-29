import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import VoucherCodeCell from './VoucherCodeCell';

describe('VoucherCodeCell', () => {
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

  it('renders code + codeBadge -> subline -> creator -> time in exact order with NO avatar', async () => {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(VoucherCodeCell, {
            code: 'KHMH-2026-001',
            to: '/purchasing/plans/KHMH-2026-001',
            voucher: {
              createdAt: '2026-11-10T08:00:00Z',
              createdBy: 'Nguyễn Thị Hương',
            },
            codeBadge: createElement('span', { className: 'test-badge' }, 'v2'),
            subline: createElement('div', { className: 'test-subline' }, 'Có bản sửa: KHMH-2026-001-R2'),
          }),
        ),
      );
    });

    const cell = container.querySelector('.nv-code-cell') as HTMLElement;
    expect(cell).not.toBeNull();
    expect(cell.classList.contains('nv-code-cell--center')).toBe(false);
    expect(cell.querySelector('.nv-approval-actor__avatar')).toBeNull();
    expect(cell.querySelector('.table-user-avatar')).toBeNull();

    const childClasses = [...cell.children].map(el => el.className);
    expect(childClasses).toEqual([
      'nv-code-cell__main',
      'test-subline',
      'nv-code-cell__creator',
      'nv-code-cell__time',
    ]);
    expect(cell.querySelector('.nv-code-cell__main a')?.textContent).toBe('KHMH-2026-001');
    expect(cell.querySelector('.nv-code-cell__main .test-badge')?.textContent).toBe('v2');
    expect(cell.querySelector('.nv-code-cell__creator')?.getAttribute('title')).toBe('Nguyễn Thị Hương');
    expect(cell.querySelector('.nv-code-cell__time')?.textContent).toBeTruthy();
  });

  it('hides placeholder USER creator, respects showCreator=false, supports align="center" and fallbackTimeLabel', async () => {
    await act(async () => {
      root.render(
        createElement(VoucherCodeCell, {
          code: 'KK-2026-009',
          align: 'center',
          voucher: {
            createdBy: 'USER',
          },
          fallbackTimeLabel: '15/11/2026',
        }),
      );
    });

    const cell = container.querySelector('.nv-code-cell.nv-code-cell--center');
    expect(cell).not.toBeNull();
    expect(cell?.querySelector('.entity-code')?.textContent).toBe('KK-2026-009');
    expect(cell?.querySelector('.nv-code-cell__creator')).toBeNull();
    expect(cell?.querySelector('.nv-code-cell__time')?.textContent).toBe('15/11/2026');

    await act(async () => {
      root.render(
        createElement(VoucherCodeCell, {
          code: 'KK-2026-009',
          showCreator: false,
          voucher: {
            createdBy: 'Nguyễn Văn Hùng',
            date: '15/11/2026',
          },
        }),
      );
    });

    expect(container.querySelector('.nv-code-cell__creator')).toBeNull();
    expect(container.querySelector('.nv-code-cell__time')?.textContent).toContain('15/11/2026');
  });
});
