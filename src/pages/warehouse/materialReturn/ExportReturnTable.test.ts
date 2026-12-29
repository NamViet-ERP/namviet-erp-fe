import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExportReturn } from '../../../types';
import ExportReturnTable from './ExportReturnTable';

describe('ExportReturnTable VoucherCodeCell & VoucherStatusCell', () => {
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

  it('renders creator, timestamp via VoucherCodeCell and approver avatar via VoucherStatusCell', async () => {
    const onOpenDetail = vi.fn();
    const rows: ExportReturn[] = [
      {
        id: 'ht-1',
        voucherCode: 'HT-2026-003',
        sourceExportId: 'exp-1',
        sourceExportCode: 'XK-2026-011',
        project: 'DA-CRM2',
        projectName: 'Cầu Rạch Miễu 2',
        date: '16/12/2026',
        createdAt: '2026-12-16T08:15:00Z',
        createdBy: 'Trần Văn Nam',
        status: 'approved',
        approvedBy: 'Nguyễn Thủ Kho',
        approvedAt: '2026-12-16T10:30:00Z',
        note: 'Hoàn trả vật tư dư',
        items: [],
      },
    ];

    await act(async () => {
      root.render(
        createElement(ExportReturnTable, {
          rows,
          isLoading: false,
          isError: false,
          error: null,
          onOpenDetail,
          onSubmit: vi.fn(),
          onApprove: vi.fn(),
        }),
      );
    });

    const firstRow = container.querySelector('tbody tr') as HTMLTableRowElement;
    expect(firstRow).not.toBeNull();
    const codeCell = firstRow.querySelector('td:first-child .nv-code-cell');
    expect(codeCell).not.toBeNull();
    expect(codeCell?.querySelector('.nv-approval-actor__avatar')).toBeNull();
    expect(codeCell?.querySelector('.nv-code-cell__creator')?.textContent).toBe('Trần Văn Nam');
    expect(codeCell?.querySelector('.nv-code-cell__time')?.textContent).toBeTruthy();

    expect(firstRow.querySelector('.nv-approval-cell.nv-approval-cell--center')).not.toBeNull();
    expect(firstRow.querySelector('.nv-approval-actor__avatar')?.textContent).toBe('NK');
    expect(firstRow.textContent).toContain('Nguyễn Thủ Kho');

    const codeBtn = firstRow.querySelector('button.entity-code-link') as HTMLButtonElement;
    await act(async () => {
      codeBtn.click();
    });
    expect(onOpenDetail).toHaveBeenCalledWith(rows[0]);
  });
});
