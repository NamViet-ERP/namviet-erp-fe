import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchaseDefectApiDto } from '../../../types/api/poDefectApi';
import DefectsTable from './DefectsTable';

describe('DefectsTable creator visibility', () => {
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

  it('renders ticketCode, createdAt, and createdByName via VoucherCodeCell and triggers onOpenDetail', async () => {
    const onOpenDetail = vi.fn();
    const rows: PurchaseDefectApiDto[] = [
      {
        id: 'def-1',
        ticketCode: 'HL-2026-014',
        sourceType: 'po',
        poCode: 'PO-2026-041',
        planCode: 'KHMH-2026-015',
        projectCode: 'DA-CRM2',
        supplierName: 'Công ty Cổ phần Thép Hòa Phát',
        status: 'approved',
        processingPhase: 'approved',
        createdByName: 'Phạm Thị Thu Trang',
        createdAt: '2026-12-10T08:15:00Z',
        approvedByName: 'Trần Minh Quang',
        approvedAt: '2026-12-10T09:00:00Z',
        items: [],
        attachments: [],
      },
    ];

    await act(async () => {
      root.render(
        createElement(DefectsTable, {
          isLoading: false,
          rows,
          buildRowActions: () => [],
          onOpenDetail,
        }),
      );
    });

    const firstRow = container.querySelector('tbody tr') as HTMLTableRowElement;
    expect(firstRow).not.toBeNull();
    expect(firstRow.textContent).toContain('HL-2026-014');
    expect(firstRow.textContent).toContain('Phạm Thị Thu Trang');
    const creatorEl = firstRow.querySelector('[title="Phạm Thị Thu Trang"]');
    expect(creatorEl).not.toBeNull();

    const codeLink = firstRow.querySelector('button.entity-code-link') as HTMLButtonElement;
    expect(codeLink).not.toBeNull();
    await act(async () => {
      codeLink.click();
    });
    expect(onOpenDetail).toHaveBeenCalledWith(rows[0]);
  });
});
