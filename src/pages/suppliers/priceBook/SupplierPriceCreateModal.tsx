import { AlertTriangle, History } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import HrmDatePicker from '../../../components/hr/HrmDatePicker';
import Button from '../../../components/ui/Button';
import CurrencyInput from '../../../components/ui/CurrencyInput';
import FormField from '../../../components/ui/FormField';
import MaterialAutocomplete from '../../../components/ui/MaterialAutocomplete';
import Modal from '../../../components/ui/Modal';
import SupplierAutocomplete from '../../../components/ui/SupplierAutocomplete';
import { showToast } from '../../../components/ui/Toast';
import MaterialUnitSelect from '../../../components/warehouse/MaterialUnitSelect';
import {
  useCreateSupplierPriceEntry,
  useLatestPurchaseSuggestion,
  useUpdateSupplierPriceEntry,
} from '../../../hooks/useSupplierPriceBook';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { resolveMediaUrl } from '../../../lib/hrm/employeeApiMapper';
import type { MaterialApiDto } from '../../../services/materialsService';
import { supplierPriceBookService, type SupplierPriceEntryDto } from '../../../services/supplierPriceBookService';
import { findSupplierByName, type SupplierApiDto } from '../../../services/suppliersService';
import { parseCurrencyInput } from '../../../utils/currencyInput';
import MaterialImageField from '../../warehouse/materials/MaterialImageField';
import { computePricePerKg, isPriceDeviationError } from './supplierPriceBookUtils';

