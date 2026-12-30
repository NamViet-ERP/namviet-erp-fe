import { AlertTriangle, Lock, Save, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import FormField from '../../components/ui/FormField';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import SectionCard from '../../components/ui/SectionCard';
import { showToast } from '../../components/ui/Toast';
import { usePermission } from '../../hooks/usePermission';
import {
  useSupplierPriceBookSettings,
  useUpdateSupplierPriceBookSettings,
} from '../../hooks/useSupplierPriceBook';
import { getApiErrorMessage } from '../../lib/apiClient';

export default function SupplierSettingsPage() {
  const { has } = usePermission();
  const canEdit = has('purchasing.supplier_price_book.approve');

  const settingsQuery = useSupplierPriceBookSettings();
  const updateMutation = useUpdateSupplierPriceBookSettings();

  const [thresholdPct, setThresholdPct] = useState('30');
  const [expiringSoonDays, setExpiringSoonDays] = useState('15');
  const [requireDeviationReason, setRequireDeviationReason] = useState(true);
  const [blockExpiredOnPo, setBlockExpiredOnPo] = useState(false);

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data) return;
    setThresholdPct(String(data.deviationThresholdPercent ?? 30));
    setExpiringSoonDays(String(data.expiringSoonDays ?? 15));
    setRequireDeviationReason(Boolean(data.requireDeviationReason));
    setBlockExpiredOnPo(Boolean(data.blockExpiredOnPo));
  }, [settingsQuery.data]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const parsedThreshold = Number(thresholdPct.replace(',', '.'));
    const parsedExpiringDays = Number(expiringSoonDays);

    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 1 || parsedThreshold > 500) {
      showToast('warning', 'Ngưỡng cảnh báo lệch giá (%) phải nằm trong khoảng 1 - 500.');
      return;
    }
    if (!Number.isInteger(parsedExpiringDays) || parsedExpiringDays < 1 || parsedExpiringDays > 365) {
      showToast('warning', 'Số ngày cảnh báo sắp hết hạn phải là số nguyên từ 1 - 365.');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        deviationThresholdPercent: parsedThreshold,
        expiringSoonDays: parsedExpiringDays,
        requireDeviationReason,
        blockExpiredOnPo,
      });
      showToast('success', 'Đã lưu thiết lập Sổ giá Nhà cung cấp.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể lưu thiết lập Sổ giá NCC.'));
    }
  };

  return (
    <PageShell variant="settings">
      <PageHeader
        eyebrow="Nhà cung cấp · Thiết lập"
        title="Thiết lập Sổ giá Nhà cung cấp"
        subtitle="Cấu hình ngưỡng kiểm soát chênh lệch giá, cảnh báo sắp hết hạn và chính sách áp dụng giá hết hạn trên Đơn hàng PO."
      />

      {!canEdit ? (
        <div
          role="status"
          className="mb-4 flex items-center gap-2.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-4 py-3 text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]"
        >
          <Lock size={15} className="shrink-0 text-[var(--md-primary)]" />
          <span>
            Bạn đang ở chế độ chỉ xem. Cần quyền <strong>Duyệt Sổ giá NCC</strong> để chỉnh sửa thiết lập.
          </span>
        </div>
      ) : null}

      <SectionCard
        title="Kiểm soát giá & Cảnh báo"
        subtitle="Các tham số này áp dụng tự động cho Sổ giá NCC và kiểm tra đơn giá khi lập PO."
      >
        {settingsQuery.isLoading ? (
          <div className="space-y-4 py-2">
            <div className="h-10 w-full animate-pulse rounded-lg bg-[var(--md-surface-container-low)]" />
            <div className="h-10 w-full animate-pulse rounded-lg bg-[var(--md-surface-container-low)]" />
            <div className="h-10 w-2/3 animate-pulse rounded-lg bg-[var(--md-surface-container-low)]" />
          </div>
        ) : settingsQuery.isError ? (
          <EmptyState
            message={getApiErrorMessage(settingsQuery.error, 'Không tải được thiết lập Sổ giá NCC.')}
            action={
              <Button type="button" variant="outlined" size="sm" onClick={() => void settingsQuery.refetch()}>
                Thử lại
              </Button>
            }
          />
        ) : (
          <form onSubmit={e => void handleSubmit(e)} className="space-y-5 max-w-2xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Ngưỡng cảnh báo lệch giá (%)" htmlFor="sup-setting-threshold" required>
                <input
                  id="sup-setting-threshold"
                  type="number"
                  step="any"
                  min={1}
                  max={500}
                  className="form-input"
                  value={thresholdPct}
                  onChange={e => setThresholdPct(e.target.value)}
                  disabled={!canEdit || updateMutation.isPending}
                />
                <p className="mt-1 text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
                  Cảnh báo khi giá mới chênh lệch vượt quá tỷ lệ % này so với giá hiệu lực gần nhất.
                </p>
              </FormField>

              <FormField label="Số ngày cảnh báo sắp hết hạn" htmlFor="sup-setting-expiring-days" required>
                <input
                  id="sup-setting-expiring-days"
                  type="number"
                  step={1}
                  min={1}
                  max={365}
                  className="form-input"
                  value={expiringSoonDays}
                  onChange={e => setExpiringSoonDays(e.target.value)}
                  disabled={!canEdit || updateMutation.isPending}
                />
                <p className="mt-1 text-[length:var(--fs-micro)] text-[var(--md-on-surface-variant)]">
                  Hiển thị nhãn “Sắp hết hạn” trên Sổ giá NCC khi ngày hết hiệu lực nằm trong số ngày này.
                </p>
              </FormField>
            </div>

            <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-lowest)] p-3.5">
              <label className="flex items-start gap-2.5 text-[length:var(--fs-sm)] text-[var(--md-on-surface)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={requireDeviationReason}
                  onChange={e => setRequireDeviationReason(e.target.checked)}
                  disabled={!canEdit || updateMutation.isPending}
                  className="mt-0.5 rounded border-[var(--md-outline)]"
                />
                <span>
                  <span className="font-medium block">Bắt buộc nhập lý do khi lệch giá</span>
                  <span className="text-[length:var(--fs-xs)] text-[var(--md-on-surface-variant)]">
                    Yêu cầu người tạo/import Excel giải trình lý do khi đơn giá vượt ngưỡng chênh lệch.
                  </span>
                </span>
              </label>
            </div>

            <FormField label="Chính sách khi giá hết hạn trên PO">
              <div
                role="radiogroup"
                aria-label="Chính sách khi giá hết hạn trên PO"
                className="inline-flex flex-row flex-wrap items-center gap-2 p-1 rounded-xl bg-[var(--md-surface-container-low)] border border-[var(--md-outline-variant)]"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={!blockExpiredOnPo}
                  disabled={!canEdit || updateMutation.isPending}
                  onClick={() => setBlockExpiredOnPo(false)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[length:var(--fs-xs)] font-medium whitespace-nowrap transition-colors ${
                    !blockExpiredOnPo
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  } disabled:opacity-60`}
                >
                  <AlertTriangle size={14} />
                  <span>Cảnh báo (cho phép tiếp tục)</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={blockExpiredOnPo}
                  disabled={!canEdit || updateMutation.isPending}
                  onClick={() => setBlockExpiredOnPo(true)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[length:var(--fs-xs)] font-medium whitespace-nowrap transition-colors ${
                    blockExpiredOnPo
                      ? 'bg-[var(--md-error)] text-[var(--md-on-error)] shadow-sm'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  } disabled:opacity-60`}
                >
                  <ShieldAlert size={14} />
                  <span>Chặn (không cho lập PO)</span>
                </button>
              </div>
            </FormField>

            {canEdit ? (
              <div className="pt-2 flex items-center justify-end border-t border-[var(--md-outline-variant)]">
                <Button
                  type="submit"
                  variant="filled"
                  size="sm"
                  leftIcon={Save}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Đang lưu…' : 'Lưu thiết lập'}
                </Button>
              </div>
            ) : null}
          </form>
        )}
      </SectionCard>
    </PageShell>
  );
}
