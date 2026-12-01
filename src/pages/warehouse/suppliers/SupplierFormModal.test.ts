import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SupplierFormModal from './SupplierFormModal';
import {
  emptyForm,
  validateSupplierForm,
  type FormErrors,
  type SupplierFormState,
} from './SupplierShared';
import type { UpsertSupplierRequest } from '../../../types/wms';

vi.mock('../../../components/suppliers/SupplierAttachmentUploader', () => ({
  default: () => null,
}));

vi.mock('../../../components/suppliers/SupplierGroupTreePicker', () => ({
  default: () => null,
}));

function setNativeValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function Harness({
  initialForm = emptyForm,
  onValidatedSubmit,
}: {
  initialForm?: SupplierFormState;
  onValidatedSubmit: (body: UpsertSupplierRequest) => void;
}) {
  const [form, setForm] = useState<SupplierFormState>(initialForm);
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  return createElement(SupplierFormModal, {
    isOpen: true,
    editing: null,
    form,
    setForm,
    formErrors,
    setFormErrors,
    groupOptions: [],
    stagedFiles: [],
    onAddStagedFile: vi.fn(),
    onRemoveStagedFile: vi.fn(),
    stagedLinks: [],
    onAddStagedLink: vi.fn(),
    onRemoveStagedLink: vi.fn(),
    onAttachmentChanged: vi.fn(),
    isSaving: false,
    onClose: vi.fn(),
    onFetchNextCode: vi.fn(),
    onSubmit: e => {
      e.preventDefault();
      const res = validateSupplierForm(form, []);
      if (!res.ok) {
        setFormErrors(res.errors);
        return;
      }
      onValidatedSubmit(res.body);
    },
  });
}

