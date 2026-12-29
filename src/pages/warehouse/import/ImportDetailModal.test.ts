import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Import } from '../../../types';
import { printVoucherWithFeedback } from '../../../lib/wms/printVoucher';
import { importsService } from '../../../services/importsService';
import ImportDetailModal from './ImportDetailModal';

const { grantedPermissions } = vi.hoisted(() => ({
  grantedPermissions: new Set<string>(),
}));

vi.mock('../../../hooks/usePermission', () => ({
  usePermission: () => ({
    has: (perm: string) => grantedPermissions.has(perm),
  }),
}));

vi.mock('../../../lib/wms/printVoucher', () => ({
  printVoucherWithFeedback: vi.fn(),
}));

vi.mock('../../../services/importsService', () => ({
  importsService: {
    downloadAttachment: vi.fn().mockResolvedValue(new Blob(['img'], { type: 'image/jpeg' })),
    updateInvoice: vi.fn(),
  },
}));

const { listCommentsMock } = vi.hoisted(() => ({
  listCommentsMock: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../../services/purchaseOrdersService', () => ({
  purchaseOrdersService: {
    listComments: listCommentsMock,
    createComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
  },
}));

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function buildImportVoucher(overrides: Partial<Import> = {}): Import {
  return {
    id: 'imp-2026-018',
    voucherCode: 'NK-2026-018',
    date: '2026-11-25',
    createdAt: '2026-11-25T08:30:00.000Z',
    supplier: 'Công ty TNHH VLXD Minh Long',
    referenceCode: 'PO-2026-088',
    planCode: 'KHMH-2026-012',
    totalValue: 450_000_000,
    status: 'draft',
    warehouseApproval: 'pending',
    approvedBy: '',
    warehouseKeeper: 'Trần Minh Quang',
    createdBy: 'Nguyễn Văn Thành',
    note: 'Giao thép hình đợt 1 tại bãi công trường Cầu Rạch Miễu 2',
    warehouseId: 'WH-CRM2',
    project: 'DA-CRM2-2026',
    items: [
      {
        lineId: 101,
        productId: 'VT-THEP-001',
        sku: 'VT-THEP-001',
        name: 'Thép hình H300',
        qty: 100,
        plannedQty: 100,
        unit: 'Cây',
        unitPrice: 4_500_000,
      },
    ],
    attachments: [],
    ...overrides,
  };
}

let root: Root;
let container: HTMLDivElement;
let queryClient: QueryClient;
const origScrollIntoView = Element.prototype.scrollIntoView;

function renderModal(node: ReturnType<typeof createElement>) {
  root.render(createElement(QueryClientProvider, { client: queryClient }, node));
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  Element.prototype.scrollIntoView = vi.fn();
  if (!URL.createObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:mock-preview'),
    });
  }
  if (!URL.revokeObjectURL) {
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
  }
  vi.clearAllMocks();
  grantedPermissions.clear();

  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  queryClient.clear();
  Element.prototype.scrollIntoView = origScrollIntoView;
  vi.unstubAllGlobals();
});

function getDialog(): HTMLElement {
  const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
  expect(dialog).not.toBeNull();
  return dialog!;
}

function findButton(dialog: HTMLElement, label: string): HTMLButtonElement {
  const btn = [...dialog.querySelectorAll('button')].find(b =>
    b.textContent?.replace(/\s+/g, ' ').trim().includes(label),
  ) as HTMLButtonElement | undefined;
  expect(btn, `Expected button containing "${label}"`).toBeDefined();
  return btn!;
}

