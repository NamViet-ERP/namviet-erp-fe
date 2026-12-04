import { useEffect, useState, type FormEvent } from 'react';
import { Lock, Minus, Plus, RotateCcw, Save } from 'lucide-react';
import Button from '../../../components/ui/Button';
import SectionCard from '../../../components/ui/SectionCard';
import { showToast } from '../../../components/ui/Toast';
import { usePermission } from '../../../hooks/usePermission';
import {
  usePoInstallmentSettings,
  useUpdatePoInstallmentSettings,
} from '../../../hooks/usePoInstallmentSettings';
import { getApiErrorMessage } from '../../../lib/apiClient';

export default function PoInstallmentSettingsCard() {
  const { has } = usePermission();
  const canUpdate = has('purchasing.settings.update');

  const {
    settings,
    maxInstallments,
    minAllowed,
    maxAllowed,
    isLoading,
  } = usePoInstallmentSettings();
  const updateMutation = useUpdatePoInstallmentSettings();

  const [draftValue, setDraftValue] = useState<string>(String(maxInstallments));

  useEffect(() => {
    setDraftValue(String(maxInstallments));
  }, [maxInstallments]);

  const parsedValue = Number(draftValue);
  const hasValidInteger = draftValue.trim() !== '' && Number.isInteger(parsedValue);
  const isValid =
    hasValidInteger &&
    parsedValue >= minAllowed &&
    parsedValue <= maxAllowed;
  const isDirty = isValid && parsedValue !== maxInstallments;
  const isDisabled = !canUpdate || isLoading || updateMutation.isPending;

  const baseNumeric = hasValidInteger ? parsedValue : maxInstallments;
  const canDecrement = !isDisabled && baseNumeric > minAllowed;
  const canIncrement = !isDisabled && baseNumeric < maxAllowed;

  const handleStep = (delta: number) => {
    if (isDisabled) return;
    const next = Math.max(minAllowed, Math.min(maxAllowed, baseNumeric + delta));
    setDraftValue(String(next));
  };

  const handleReset = () => {
    setDraftValue(String(maxInstallments));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canUpdate) return;
    if (!isValid) {
      showToast(
        'warning',
        `Số đợt thanh toán tối đa phải là số nguyên từ ${minAllowed} đến ${maxAllowed}.`,
      );
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync(parsedValue);
      showToast(
        'success',
        `Đã lưu cấu hình số đợt thanh toán PO tối đa: ${updated.maxInstallments} đợt.`,
      );
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể lưu cấu hình số đợt thanh toán PO.'));
    }
  };

  return (
    <SectionCard
      title="Số đợt thanh toán PO tối đa"
      description="Giới hạn số đợt thanh toán tối đa có thể chia khi tạo Đơn hàng (PO)."
      className="mb-4"
    >
      <form
        onSubmit={event => { void handleSubmit(event); }}
        className="flex flex-wrap items-center gap-3"
      >
        <label
          htmlFor="po-max-installments-input"
          className="text-sm font-medium text-[var(--md-on-surface)] whitespace-nowrap"
        >
          Số đợt tối đa
        </label>

        <div className="inline-flex flex-wrap items-center gap-2.5">
          <div
            className={[
              'inline-flex items-center h-9 rounded-[var(--radius-md)] border bg-[var(--md-surface)] overflow-hidden transition-colors',
              !isValid && draftValue.trim() !== ''
                ? 'border-[var(--md-error)] focus-within:border-[var(--md-error)] focus-within:ring-2 focus-within:ring-[color-mix(in_srgb,var(--md-error)_22%,transparent)]'
                : 'border-[var(--md-outline-variant)] focus-within:border-[var(--nv-action)] focus-within:ring-2 focus-within:ring-[color-mix(in_srgb,var(--nv-amber)_28%,transparent)]',
              isDisabled ? 'opacity-65 bg-[var(--md-surface-container-high)]' : '',
            ].filter(Boolean).join(' ')}
          >
            <button
              type="button"
              onClick={() => handleStep(-1)}
              disabled={!canDecrement}
              aria-label="Giảm số đợt tối đa"
              className="h-full w-9 inline-flex items-center justify-center border-r border-[var(--md-outline-variant)] text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Minus size={14} aria-hidden />
            </button>

            <input
              id="po-max-installments-input"
              type="number"
              min={minAllowed}
              max={maxAllowed}
              step={1}
              value={draftValue}
              disabled={isDisabled}
              readOnly={!canUpdate}
              onChange={event => setDraftValue(event.target.value)}
              aria-label="Số đợt thanh toán PO tối đa"
              className="w-16 h-full px-2 bg-transparent text-center text-sm font-semibold text-[var(--md-on-surface)] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />

            <button
              type="button"
              onClick={() => handleStep(1)}
              disabled={!canIncrement}
              aria-label="Tăng số đợt tối đa"
              className="h-full w-9 inline-flex items-center justify-center border-l border-[var(--md-outline-variant)] text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <Plus size={14} aria-hidden />
            </button>
          </div>

          <span className="text-sm text-[var(--md-on-surface-variant)] whitespace-nowrap">
            đợt ({minAllowed}–{maxAllowed})
          </span>
        </div>

        <div className="inline-flex flex-wrap items-center gap-2">
          {canUpdate ? (
            <>
              <Button
                type="submit"
                variant="filled"
                size="md"
                leftIcon={Save}
                loading={updateMutation.isPending}
                disabled={isLoading || updateMutation.isPending || !isValid || !isDirty}
              >
                {updateMutation.isPending ? 'Đang lưu…' : 'Lưu cấu hình'}
              </Button>

              {isDirty && !updateMutation.isPending ? (
                <>
                  <Button
                    type="button"
                    variant="text"
                    size="sm"
                    leftIcon={RotateCcw}
                    onClick={handleReset}
                  >
                    Hoàn tác
                  </Button>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[color-mix(in_srgb,var(--nv-amber)_18%,transparent)] text-[var(--md-on-surface)] whitespace-nowrap">
                    Chưa lưu
                  </span>
                </>
              ) : null}
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">
              <Lock size={14} aria-hidden />
              Chỉ xem (cần quyền purchasing.settings.update)
            </span>
          )}
        </div>
      </form>

      {!isValid && draftValue.trim() !== '' ? (
        <p className="mt-2 text-xs text-[var(--md-error)]">
          Vui lòng nhập số nguyên từ {minAllowed} đến {maxAllowed}.
        </p>
      ) : null}

      {settings.updatedAt ? (
        <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">
          Cập nhật lần cuối:{' '}
          <strong className="text-[var(--md-on-surface)]">
            {new Date(settings.updatedAt).toLocaleDateString('vi-VN')}
          </strong>
          {settings.updatedBy ? (
            <>
              {' '}bởi <strong className="text-[var(--md-on-surface)]">{settings.updatedBy}</strong>
            </>
          ) : null}
        </p>
      ) : null}
    </SectionCard>
  );
}
