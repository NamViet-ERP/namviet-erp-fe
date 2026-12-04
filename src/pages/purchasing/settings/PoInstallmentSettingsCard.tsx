import { useEffect, useState, type FormEvent } from 'react';
import { Lock, Save } from 'lucide-react';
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
  const isValid =
    draftValue.trim() !== '' &&
    Number.isInteger(parsedValue) &&
    parsedValue >= minAllowed &&
    parsedValue <= maxAllowed;
  const isDirty = isValid && parsedValue !== maxInstallments;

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
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="po-max-installments-input"
            className="text-sm font-medium text-[var(--md-on-surface)] whitespace-nowrap"
          >
            Số đợt tối đa
          </label>
          <div className="inline-flex items-center gap-2">
            <input
              id="po-max-installments-input"
              type="number"
              min={minAllowed}
              max={maxAllowed}
              step={1}
              value={draftValue}
              disabled={!canUpdate || isLoading || updateMutation.isPending}
              readOnly={!canUpdate}
              onChange={event => setDraftValue(event.target.value)}
              aria-label="Số đợt thanh toán PO tối đa"
              className="form-input form-input-md w-24 text-right tabular-nums"
            />
            <span className="text-sm text-[var(--md-on-surface-variant)] whitespace-nowrap">
              đợt (từ {minAllowed} đến {maxAllowed})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canUpdate ? (
            <Button
              type="submit"
              variant="filled"
              size="sm"
              leftIcon={Save}
              disabled={isLoading || updateMutation.isPending || !isValid || !isDirty}
            >
              {updateMutation.isPending ? 'Đang lưu…' : 'Lưu cấu hình'}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">
              <Lock size={14} aria-hidden />
              Chỉ xem (cần quyền purchasing.settings.update)
            </span>
          )}
        </div>
      </form>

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
