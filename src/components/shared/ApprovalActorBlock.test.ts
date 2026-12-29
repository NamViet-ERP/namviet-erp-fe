import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ApprovalActorBlock, { getActorInitials } from './ApprovalActorBlock';

describe('getActorInitials', () => {
  it('handles empty, single-word, and multi-word names', () => {
    expect(getActorInitials('')).toBe('?');
    expect(getActorInitials('   ')).toBe('?');
    expect(getActorInitials('An')).toBe('AN');
    expect(getActorInitials('B')).toBe('B');
    expect(getActorInitials('Minh')).toBe('MI');
    expect(getActorInitials('Nguyễn Văn An')).toBe('NA');
    expect(getActorInitials('  Trần   Thị   Bình  ')).toBe('TB');
  });
});

describe('ApprovalActorBlock', () => {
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

  it('returns null when both name and at are empty', async () => {
    await act(async () => {
      root.render(createElement(ApprovalActorBlock, { levelLabel: 'Cấp 1', name: '  ', at: null }));
    });
    expect(container.innerHTML).toBe('');
  });

  it('renders levelLabel, circular initials avatar with tooltip, name, and formatted time', async () => {
    await act(async () => {
      root.render(
        createElement(ApprovalActorBlock, {
          levelLabel: 'Cấp 1',
          name: 'Nguyễn Văn An',
          at: '2026-11-15T08:30:00Z',
        }),
      );
    });

    const actor = container.querySelector('.nv-approval-actor') as HTMLElement;
    expect(actor).not.toBeNull();
    expect(actor.classList.contains('nv-approval-actor--center')).toBe(false);
    expect(actor.querySelector('.nv-approval-actor__level')?.textContent).toBe('Cấp 1');

    const avatar = actor.querySelector('.nv-approval-actor__avatar') as HTMLElement;
    expect(avatar).not.toBeNull();
    expect(avatar.textContent).toBe('NA');
    expect(avatar.getAttribute('role')).toBe('img');
    expect(avatar.getAttribute('tabindex')).toBe('0');
    expect(avatar.getAttribute('data-tip')).toContain('Cấp 1 · Vào lúc:');
    expect(avatar.getAttribute('aria-label')).toContain('Cấp 1 · Vào lúc:');

    const nameEl = actor.querySelector('.nv-approval-actor__name') as HTMLElement;
    expect(nameEl.textContent).toBe('Nguyễn Văn An');
    expect(nameEl.getAttribute('title')).toBe('Nguyễn Văn An');
    expect(actor.querySelector('.nv-approval-actor__time')?.textContent).toBeTruthy();
  });

  it('supports align="center" and fallback name when only timestamp exists', async () => {
    await act(async () => {
      root.render(
        createElement(ApprovalActorBlock, {
          name: null,
          at: '15/11/2026',
          align: 'center',
        }),
      );
    });

    const actor = container.querySelector('.nv-approval-actor.nv-approval-actor--center');
    expect(actor).not.toBeNull();
    expect(actor?.querySelector('.nv-approval-actor__level')).toBeNull();
    expect(actor?.querySelector('.nv-approval-actor__name')?.textContent).toBe('—');
    expect(actor?.querySelector('.nv-approval-actor__time')?.textContent).toBe('15/11/2026');
  });
});
