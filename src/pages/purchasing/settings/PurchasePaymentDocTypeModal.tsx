import { useState, type FormEvent } from 'react';
import Button from '../../../components/ui/Button';
import FormField from '../../../components/ui/FormField';
import Modal from '../../../components/ui/Modal';
import {
  suggestDocTypeCode,
  type PurchasePaymentDocTypeDto,
} from '../../../services/purchasePaymentDocTypesService';

export interface DocTypeFormSubmitPayload {
  code?: string | null;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

interface PurchasePaymentDocTypeModalProps {
  isOpen: boolean;
  target: PurchasePaymentDocTypeDto | null;
  defaultSortOrder: number;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (payload: DocTypeFormSubmitPayload) => Promise<void>;
}

const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export default function PurchasePaymentDocTypeModal({
  isOpen,
  target,
  defaultSortOrder,
  isSaving,
  onClose,
  onSubmit,
}: PurchasePaymentDocTypeModalProps) {
  const isEdit = Boolean(target);

  const [name, setName] = useState(() => target?.name ?? '');
  const [code, setCode] = useState(() => target?.code ?? '');
  const [codeTouched, setCodeTouched] = useState(() => Boolean(target));
  const [description, setDescription] = useState(() => target?.description ?? '');
  const [sortOrderText, setSortOrderText] = useState(() =>
    String(target?.sortOrder ?? defaultSortOrder),
  );
  const [isActive, setIsActive] = useState(() => target?.isActive ?? true);

  const [nameError, setNameError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [sortOrderError, setSortOrderError] = useState('');

  const handleNameChange = (nextName: string) => {
    setName(nextName);
    if (nameError) setNameError('');
    if (!isEdit && !codeTouched) {
      setCode(suggestDocTypeCode(nextName));
      if (codeError) setCodeError('');
    }
  };

  const handleCodeChange = (nextCode: string) => {
    setCodeTouched(true);
    setCode(nextCode.toUpperCase());
    if (codeError) setCodeError('');
  };

  const handleSortOrderChange = (nextVal: string) => {
    setSortOrderText(nextVal);
    if (sortOrderError) setSortOrderError('');
  };

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    const trimmedDesc = description.trim();
    const parsedSort = sortOrderText.trim() === '' ? 0 : Number(sortOrderText);

    let hasError = false;
    if (!trimmedName) {
      setNameError('Vui lòng nhập tên loại chứng từ');
      hasError = true;
    }
    if (!isEdit && trimmedCode && (trimmedCode.length > 32 || !CODE_RE.test(trimmedCode))) {
      setCodeError('Mã chỉ gồm chữ không dấu, số, "_" hoặc "-" (tối đa 32 ký tự)');
      hasError = true;
    }
    if (!Number.isFinite(parsedSort) || parsedSort < 0 || !Number.isInteger(parsedSort)) {
      setSortOrderError('Thứ tự hiển thị phải là số nguyên không âm');
      hasError = true;
    }
    if (hasError) return;

    await onSubmit({
      ...(isEdit ? {} : { code: trimmedCode || null }),
      name: trimmedName,
      description: trimmedDesc || null,
      sortOrder: parsedSort,
      isActive,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { if (!isSaving) onClose(); }}
      title={isEdit ? 'Sửa loại chứng từ thanh toán' : 'Thêm loại chứng từ thanh toán'}
      size="md"
      footer={
        <>
          <Button type="button" variant="outlined" disabled={isSaving} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="purchase-doc-type-form"
            variant="filled"
            loading={isSaving}
          >
            {isSaving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo loại chứng từ'}
          </Button>
        </>
      }
    >
      <form
        id="purchase-doc-type-form"
        onSubmit={e => { void handleSubmit(e); }}
        className="space-y-4 modal-form-bordered"
        noValidate
      >
        <FormField label="Tên loại chứng từ" htmlFor="doc-type-name" required error={nameError}>
          <input
            id="doc-type-name"
            type="text"
            className="form-input"
            value={name}
            onChange={e => handleNameChange(e.target.value)}
            placeholder="VD: Bảo lãnh tạm ứng"
            disabled={isSaving}
            autoFocus
          />
        </FormField>

        <FormField label="Mã chứng từ" htmlFor="doc-type-code" error={codeError}>
          <input
            id="doc-type-code"
            type="text"
            className="form-input font-mono uppercase"
            value={code}
            onChange={e => handleCodeChange(e.target.value)}
            placeholder="VD: BLTU hoặc BAO_LANH_TAM_UNG"
            disabled={isSaving || isEdit}
            readOnly={isEdit}
          />
          <p className="text-xs text-[var(--md-on-surface-variant)] mt-1">
            {isEdit
              ? 'Mã chứng từ được giữ cố định sau khi tạo để bảo toàn lịch sử PO và DNTT.'
              : 'Tự động gợi ý từ tên; có thể sửa trước khi tạo (để trống nếu muốn hệ thống tự sinh).'}
          </p>
        </FormField>

        <FormField label="Mô tả" htmlFor="doc-type-desc">
          <textarea
            id="doc-type-desc"
            rows={2}
            className="form-input"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="VD: Thư bảo lãnh tạm ứng do ngân hàng phát hành"
            disabled={isSaving}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <FormField label="Thứ tự hiển thị" htmlFor="doc-type-sort" error={sortOrderError}>
            <input
              id="doc-type-sort"
              type="number"
              min={0}
              step={1}
              className="form-input tabular-nums"
              value={sortOrderText}
              onChange={e => handleSortOrderChange(e.target.value)}
              disabled={isSaving}
            />
          </FormField>

          <div className="pt-1 sm:pt-6">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[var(--md-on-surface)] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--md-primary)]"
                checked={isActive}
                onChange={e => setIsActive(e.target.checked)}
                disabled={isSaving}
              />
              <span>Đang sử dụng</span>
            </label>
          </div>
        </div>
      </form>
    </Modal>
  );
}