interface SupplierPriceCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  materials: MaterialApiDto[];
  suppliers: SupplierApiDto[];
  canApprove: boolean;
  defaultSupplierId?: number | null;
  editEntry?: SupplierPriceEntryDto | null;
}

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function SupplierPriceCreateModal({
  isOpen,
  onClose,
  materials,
  suppliers,
  canApprove,
  defaultSupplierId,
  editEntry = null,
}: SupplierPriceCreateModalProps) {
  const createMutation = useCreateSupplierPriceEntry();
  const updateMutation = useUpdateSupplierPriceEntry();
  const isEdit = Boolean(editEntry);
  const isActiveEdit = editEntry?.status === 'Active';
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const [materialCode, setMaterialCode] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [unit, setUnit] = useState('');
  const [kgPerUnit, setKgPerUnit] = useState('');
  const [unitPriceRaw, setUnitPriceRaw] = useState('');
  const [validFrom, setValidFrom] = useState(todayIsoDate);
  const [validTo, setValidTo] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [note, setNote] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);
  const [deviationReason, setDeviationReason] = useState('');
  const [deviationWarning, setDeviationWarning] = useState<string | null>(null);
  const [autoSuggestedCode, setAutoSuggestedCode] = useState<string | null>(null);
  const [wasAutoApplied, setWasAutoApplied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDeviationReason('');
    setDeviationWarning(null);
    setAutoSuggestedCode(null);
    setWasAutoApplied(false);

    if (editEntry) {
      setMaterialCode(editEntry.materialCode);
      setSupplierName(editEntry.supplierName ?? '');
      setUnit(editEntry.unit ?? '');
      setKgPerUnit(editEntry.kgPerUnit != null ? String(editEntry.kgPerUnit) : '');
      setUnitPriceRaw(String(editEntry.unitPrice));
      setValidFrom(editEntry.validFrom?.slice(0, 10) ?? todayIsoDate());
      setValidTo(editEntry.validTo ? editEntry.validTo.slice(0, 10) : '');
      setImageUrl(editEntry.imageUrl ?? null);
      setIsUploadingImage(false);
      setNote(editEntry.note ?? '');
      setAutoApprove(false);
      return;
    }

    setMaterialCode('');
    setUnit('');
    setKgPerUnit('');
    setUnitPriceRaw('');
    setValidFrom(todayIsoDate());
    setValidTo('');
    setImageUrl(null);
    setIsUploadingImage(false);
    setNote('');
    setAutoApprove(false);

    if (defaultSupplierId) {
      const matched = suppliers.find(s => s.id === defaultSupplierId);
      setSupplierName(matched?.supplierName ?? '');
    } else {
      setSupplierName('');
    }
  }, [isOpen, defaultSupplierId, suppliers, editEntry]);

  const selectedMaterial = useMemo(
    () => materials.find(m => m.materialCode === materialCode),
    [materials, materialCode],
  );

  const selectedSupplier = useMemo(
    () => (supplierName.trim() ? findSupplierByName(suppliers, supplierName) : undefined),
    [suppliers, supplierName],
  );

  const supplierId = selectedSupplier?.id ?? null;
  const { data: latestSuggestion } = useLatestPurchaseSuggestion(
    materialCode,
    supplierId ? Number(supplierId) : null,
    isOpen && !editEntry && Boolean(materialCode),
  );

  useEffect(() => {
    if (!isOpen || isEdit || !materialCode || !latestSuggestion?.found) return;
    if (autoSuggestedCode === materialCode) return;

    setAutoSuggestedCode(materialCode);
    if (!unitPriceRaw.trim() && latestSuggestion.unitPrice != null && latestSuggestion.unitPrice > 0) {
      setUnitPriceRaw(String(latestSuggestion.unitPrice));
      if (!kgPerUnit.trim() && latestSuggestion.kgPerUnit != null && latestSuggestion.kgPerUnit > 0) {
        setKgPerUnit(String(latestSuggestion.kgPerUnit));
      }
      if (!unit.trim() && latestSuggestion.unit) {
        setUnit(latestSuggestion.unit);
      }
      if (!supplierName.trim() && latestSuggestion.supplierId != null) {
        const matched = suppliers.find(s => s.id === latestSuggestion.supplierId);
        const resolvedName = matched?.supplierName ?? latestSuggestion.supplierName ?? '';
        if (resolvedName) {
          setSupplierName(resolvedName);
        }
      }
      setWasAutoApplied(true);
    } else {
      setWasAutoApplied(false);
    }
  }, [
    isOpen,
    isEdit,
    materialCode,
    latestSuggestion,
    autoSuggestedCode,
    unitPriceRaw,
    kgPerUnit,
    unit,
    supplierName,
    suppliers,
  ]);

  const handleMaterialChange = (code: string) => {
    setMaterialCode(code);
    setAutoSuggestedCode(null);
    setWasAutoApplied(false);
    const mat = materials.find(m => m.materialCode === code);
    if (mat) {
      setUnit(mat.unit || '');
      const maybeKg = (mat as unknown as { kgPerUnit?: number | null }).kgPerUnit;
      if (maybeKg && maybeKg > 0) {
        setKgPerUnit(String(maybeKg));
      }
    }
    setDeviationWarning(null);
  };

  const handleApplySuggestion = () => {
    if (!latestSuggestion?.found || latestSuggestion.unitPrice == null) return;
    setUnitPriceRaw(String(latestSuggestion.unitPrice));
    if (!kgPerUnit.trim() && latestSuggestion.kgPerUnit != null && latestSuggestion.kgPerUnit > 0) {
      setKgPerUnit(String(latestSuggestion.kgPerUnit));
    }
    if (!unit.trim() && latestSuggestion.unit) {
      setUnit(latestSuggestion.unit);
    }
    if (!supplierName.trim() && latestSuggestion.supplierId != null) {
      const matched = suppliers.find(s => s.id === latestSuggestion.supplierId);
      const resolvedName = matched?.supplierName ?? latestSuggestion.supplierName ?? '';
      if (resolvedName) {
        setSupplierName(resolvedName);
      }
    }
    setDeviationWarning(null);
    setWasAutoApplied(true);
  };

  const handleImageSelect = async (file: File) => {
    try {
      setIsUploadingImage(true);
      const res = await supplierPriceBookService.uploadImage(file, materialCode.trim() || undefined);
      setImageUrl(res.imageUrl);
      showToast('success', 'Đã tải lên hình ảnh đơn giá.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể tải ảnh lên.'));
    } finally {
      setIsUploadingImage(false);
    }
  };

  const parsedPrice = parseCurrencyInput(unitPriceRaw);
  const parsedKg = Number(kgPerUnit.replace(',', '.'));
  const pricePerKg = computePricePerKg(parsedPrice, Number.isFinite(parsedKg) ? parsedKg : null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEdit && !materialCode.trim()) {
      showToast('warning', 'Vui lòng chọn vật tư.');
      return;
    }
    if (!isEdit && supplierName.trim() && !selectedSupplier) {
      showToast('warning', 'Nhà cung cấp không hợp lệ. Vui lòng chọn từ danh sách hoặc để trống (Tham chiếu chung).');
      return;
    }
    if (!isActiveEdit && (!Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
      showToast('warning', 'Đơn giá chưa VAT phải lớn hơn 0.');
      return;
    }
    if (validTo && validFrom && validTo < validFrom) {
      showToast('warning', 'Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }
    if (deviationWarning && !deviationReason.trim()) {
      showToast('warning', 'Vui lòng nhập lý do chênh lệch giá (>30%).');
      return;
    }

    try {
      if (isEdit && editEntry) {
        await updateMutation.mutateAsync({
          id: editEntry.id,
          body: isActiveEdit
            ? {
                supplierId: editEntry.supplierId,
                unit: editEntry.unit,
                kgPerUnit: editEntry.kgPerUnit,
                unitPrice: editEntry.unitPrice,
                currency: editEntry.currency || 'VND',
                vatIncluded: editEntry.vatIncluded,
                vatRate: editEntry.vatRate,
                validFrom: editEntry.validFrom?.slice(0, 10) || todayIsoDate(),
                validTo: validTo || null,
                imageUrl: imageUrl?.trim() || null,
                note: note.trim() || null,
                priceDeviationReason: editEntry.priceDeviationReason ?? null,
              }
            : {
                supplierId: editEntry.supplierId,
                unit: unit.trim() || selectedMaterial?.unit || editEntry.unit || undefined,
                kgPerUnit: kgPerUnit.trim() && Number.isFinite(parsedKg) && parsedKg > 0 ? parsedKg : null,
                unitPrice: parsedPrice,
                currency: editEntry.currency || 'VND',
                vatIncluded: editEntry.vatIncluded,
                vatRate: editEntry.vatRate,
                validFrom: validFrom || editEntry.validFrom?.slice(0, 10) || todayIsoDate(),
                validTo: validTo || null,
                imageUrl: imageUrl?.trim() || null,
                note: note.trim() || null,
                priceDeviationReason: deviationReason.trim() || null,
              },
        });
        showToast('success', `Đã cập nhật đơn giá ${editEntry.materialCode}.`);
        onClose();
        return;
      }

      await createMutation.mutateAsync({
        materialCode: materialCode.trim(),
        supplierId: selectedSupplier?.id ?? null,
        unit: unit.trim() || selectedMaterial?.unit || undefined,
        kgPerUnit: kgPerUnit.trim() && Number.isFinite(parsedKg) && parsedKg > 0 ? parsedKg : null,
        unitPrice: parsedPrice,
        currency: 'VND',
        vatIncluded: false,
        validFrom: validFrom || null,
        validTo: validTo || null,
        imageUrl: imageUrl?.trim() || null,
        source: 'Manual',
        note: note.trim() || null,
        priceDeviationReason: deviationReason.trim() || null,
        autoApprove: canApprove ? autoApprove : false,
      });

      showToast(
        'success',
        canApprove && autoApprove
          ? `Đã thêm và duyệt ngay đơn giá cho ${materialCode}.`
          : `Đã tạo đề xuất giá cho ${materialCode} (Chờ duyệt).`,
      );
      onClose();
    } catch (err) {
      const msg = getApiErrorMessage(err, isEdit ? 'Không thể cập nhật đơn giá NCC.' : 'Không thể tạo đơn giá NCC.');
      if (isPriceDeviationError(msg)) {
        setDeviationWarning(msg);
        showToast('warning', 'Giá mới chênh lệch >30% — vui lòng nhập lý do chênh lệch.');
        return;
      }
      showToast('error', msg);
    }
  };

  const modalTitle = isEdit
    ? isActiveEdit
      ? 'Cập nhật đơn giá NCC (Đang hiệu lực)'
      : 'Sửa đơn giá NCC (Chờ duyệt)'
    : 'Thêm đơn giá Nhà cung cấp';

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { if (!isSaving) onClose(); }}
      title={modalTitle}
      size="lg"
      footer={
        <>
          <Button type="button" variant="outlined" size="sm" onClick={onClose} disabled={isSaving || isUploadingImage}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="supplier-price-create-form"
            variant="filled"
            size="sm"
            disabled={isSaving || isUploadingImage}
          >
            {isUploadingImage ? 'Đang tải ảnh…' : isSaving ? 'Đang lưu…' : isEdit ? 'Lưu thay đổi' : 'Lưu đơn giá'}
          </Button>
        </>
      }
    >
      <form id="supplier-price-create-form" onSubmit={e => void handleSubmit(e)} className="space-y-4">
        {!isEdit && latestSuggestion?.found && latestSuggestion.unitPrice != null ? (
          <div
            data-testid="latest-purchase-suggestion-banner"
            className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-primary-container)]/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-start gap-2 text-[length:var(--fs-xs)] text-[var(--md-on-surface)]">
              <History size={15} className="shrink-0 mt-0.5 text-[var(--md-primary)]" />
              <div>
                <span className="font-medium">
                  {wasAutoApplied ? 'Đã gợi ý theo lần mua gần nhất: ' : 'Gợi ý theo lần mua gần nhất: '}
                </span>
                <span className="font-mono font-semibold text-[var(--md-primary)]">
                  {latestSuggestion.unitPrice.toLocaleString('vi-VN')} đ
                  {latestSuggestion.unit ? `/${latestSuggestion.unit}` : ''}
                </span>
                {(latestSuggestion.supplierName || latestSuggestion.referenceCode || latestSuggestion.purchaseDate) ? (
                  <span className="text-[var(--md-on-surface-variant)]">
                    {' '}
                    (
                    {[
                      latestSuggestion.supplierName,
                      latestSuggestion.referenceCode,
                      latestSuggestion.purchaseDate?.slice(0, 10),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    )
                  </span>
                ) : null}
              </div>
            </div>
            {!wasAutoApplied || !Number.isFinite(parsedPrice) || parsedPrice !== latestSuggestion.unitPrice ? (
              <Button
                type="button"
                variant="outlined"
                size="sm"
                onClick={handleApplySuggestion}
              >
                {wasAutoApplied ? 'Áp dụng lại' : 'Áp dụng gợi ý'}
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <FormField label="Vật tư" required>
            <MaterialAutocomplete
              value={materialCode}
              onChange={handleMaterialChange}
              materials={materials}
              disabled={isEdit}
              fallbackLabel={editEntry ? `${editEntry.materialCode} — ${editEntry.materialName}` : undefined}
              placeholder="Tìm mã hoặc tên vật tư…"
            />
          </FormField>

          <FormField label="Nhà cung cấp (để trống = Tham chiếu chung)">
            <SupplierAutocomplete
              value={supplierName}
              onChange={val => {
                setSupplierName(val);
                setDeviationWarning(null);
              }}
              suppliers={suppliers}
              disabled={isEdit}
              placeholder="Chọn NCC hoặc để trống…"
            />
          </FormField>

          <MaterialUnitSelect
            value={unit}
            onChange={setUnit}
            preserveUnknownValue
            required
            variant="form"
            disabled={isActiveEdit}
          />

          <FormField label="Barem quy đổi (Kg / ĐVT)">
            <input
              type="number"
              step="any"
              min="0"
              className="form-input"
              value={kgPerUnit}
              onChange={e => setKgPerUnit(e.target.value)}
              disabled={isActiveEdit}
              placeholder="Ví dụ: 18.5 (nếu tính theo kg)"
            />
          </FormField>

          <FormField label="Đơn giá (chưa VAT, VNĐ)" required>
            <CurrencyInput
              value={unitPriceRaw}
              onChange={val => {
                setUnitPriceRaw(val);
                setDeviationWarning(null);
              }}
              suffix="VNĐ"
              min={0}
              maxDecimals={2}
              disabled={isActiveEdit}
              ariaLabel="Đơn giá chưa VAT"
            />
            {isActiveEdit ? (
              <p className="mt-1 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                Đơn giá đang hiệu lực không thể sửa trực tiếp. Để đổi giá, vui lòng tạo đề xuất giá mới.
              </p>
            ) : null}
            {pricePerKg !== null ? (
              <p className="mt-1 text-[length:var(--fs-xs)] text-[var(--md-primary)] font-mono">
                Quy đổi: {Math.round(pricePerKg).toLocaleString('vi-VN')} đ/kg
              </p>
            ) : null}
          </FormField>

          <div className="grid grid-cols-2 gap-2.5">
            <FormField label="Hiệu lực từ" htmlFor="supplier-price-valid-from" required>
              <HrmDatePicker
                id="supplier-price-valid-from"
                value={validFrom}
                onChange={setValidFrom}
                disabled={isActiveEdit}
                placeholder="dd/mm/yyyy"
              />
            </FormField>
            <FormField label="Hiệu lực đến" htmlFor="supplier-price-valid-to">
              <HrmDatePicker
                id="supplier-price-valid-to"
                value={validTo}
                onChange={setValidTo}
                min={validFrom || undefined}
                placeholder="dd/mm/yyyy"
              />
            </FormField>
          </div>
        </div>

        <FormField label="Ghi chú">
          <textarea
            className="form-input min-h-[68px]"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Ghi chú điều kiện giao hàng, thanh toán, báo giá đính kèm…"
          />
        </FormField>

        <MaterialImageField
          label="Hình ảnh báo giá / vật tư"
          variant="form"
          previewUrl={imageUrl ? (resolveMediaUrl(imageUrl) ?? null) : null}
          onSelectFile={file => void handleImageSelect(file)}
          onRemove={() => setImageUrl(null)}
          hint="Hỗ trợ định dạng JPG, PNG, WEBP, GIF (tối đa 10MB). Cho phép đính kèm hoặc cập nhật ảnh ở cả chế độ tạo mới và chỉnh sửa."
        />

        {deviationWarning ? (
          <div className="rounded-xl border border-[var(--tint-warning-border)] bg-[var(--md-warning-container)] p-3 space-y-2.5">
            <div className="flex items-start gap-2 text-[length:var(--fs-xs)] text-[var(--md-on-warning-container)] font-medium">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[var(--md-warning)]" />
              <span>{deviationWarning}</span>
            </div>
            <FormField label="Lý do chênh lệch giá (>30%)" required>
              <input
                type="text"
                className="form-input bg-[var(--md-surface)]"
                value={deviationReason}
                onChange={e => setDeviationReason(e.target.value)}
                placeholder="Nhập lý do chênh lệch >30% so với giá hiệu lực gần nhất…"
                autoFocus
              />
            </FormField>
          </div>
        ) : null}

        {canApprove && !isEdit ? (
          <label className="flex items-start gap-2.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-3.5 py-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={e => setAutoApprove(e.target.checked)}
              className="mt-0.5 rounded border-[var(--md-outline)] shrink-0"
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-[length:var(--fs-sm)] font-medium text-[var(--md-on-surface)]">
                Duyệt ngay (chuyển thẳng sang Đang hiệu lực)
              </span>
              <span className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                Chỉ hiển thị cho tài khoản có quyền Duyệt (Admin / BLĐ / Trưởng phòng). Nhân viên thường tạo sẽ tự động vào Chờ duyệt.
              </span>
            </span>
          </label>
        ) : null}
      </form>
    </Modal>
  );
}