describe('ImportDetailModal Characterization', () => {
  it('draft mode: renders header fields, items table, and triggers print/edit/delete/convert callbacks', async () => {
    const voucher = buildImportVoucher({ status: 'draft' });
    const onClose = vi.fn();
    const onEdit = vi.fn();
    const onDeleteDraft = vi.fn();
    const onConvertToDirect = vi.fn();

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose,
          selected: voucher,
          projectName: code => (code === 'DA-CRM2-2026' ? 'Dự án Cầu Rạch Miễu 2' : code ?? '-'),
          onEdit,
          onDeleteDraft,
          onConvertToDirect,
        }),
      );
    });

    const dialog = getDialog();
    expect(dialog.textContent).toContain('NK-2026-018');
    expect(dialog.textContent).toContain('Dự án Cầu Rạch Miễu 2');
    expect(dialog.textContent).toContain('Công ty TNHH VLXD Minh Long');
    expect(dialog.textContent).toContain('PO-2026-088');
    expect(dialog.textContent).toContain('KHMH-2026-012');
    expect(dialog.textContent).toContain('Thép hình H300');
    expect(dialog.textContent).toContain('VT-THEP-001');
    expect(dialog.textContent).toContain('Đơn giá');
    expect(dialog.textContent).toContain('Thành tiền');

    await act(async () => {
      findButton(dialog, 'In phiếu').click();
      findButton(dialog, 'Sửa phiếu').click();
      findButton(dialog, 'Xóa nháp').click();
      findButton(dialog, 'Chuyển sang xuất thẳng').click();
    });

    expect(printVoucherWithFeedback).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(voucher);
    expect(onDeleteDraft).toHaveBeenCalledWith(voucher);
    expect(onConvertToDirect).toHaveBeenCalledWith(voucher);
  });

  it('pending settlement mode: validates missing evidence, requires line reason & shortage report, then submits settlement payload', async () => {
    const onApprove = vi.fn();
    const pendingWithoutEvidence = buildImportVoucher({
      status: 'pending',
      receiptEvaluation: '',
      attachments: [],
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingWithoutEvidence,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          canUpdateEvidence: true,
          onApprove,
          onUploadAttachment: vi.fn().mockResolvedValue(undefined),
        }),
      );
    });

    const dialog = getDialog();
    expect(dialog.querySelector('input[aria-label="SL thực tế VT-THEP-001"]')).not.toBeNull();
    expect(dialog.querySelector('input[aria-label="Lỗi VT-THEP-001"]')).not.toBeNull();
    expect(dialog.querySelector('input[aria-label="Thiếu VT-THEP-001"]')).not.toBeNull();

    // Attempt approve without evaluation, photo, or document
    await act(async () => {
      findButton(dialog, 'Duyệt thực tế').click();
    });

    expect(dialog.textContent).toContain('Vui lòng nhập đánh giá nhận hàng');
    expect(dialog.textContent).toContain('Vui lòng chọn ít nhất 1 ảnh nhận hàng');
    expect(dialog.textContent).toContain('Vui lòng chọn ít nhất 1 file chứng từ');
    expect(onApprove).not.toHaveBeenCalled();

    // Now render with valid photo + document attachments & evaluation
    const pendingWithEvidence = buildImportVoucher({
      id: 'imp-2026-019',
      voucherCode: 'NK-2026-019',
      status: 'pending',
      receiptEvaluation: 'Hàng thép hình H300 đúng quy cách, kiểm đếm thực tế tại bãi.',
      attachments: [
        {
          id: 'att-photo-1',
          kind: 'photo',
          fileName: 'anh-nhan-hang-h300.jpg',
          storageKey: 'imports/anh-nhan-hang-h300.jpg',
          uploadedAt: '2026-11-25T09:00:00Z',
        },
        {
          id: 'att-doc-1',
          kind: 'document',
          fileName: 'bien-ban-giao-hang.pdf',
          storageKey: 'imports/bien-ban-giao-hang.pdf',
          uploadedAt: '2026-11-25T09:01:00Z',
        },
      ],
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingWithEvidence,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          canUpdateEvidence: true,
          onApprove,
          onUploadAttachment: vi.fn().mockResolvedValue(undefined),
        }),
      );
    });

    const activeDialog = getDialog();
    const acceptedInput = activeDialog.querySelector(
      'input[aria-label="SL thực tế VT-THEP-001"]',
    ) as HTMLInputElement;
    expect(acceptedInput.value).toBe('100');

    // Change accepted qty to 90 → shortage automatically becomes 10
    await act(async () => {
      setInputValue(acceptedInput, '90');
    });

    const shortageInput = activeDialog.querySelector(
      'input[aria-label="Thiếu VT-THEP-001"]',
    ) as HTMLInputElement;
    expect(shortageInput.value).toBe('10');

    // Line reason input appears and is required before approving
    const reasonInput = activeDialog.querySelector(
      'input[aria-label="Lý do VT-THEP-001"]',
    ) as HTMLInputElement;
    expect(reasonInput).not.toBeNull();

    await act(async () => {
      findButton(activeDialog, 'Duyệt thực tế').click();
    });
    expect(activeDialog.querySelector('[data-settlement-error]')?.textContent).toContain(
      'Mỗi dòng bị trừ SL (lỗi hoặc thiếu) cần lý do trên dòng.',
    );
    expect(onApprove).not.toHaveBeenCalled();

    // Fill line reason + shortage report
    await act(async () => {
      setInputValue(reasonInput, 'NCC giao thiếu 10 cây đợt 1');
    });
    const shortageTextarea = activeDialog.querySelector(
      'textarea[placeholder*="NCC giao thiếu"]',
    ) as HTMLTextAreaElement;
    expect(shortageTextarea).not.toBeNull();
    await act(async () => {
      setInputValue(shortageTextarea, 'Công ty TNHH VLXD Minh Long cam kết giao bù 10 cây ngày 28/11');
    });

    await act(async () => {
      findButton(activeDialog, 'Duyệt thực tế').click();
    });

    expect(onApprove).toHaveBeenCalledTimes(1);
    expect(onApprove).toHaveBeenCalledWith(pendingWithEvidence, {
      evaluation: 'Hàng thép hình H300 đúng quy cách, kiểm đếm thực tế tại bãi.',
      shortageReport: 'Công ty TNHH VLXD Minh Long cam kết giao bù 10 cây ngày 28/11',
      defectReason: '',
      lines: [
        {
          lineId: 101,
          acceptedQty: 90,
          defectQty: 0,
          shortageQty: 10,
          defectLineReason: null,
          shortageLineReason: 'NCC giao thiếu 10 cây đợt 1',
        },
      ],
    });
  });

  it('approved read-only mode: hides approve CTA, displays saved evaluation/docs/shortage report, and respects showPrices={false}', async () => {
    const approvedVoucher = buildImportVoucher({
      status: 'approved',
      approvedBy: 'Lê Hoàng Nam',
      approvedAt: '2026-11-25T10:15:00Z',
      receiptEvaluation: 'Đã kiểm nhận đầy đủ theo chứng từ CO/CQ.',
      shortageReport: 'Thiếu 5 cây thép hình H300 đã lập biên bản đối chiếu.',
      items: [
        {
          lineId: 101,
          productId: 'VT-THEP-001',
          sku: 'VT-THEP-001',
          name: 'Thép hình H300',
          qty: 95,
          plannedQty: 100,
          acceptedQty: 95,
          defectQty: 0,
          shortageQty: 5,
          shortageLineReason: 'Giao bù đợt 2',
          unit: 'Cây',
          unitPrice: 4_500_000,
        },
      ],
      attachments: [
        {
          id: 'att-photo-2',
          kind: 'photo',
          fileName: 'anh-bai-thep-crm2.jpg',
          storageKey: 'imports/anh-bai-thep-crm2.jpg',
          uploadedAt: '2026-11-25T09:30:00Z',
        },
        {
          id: 'att-doc-2',
          kind: 'document',
          fileName: 'chung-chi-chat-luong-cq.pdf',
          storageKey: 'imports/chung-chi-chat-luong-cq.pdf',
          uploadedAt: '2026-11-25T09:31:00Z',
        },
      ],
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: approvedVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          canUpdateEvidence: true,
          onApprove: vi.fn(),
          showPrices: false,
        }),
      );
    });

    const dialog = getDialog();
    expect(dialog.textContent).not.toContain('Duyệt thực tế');
    expect(dialog.textContent).not.toContain('Đơn giá');
    expect(dialog.textContent).not.toContain('Thành tiền');
    expect(dialog.textContent).toContain('Đã kiểm nhận đầy đủ theo chứng từ CO/CQ.');
    expect(dialog.textContent).toContain('Phiếu đã duyệt - chỉ xem chứng từ và ảnh.');
    expect(dialog.textContent).toContain('Thiếu 5 cây thép hình H300 đã lập biên bản đối chiếu.');
    expect(dialog.textContent).toContain('chung-chi-chat-luong-cq.pdf');
    expect(dialog.textContent).toContain('Giao bù đợt 2');
  });

  it('pending mode: non-admin without approve_without_evidence sees required (*) and is blocked without evidence', async () => {
    const pendingVoucher = buildImportVoucher({
      status: 'pending',
      receiptEvaluation: '',
      attachments: [],
    });
    const onApprove = vi.fn();

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          canUpdateEvidence: true,
          onApprove,
        }),
      );
    });

    const dialog = getDialog();
    const requiredStars = dialog.querySelectorAll('.form-field__required, [aria-hidden="true"]');
    expect(dialog.textContent).toContain('Cần đánh giá, ảnh nhận hàng và file chứng từ trước khi duyệt.');
    expect(requiredStars.length).toBeGreaterThanOrEqual(3);

    await act(async () => {
      findButton(dialog, 'Duyệt thực tế').click();
    });

    expect(onApprove).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain('Vui lòng nhập đánh giá nhận hàng');
  });

  it('pending mode: user with wms.imports.approve_without_evidence hides (*) and can approve without evidence', async () => {
    grantedPermissions.add('wms.imports.approve_without_evidence');
    const pendingVoucher = buildImportVoucher({
      status: 'pending',
      receiptEvaluation: '',
      attachments: [],
    });
    const onApprove = vi.fn();

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          canUpdateEvidence: true,
          onApprove,
        }),
      );
    });

    const dialog = getDialog();
    expect(dialog.textContent).toContain('Không bắt buộc đánh giá, ảnh nhận hàng, file chứng từ khi duyệt thực tế.');
    const labels = [...dialog.querySelectorAll('label')].map(l => l.textContent ?? '');
    const evidenceLabels = labels.filter(t =>
      t.includes('Đánh giá nhận hàng') || t.includes('Ảnh nhận hàng') || t.includes('File chứng từ'));
    expect(evidenceLabels.length).toBe(3);
    for (const text of evidenceLabels) {
      expect(text).not.toContain('*');
    }

    await act(async () => {
      findButton(dialog, 'Duyệt thực tế').click();
    });

    expect(onApprove).toHaveBeenCalledTimes(1);
  });

  it('pending mode: non-admin WITH wms.imports.cancel_pending sees and can trigger "Hủy phiếu dự kiến"', async () => {
    grantedPermissions.add('wms.imports.cancel_pending');
    const pendingVoucher = buildImportVoucher({ status: 'pending' });
    const onDeleteDraft = vi.fn();

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          onDeleteDraft,
        }),
      );
    });

    const dialog = getDialog();
    const cancelBtn = findButton(dialog, 'Hủy phiếu dự kiến');
    await act(async () => {
      cancelBtn.click();
    });

    expect(onDeleteDraft).toHaveBeenCalledTimes(1);
    expect(onDeleteDraft).toHaveBeenCalledWith(pendingVoucher);
  });

  it('pending mode: non-admin WITHOUT wms.imports.cancel_pending cannot see "Hủy phiếu dự kiến"', async () => {
    const pendingVoucher = buildImportVoucher({ status: 'pending' });
    const onDeleteDraft = vi.fn();

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          onDeleteDraft,
        }),
      );
    });

    const dialog = getDialog();
    expect(dialog.textContent).not.toContain('Hủy phiếu dự kiến');
    expect(dialog.textContent).not.toContain('Xóa nháp');
  });

  it('approved mode: non-admin WITH wms.imports.unapprove sees "Hủy duyệt thực tế" and can trigger onUnapprove', async () => {
    grantedPermissions.add('wms.imports.unapprove');
    const approvedVoucher = buildImportVoucher({ status: 'approved', warehouseApproval: 'approved' });
    const onUnapprove = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: approvedVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          onUnapprove,
        }),
      );
    });

    const dialog = getDialog();
    const unapproveBtn = findButton(dialog, 'Hủy duyệt thực tế');
    await act(async () => {
      unapproveBtn.click();
    });

    const confirmDialog = document.body.querySelector('[role="alertdialog"]') as HTMLElement | null;
    expect(confirmDialog).not.toBeNull();
    const confirmBtn = findButton(confirmDialog!, 'Xác nhận hủy duyệt');
    await act(async () => {
      confirmBtn.click();
    });

    expect(onUnapprove).toHaveBeenCalledTimes(1);
    expect(onUnapprove).toHaveBeenCalledWith(approvedVoucher);
  });

  it('approved mode: non-admin WITHOUT wms.imports.unapprove cannot see "Hủy duyệt thực tế"', async () => {
    const approvedVoucher = buildImportVoucher({ status: 'approved', warehouseApproval: 'approved' });
    const onUnapprove = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: approvedVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          onUnapprove,
        }),
      );
    });

    const dialog = getDialog();
    expect(dialog.textContent).not.toContain('Hủy duyệt thực tế');
  });

  it('pending settlement mode: increasing Lỗi or Thiếu via +/- or input automatically reduces SL thực tế and clamps total to planned', async () => {
    const pendingVoucher = buildImportVoucher({
      status: 'pending',
      receiptEvaluation: 'Kiểm đếm thực tế tại kho.',
      attachments: [
        {
          id: 'att-photo-1',
          kind: 'photo',
          fileName: 'anh-hang.jpg',
          storageKey: 'imports/anh-hang.jpg',
          uploadedAt: '2026-11-25T09:00:00Z',
        },
        {
          id: 'att-doc-1',
          kind: 'document',
          fileName: 'bbgh.pdf',
          storageKey: 'imports/bbgh.pdf',
          uploadedAt: '2026-11-25T09:01:00Z',
        },
      ],
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          canUpdateEvidence: true,
          onApprove: vi.fn(),
        }),
      );
    });

    const dialog = getDialog();
    const acceptedInput = dialog.querySelector('input[aria-label="SL thực tế VT-THEP-001"]') as HTMLInputElement;
    const defectInput = dialog.querySelector('input[aria-label="Lỗi VT-THEP-001"]') as HTMLInputElement;
    const shortageInput = dialog.querySelector('input[aria-label="Thiếu VT-THEP-001"]') as HTMLInputElement;

    const defectStepper = defectInput.closest('.qty-stepper') as HTMLElement;
    const defectPlusBtn = defectStepper.querySelectorAll('button')[1] as HTMLButtonElement;
    const shortageStepper = shortageInput.closest('.qty-stepper') as HTMLElement;
    const shortagePlusBtn = shortageStepper.querySelectorAll('button')[1] as HTMLButtonElement;
    const shortageMinusBtn = shortageStepper.querySelectorAll('button')[0] as HTMLButtonElement;

    expect(acceptedInput.value).toBe('100');
    expect(defectInput.value).toBe('0');
    expect(shortageInput.value).toBe('0');

    // Click + on Lỗi -> Lỗi=1, SL thực tế=99
    await act(async () => {
      defectPlusBtn.click();
    });
    expect(defectInput.value).toBe('1');
    expect(shortageInput.value).toBe('0');
    expect(acceptedInput.value).toBe('99');

    // Click + on Thiếu -> Lỗi=1, Thiếu=1, SL thực tế=98
    await act(async () => {
      shortagePlusBtn.click();
    });
    expect(defectInput.value).toBe('1');
    expect(shortageInput.value).toBe('1');
    expect(acceptedInput.value).toBe('98');

    // Click - on Thiếu -> Lỗi=1, Thiếu=0, SL thực tế=99
    await act(async () => {
      shortageMinusBtn.click();
    });
    expect(defectInput.value).toBe('1');
    expect(shortageInput.value).toBe('0');
    expect(acceptedInput.value).toBe('99');

    // Type 10 in Lỗi -> Lỗi=10, SL thực tế=90
    await act(async () => {
      setInputValue(defectInput, '10');
    });
    expect(defectInput.value).toBe('10');
    expect(acceptedInput.value).toBe('90');

    // Type 95 in Thiếu (exceeding planned - defect = 90) -> clamped to 90, SL thực tế=0
    await act(async () => {
      setInputValue(shortageInput, '95');
    });
    expect(shortageInput.value).toBe('90');
    expect(defectInput.value).toBe('10');
    expect(acceptedInput.value).toBe('0');
  });

  it('approved mode with variance: renders saved accepted/defect/shortage totals in tfoot Tổng cộng row', async () => {
    const approvedVoucher = buildImportVoucher({
      voucherCode: 'NK-0059',
      status: 'approved',
      warehouseApproval: 'approved',
      approvedBy: 'Trần Minh Quang',
      approvedAt: '2026-12-17T08:00:00.000Z',
      items: [
        {
          lineId: 5901,
          productId: 'VT-BEC-010',
          sku: 'VT-BEC-010',
          name: 'Béc phun-DN10',
          qty: 69,
          plannedQty: 80,
          acceptedQty: 69,
          defectQty: 0,
          shortageQty: 11,
          shortageLineReason: 'Điều chỉnh còn có 69 cái',
          unit: 'Cái',
          unitPrice: 150_000,
        },
      ],
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: approvedVoucher,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
    });

    const dialog = getDialog();
    const tfootRow = dialog.querySelector('tfoot tr');
    expect(tfootRow).not.toBeNull();
    const cells = [...tfootRow!.querySelectorAll('td')].map(td => td.textContent?.trim());
    expect(cells.slice(0, 5)).toEqual(['Tổng cộng (1 dòng)', '80', '69', '0', '11']);
  });

  it('renders PoCommentsPanel when selected import has PO referenceCode and omits it when referenceCode is empty', async () => {
    const withPo = buildImportVoucher({ referenceCode: 'PO-2026-088' });
    grantedPermissions.add('wms.imports.approve');

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: withPo,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });

    const dialog = getDialog();
    expect(dialog.textContent).toContain('Trao đổi với Cung ứng (PO-2026-088)');
    expect(listCommentsMock).toHaveBeenCalledWith('PO-2026-088');

    const withoutPo = buildImportVoucher({ referenceCode: '' });
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: withoutPo,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });

    expect(getDialog().textContent).not.toContain('Trao đổi với Cung ứng');
  });

  it('omits PoCommentsPanel and does not call listComments for manual invoice/waybill referenceCode like HD-00123, while rendering for PO-2026-001 and PO-NM-2026-001', async () => {
    grantedPermissions.add('wms.imports.approve');

    const manualImport = buildImportVoucher({ referenceCode: 'HD-00123' });
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: manualImport,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });

    expect(getDialog().textContent).not.toContain('Trao đổi với Cung ứng');
    expect(listCommentsMock).not.toHaveBeenCalled();

    for (const poCode of ['PO-2026-001', 'PO-NM-2026-001']) {
      listCommentsMock.mockClear();
      const poImport = buildImportVoucher({ referenceCode: poCode });
      await act(async () => {
        renderModal(
          createElement(ImportDetailModal, {
            isOpen: true,
            onClose: vi.fn(),
            selected: poImport,
            projectName: () => 'Dự án Cầu Rạch Miễu 2',
          }),
        );
        await Promise.resolve();
      });

      expect(getDialog().textContent).toContain(`Trao đổi với Cung ứng (${poCode})`);
      expect(listCommentsMock).toHaveBeenCalledWith(poCode);
    }
  });

  it('hides GTGT invoice panel when pending even with both invoice permissions, and enforces all 4 permission combinations when approved', async () => {
    // Pending voucher hides GTGT invoice panel even with both permissions
    grantedPermissions.add('wms.imports.invoice');
    grantedPermissions.add('wms.imports.invoice_confirm');
    const pendingImp = buildImportVoucher({ status: 'pending' });
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: pendingImp,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });
    expect(getDialog().textContent).not.toContain('Thông tin hóa đơn GTGT');

    const baseApproved = buildImportVoucher({
      status: 'approved',
      approvedBy: 'Trần Thủ Kho',
      approvedAt: '2026-11-25T10:00:00.000Z',
      isInvoiced: false,
      invoiceNumber: null,
    });

    // 1) Neither permission -> read-only panel, no input, no buttons
    grantedPermissions.clear();
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: baseApproved,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });
    let dialog = getDialog();
    expect(dialog.textContent).toContain('Thông tin hóa đơn GTGT');
    expect(dialog.textContent).toContain('Chưa xuất hóa đơn');
    expect(dialog.textContent).toContain('Số hóa đơn: Chưa cập nhật');
    expect(dialog.querySelector('input#import-invoice-number')).toBeNull();
    expect(dialog.textContent).not.toContain('Lưu số hóa đơn');
    expect(dialog.textContent).not.toContain('Xác nhận đã xuất hóa đơn');
    expect(dialog.textContent).not.toContain('Đánh dấu chưa xuất HĐ');

    // 2) Only wms.imports.invoice -> editable input + "Lưu số hóa đơn" (isInvoiced: false), no confirm button
    grantedPermissions.clear();
    grantedPermissions.add('wms.imports.invoice');
    const onInvoiceUpdated = vi.fn();
    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...baseApproved,
      invoiceNumber: 'HD-0001111',
      isInvoiced: false,
    });
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: baseApproved,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          onInvoiceUpdated,
        }),
      );
      await Promise.resolve();
    });
    dialog = getDialog();
    const saveOnlyBtn = findButton(dialog, 'Lưu số hóa đơn');
    expect(dialog.querySelector('input#import-invoice-number')).not.toBeNull();
    expect(dialog.textContent).not.toContain('Xác nhận đã xuất hóa đơn');
    expect(dialog.textContent).not.toContain('Đánh dấu chưa xuất HĐ');

    await act(async () => {
      setInputValue(dialog.querySelector('input#import-invoice-number') as HTMLInputElement, 'HD-0001111');
    });
    await act(async () => {
      saveOnlyBtn.click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0001111',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: false,
    });
    expect(onInvoiceUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ invoiceNumber: 'HD-0001111', isInvoiced: false }),
    );

    // Only wms.imports.invoice when isInvoiced: true -> input locked/hidden with helper text, no action buttons
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: {
            ...baseApproved,
            invoiceNumber: 'HD-0001111',
            isInvoiced: true,
            invoicedBy: 'Kế toán trưởng',
            invoicedAt: '2026-12-24T09:00:00.000Z',
          },
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });
    dialog = getDialog();
    expect(dialog.querySelector('input#import-invoice-number')).toBeNull();
    expect(dialog.textContent).toContain('Số hóa đơn: HD-0001111');
    expect(dialog.textContent).toContain(
      'Phiếu đã xác nhận xuất hóa đơn — cần quyền xác nhận hóa đơn để mở khóa chỉnh sửa.',
    );
    expect(dialog.textContent).not.toContain('Lưu số hóa đơn');
    expect(dialog.textContent).not.toContain('Đánh dấu chưa xuất HĐ');

    // 3) Only wms.imports.invoice_confirm -> read-only invoice number + confirm/unconfirm
    vi.mocked(importsService.updateInvoice).mockClear();
    grantedPermissions.clear();
    grantedPermissions.add('wms.imports.invoice_confirm');
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: baseApproved,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });
    dialog = getDialog();
    expect(dialog.querySelector('input#import-invoice-number')).toBeNull();
    expect(dialog.textContent).not.toContain('Lưu số hóa đơn');
    const confirmOnlyMissingBtn = findButton(dialog, 'Xác nhận đã xuất hóa đơn');
    await act(async () => {
      confirmOnlyMissingBtn.click();
    });
    expect(dialog.textContent).toContain(
      'Phiếu chưa có số hóa đơn. Cần nhập số hóa đơn trước khi xác nhận.',
    );
    expect(importsService.updateInvoice).not.toHaveBeenCalled();

    // When invoiceNumber already exists -> confirm submits existing number + isInvoiced: true
    const approvedWithNumber: Import = {
      ...baseApproved,
      invoiceNumber: 'HD-0002222',
      isInvoiced: false,
    };
    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...approvedWithNumber,
      isInvoiced: true,
      invoicedBy: 'Kế toán trưởng',
      invoicedAt: '2026-12-24T09:15:00.000Z',
    });
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: approvedWithNumber,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
        }),
      );
      await Promise.resolve();
    });
    dialog = getDialog();
    expect(dialog.textContent).toContain('Số hóa đơn: HD-0002222');
    await act(async () => {
      findButton(dialog, 'Xác nhận đã xuất hóa đơn').click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0002222',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: true,
    });
    expect(getDialog().textContent).toContain('Đã xuất hóa đơn');

    // Unconfirm via Đánh dấu chưa xuất HĐ when isInvoiced: true (no Lưu số hóa đơn button)
    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...approvedWithNumber,
      isInvoiced: false,
    });
    dialog = getDialog();
    expect(dialog.textContent).not.toContain('Lưu số hóa đơn');
    await act(async () => {
      findButton(dialog, 'Đánh dấu chưa xuất HĐ').click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenLastCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0002222',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: false,
    });

    // 4) Both wms.imports.invoice + wms.imports.invoice_confirm -> full editable input + save + confirm + unconfirm
    vi.mocked(importsService.updateInvoice).mockClear();
    onInvoiceUpdated.mockClear();
    grantedPermissions.clear();
    grantedPermissions.add('wms.imports.invoice');
    grantedPermissions.add('wms.imports.invoice_confirm');
    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: baseApproved,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          onInvoiceUpdated,
        }),
      );
      await Promise.resolve();
    });
    dialog = getDialog();
    expect(dialog.querySelector('input#import-invoice-number')).not.toBeNull();
    expect(findButton(dialog, 'Lưu số hóa đơn')).toBeDefined();
    const bothConfirmBtn = findButton(dialog, 'Xác nhận đã xuất hóa đơn');

    // Submitting blank confirm triggers editable validation
    await act(async () => {
      bothConfirmBtn.click();
    });
    expect(dialog.textContent).toContain('Vui lòng nhập số hóa đơn trước khi xác nhận đã xuất hóa đơn.');
    expect(importsService.updateInvoice).not.toHaveBeenCalled();

    // Save invoice number without confirming
    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...baseApproved,
      invoiceNumber: 'HD-0009999',
      isInvoiced: false,
    });
    await act(async () => {
      setInputValue(dialog.querySelector('input#import-invoice-number') as HTMLInputElement, 'HD-0009999');
    });
    await act(async () => {
      findButton(dialog, 'Lưu số hóa đơn').click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0009999',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: false,
    });

    // Confirm invoice with input value
    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...baseApproved,
      invoiceNumber: 'HD-0009999',
      isInvoiced: true,
      invoicedBy: 'Kế toán trưởng',
      invoicedAt: '2026-12-24T09:30:00.000Z',
    });
    await act(async () => {
      findButton(getDialog(), 'Xác nhận đã xuất hóa đơn').click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenLastCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0009999',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: true,
    });
    expect(onInvoiceUpdated).toHaveBeenLastCalledWith(
      expect.objectContaining({ invoiceNumber: 'HD-0009999', isInvoiced: true }),
    );
    expect(getDialog().textContent).toContain('Đã xuất hóa đơn');

    // Still unlocked when both permissions are granted: edit number + Lưu số hóa đơn while isInvoiced: true, and Đánh dấu chưa xuất HĐ
    dialog = getDialog();
    const unlockedInput = dialog.querySelector('input#import-invoice-number') as HTMLInputElement;
    expect(unlockedInput).not.toBeNull();
    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...baseApproved,
      invoiceNumber: 'HD-0009999-REV',
      isInvoiced: true,
    });
    await act(async () => {
      setInputValue(unlockedInput, 'HD-0009999-REV');
    });
    await act(async () => {
      findButton(dialog, 'Lưu số hóa đơn').click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenLastCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0009999-REV',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: true,
    });

    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...baseApproved,
      invoiceNumber: 'HD-0009999-REV',
      isInvoiced: false,
    });
    await act(async () => {
      findButton(getDialog(), 'Đánh dấu chưa xuất HĐ').click();
      await Promise.resolve();
    });
    expect(importsService.updateInvoice).toHaveBeenLastCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-0009999-REV',
      invoiceDate: null,
      dnttNumber: null,
      isInvoiced: false,
    });
  });

  it('Wave 2 A.4: edits invoiceDate, dnttNumber with suggestedDnttNumbers chips, and warns Admin before unapproving invoiced import', async () => {
    grantedPermissions.clear();
    grantedPermissions.add('wms.imports.invoice');
    grantedPermissions.add('wms.imports.invoice_confirm');
    grantedPermissions.add('wms.imports.unapprove');

    const invoicedImport: Import = buildImportVoucher({
      status: 'approved',
      referenceCode: 'PO-2026-088',
      invoiceNumber: 'HD-2026-088',
      invoiceDate: '2026-12-20',
      dnttNumber: 'DNTT-2026-001',
      suggestedDnttNumbers: ['DNTT-2026-001', 'DNTT-2026-002'],
      isInvoiced: true,
      invoicedBy: 'Nguyễn Kế Toán',
      invoicedAt: '2026-12-21T08:00:00.000Z',
      vatAmount: 1_500_000,
      totalAfterVat: 16_500_000,
    });

    vi.mocked(importsService.updateInvoice).mockResolvedValueOnce({
      ...invoicedImport,
      invoiceDate: '2026-12-22',
      dnttNumber: 'DNTT-2026-001, DNTT-2026-002',
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: invoicedImport,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          showPrices: true,
          onUnapprove: vi.fn(),
        }),
      );
      await Promise.resolve();
    });

    const dialog = getDialog();
    const dateInput = dialog.querySelector('input#import-invoice-date') as HTMLInputElement;
    const dnttInput = dialog.querySelector('input#import-dntt-number') as HTMLInputElement;
    expect(dateInput?.value).toBe('2026-12-20');
    expect(dnttInput?.value).toBe('DNTT-2026-001');

    // Click suggested chip DNTT-2026-002 to append cleanly
    const chip2 = [...dialog.querySelectorAll('button')].find(b =>
      b.textContent?.includes('DNTT-2026-002'),
    ) as HTMLButtonElement;
    expect(chip2).toBeDefined();
    await act(async () => {
      chip2.click();
    });
    expect(dnttInput.value).toBe('DNTT-2026-001, DNTT-2026-002');

    await act(async () => {
      setInputValue(dateInput, '2026-12-22');
      findButton(dialog, 'Lưu số hóa đơn').click();
      await Promise.resolve();
    });

    expect(importsService.updateInvoice).toHaveBeenCalledWith('imp-2026-018', {
      invoiceNumber: 'HD-2026-088',
      invoiceDate: '2026-12-22',
      dnttNumber: 'DNTT-2026-001, DNTT-2026-002',
      isInvoiced: true,
    });

    // Click Hủy duyệt thực tế -> warning message mentions invoice metadata + auto-reset
    await act(async () => {
      findButton(getDialog(), 'Hủy duyệt thực tế').click();
    });
    const confirmText = document.body.textContent ?? '';
    expect(confirmText).toContain('HD-2026-088');
    expect(confirmText).toContain('DNTT-2026-001');
    expect(confirmText).toContain('Chưa xuất hóa đơn');
  });

  it('Wave 2 A.5: displays VAT (%) and Tổng sau VAT when showPrices=true and hides them completely when showPrices=false', async () => {
    const impWithVat = buildImportVoucher({
      status: 'approved',
      totalValue: 10_000_000,
      vatAmount: 1_000_000,
      totalAfterVat: 11_000_000,
      items: [
        {
          lineId: 1,
          productId: 'VT-THP-01',
          sku: 'VT-THP-01',
          name: 'Thép hình',
          unit: 'Cây',
          qty: 10,
          plannedQty: 10,
          acceptedQty: 10,
          unitPrice: 1_000_000,
          vatPercent: 10,
          vatAmount: 1_000_000,
          totalAfterVat: 11_000_000,
        },
      ],
    });

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: impWithVat,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          showPrices: true,
        }),
      );
    });
    const accText = getDialog().textContent?.replace(/\u00a0/g, ' ') ?? '';
    expect(accText).toContain('Trước VAT');
    expect(accText).toContain('Tiền VAT');
    expect(accText).toContain('Tổng sau VAT');
    expect(accText).toContain('11.000.000');

    await act(async () => {
      renderModal(
        createElement(ImportDetailModal, {
          isOpen: true,
          onClose: vi.fn(),
          selected: impWithVat,
          projectName: () => 'Dự án Cầu Rạch Miễu 2',
          showPrices: false,
        }),
      );
    });
    const storekeeperText = getDialog().textContent?.replace(/\u00a0/g, ' ') ?? '';
    expect(storekeeperText).not.toContain('VAT (%)');
    expect(storekeeperText).not.toContain('Tiền VAT');
    expect(storekeeperText).not.toContain('Tổng sau VAT');
    expect(storekeeperText).not.toContain('11.000.000');
  });
});