describe('SupplierFormModal dynamic additionalContacts', () => {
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

  it('starts with 0 additional contacts, allows adding up to 2 additional (3 total), removing, and submitting additionalContacts', async () => {
    const onValidatedSubmit = vi.fn();

    await act(async () => {
      root.render(createElement(Harness, { onValidatedSubmit }));
    });

    expect(document.body.textContent).not.toContain('Liên hệ bổ sung #1');
    let addBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('+ Thêm liên hệ / SĐT (1/3)'),
    );
    expect(addBtn).toBeDefined();

    await act(async () => {
      addBtn!.click();
    });

    expect(document.body.textContent).toContain('Liên hệ bổ sung #1');
    addBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('+ Thêm liên hệ / SĐT (2/3)'),
    );
    expect(addBtn).toBeDefined();

    await act(async () => {
      addBtn!.click();
    });

    expect(document.body.textContent).toContain('Liên hệ bổ sung #2');
    const addBtnAfterMax = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('+ Thêm liên hệ / SĐT'),
    );
    expect(addBtnAfterMax).toBeUndefined();

    const removeSecondBtn = document.querySelector(
      'button[aria-label="Xóa liên hệ 2"]',
    ) as HTMLButtonElement;
    expect(removeSecondBtn).not.toBeNull();
    await act(async () => {
      removeSecondBtn.click();
    });

    expect(document.body.textContent).not.toContain('Liên hệ bổ sung #2');
    addBtn = Array.from(document.querySelectorAll('button')).find(b =>
      b.textContent?.includes('+ Thêm liên hệ / SĐT (2/3)'),
    );
    expect(addBtn).toBeDefined();

    await act(async () => {
      addBtn!.click();
    });

    const inputs = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
    const nameInput = inputs[1]!;
    const primaryPhoneInput = document.querySelector(
      'input[placeholder="0912345678"]',
    ) as HTMLInputElement;
    const positionInputs = Array.from(
      document.querySelectorAll('input[placeholder="VD: Sale, Giám đốc, Kỹ thuật"]'),
    ) as HTMLInputElement[];
    const phoneInputs = Array.from(
      document.querySelectorAll('input[placeholder="0912345678"]'),
    ) as HTMLInputElement[];
    const additionalNameInputs = Array.from(
      document.querySelectorAll('input[placeholder="VD: Trần Thị Bình"]'),
    ) as HTMLInputElement[];
    const additionalEmailInputs = Array.from(
      document.querySelectorAll('input[placeholder="sale@supplier.com"]'),
    ) as HTMLInputElement[];

    await act(async () => {
      setNativeValue(nameInput, 'Công ty Thiết bị Điện Nam Việt');
      setNativeValue(primaryPhoneInput, '0901111111');
      setNativeValue(positionInputs[0]!, 'Sale');
      setNativeValue(phoneInputs[1]!, '0902222222');
      setNativeValue(additionalNameInputs[0]!, 'Trần Thị Bình');
      setNativeValue(additionalEmailInputs[0]!, 'binh.sale@namviet.vn');
      setNativeValue(positionInputs[1]!, 'Kỹ thuật');
      setNativeValue(phoneInputs[2]!, '0903333333');
    });

    const formEl = document.getElementById('supplier-settings-form') as HTMLFormElement;
    await act(async () => {
      formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onValidatedSubmit).toHaveBeenCalledTimes(1);
    expect(onValidatedSubmit.mock.calls[0]![0]).toMatchObject({
      supplierName: 'Công ty Thiết bị Điện Nam Việt',
      contactPhone: '0901111111',
      additionalContacts: [
        {
          fullName: 'Trần Thị Bình',
          position: 'Sale',
          phone: '0902222222',
          email: 'binh.sale@namviet.vn',
        },
        {
          position: 'Kỹ thuật',
          phone: '0903333333',
        },
      ],
    });
  });

  it('rejects duplicate phone numbers across primary and additional contacts', async () => {
    const onValidatedSubmit = vi.fn();

    await act(async () => {
      root.render(
        createElement(Harness, {
          initialForm: {
            ...emptyForm,
            supplierName: 'Công ty ABC',
            contactPhone: '0901234567',
            additionalContacts: [
              { fullName: 'Sale A', position: 'Sale', phone: '0901234567', email: '' },
            ],
          },
          onValidatedSubmit,
        }),
      );
    });

    const formEl = document.getElementById('supplier-settings-form') as HTMLFormElement;
    await act(async () => {
      formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onValidatedSubmit).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Số điện thoại bị trùng với liên hệ khác.');
  });

  it('allows editing Mã NCC (supplierCode) when editing an existing supplier', async () => {
    const onValidatedSubmit = vi.fn();
    const editingSupplier = {
      id: 42,
      supplierCode: 'NCC-OLD-01',
      supplierName: 'Công ty Cổ phần Thép Hòa Phát',
      maxDebtDays: 30,
      approvalStatus: 'Approved',
      isBlacklisted: false,
      rating: 'A',
      createdAt: '2026-01-01T00:00:00Z',
    } as never;

    function EditHarness() {
      const [form, setForm] = useState<SupplierFormState>({
        ...emptyForm,
        supplierCode: 'NCC-OLD-01',
        supplierName: 'Công ty Cổ phần Thép Hòa Phát',
        contactPhone: '0901234567',
      });
      const [formErrors, setFormErrors] = useState<FormErrors>({});

      return createElement(SupplierFormModal, {
        isOpen: true,
        editing: editingSupplier,
        form,
        setForm,
        formErrors,
        setFormErrors,
        groupOptions: [],
        stagedFiles: [],
        onAddStagedFile: vi.fn(),
        onRemoveStagedFile: vi.fn(),
        stagedLinks: [],
        onAddStagedLink: vi.fn(),
        onRemoveStagedLink: vi.fn(),
        onAttachmentChanged: vi.fn(),
        isSaving: false,
        onClose: vi.fn(),
        onFetchNextCode: vi.fn(),
        onSubmit: e => {
          e.preventDefault();
          const res = validateSupplierForm(form, [], 42);
          if (!res.ok) {
            setFormErrors(res.errors);
            return;
          }
          onValidatedSubmit(res.body);
        },
      });
    }

    await act(async () => {
      root.render(createElement(EditHarness));
    });

    const codeInput = document.body.querySelector('input[value="NCC-OLD-01"]') as HTMLInputElement;
    expect(codeInput).toBeTruthy();
    expect(codeInput.disabled).toBe(false);
    expect(codeInput.readOnly).toBe(false);

    await act(async () => {
      setNativeValue(codeInput, 'NCC-NEW-99');
    });

    const formEl = document.getElementById('supplier-settings-form') as HTMLFormElement;
    await act(async () => {
      formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onValidatedSubmit).toHaveBeenCalledTimes(1);
    expect(onValidatedSubmit.mock.calls[0]![0]).toMatchObject({
      supplierCode: 'NCC-NEW-99',
    });
  });
});
