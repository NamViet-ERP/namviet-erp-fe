import { useState } from 'react';
import { BookOpen, SlidersHorizontal, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSession } from '../../../auth/AuthProvider';
import AdminMarkupSettingModal from '../../../components/purchasing/AdminMarkupSettingModal';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import SectionCard from '../../../components/ui/SectionCard';
import { isSessionAdmin } from '../../../constants/systemUsers';
import { useMarkupSettings } from '../../../hooks/useMarkupSettings';
import { usePermission } from '../../../hooks/usePermission';

export default function PurchaseMarkupSettingsPanel() {
  const { user, permissions } = useSession();
  const { hasAny } = usePermission();
  const canViewMarkup = hasAny(['purchasing.pricebook.view', 'purchasing.pricebook.update']);
  const isAdmin = isSessionAdmin(user);
  const roleLower = (user?.role ?? '').toLowerCase();
  const canEditMarkup =
    isAdmin ||
    roleLower.includes('director') ||
    roleLower.includes('manager') ||
    roleLower.includes('giam_doc') ||
    roleLower.includes('truong_phong') ||
    roleLower.includes('bld') ||
    permissions.includes('admin.users.view:all') ||
    permissions.includes('purchasing.pricebook.update') ||
    permissions.includes('purchasing.settings.update');

  const { config, isLoading, isSaving, saveConfig } = useMarkupSettings();
  const [modalOpen, setModalOpen] = useState(false);

  if (!canViewMarkup) {
    return (
      <SectionCard
        title="Hệ số markup Sổ giá chào thầu"
        description="Tỷ lệ cộng thêm trên giá vốn mua vào để tính đơn giá chào thầu cho dự án EPC."
      >
        <EmptyState
          icon={SlidersHorizontal}
          message="Bạn cần quyền xem Sổ giá chào thầu (purchasing.pricebook.view) để xem cấu hình hệ số markup."
        />
      </SectionCard>
    );
  }

  const overrideCount = Object.keys(config.itemOverrides ?? {}).length;

  return (
    <>
      <SectionCard
        title="Hệ số markup Sổ giá chào thầu"
        description="Cấu hình tỷ lệ cộng thêm mặc định và theo từng nhóm hàng cho đơn giá chào thầu EPC."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/operations/price-book" className="btn btn-outlined btn-sm">
              <BookOpen size={14} aria-hidden />
              <span>Mở Sổ giá chào thầu</span>
            </Link>
            {canEditMarkup ? (
              <Button
                type="button"
                variant="filled"
                size="sm"
                leftIcon={Zap}
                onClick={() => setModalOpen(true)}
              >
                Cấu hình Markup Quản Trị
              </Button>
            ) : null}
          </div>
        }
      >
        {isLoading ? (
          <p className="text-sm text-[var(--md-on-surface-variant)]">Đang tải cấu hình hệ số markup…</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                Markup chung mặc định
              </p>
              <p className="mt-1 text-xl font-bold text-[var(--md-on-surface)] tabular-nums">
                {config.globalMarkupPercent}%{' '}
                <span className="text-xs font-mono font-semibold text-[var(--md-primary)]">
                  (x{(1 + config.globalMarkupPercent / 100).toFixed(2)})
                </span>
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                Nhóm hàng cấu hình riêng
              </p>
              <p className="mt-1 text-xl font-bold text-[var(--md-on-surface)] tabular-nums">
                {config.categories.length} nhóm
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                Ngoại lệ theo mã hàng
              </p>
              <p className="mt-1 text-xl font-bold text-[var(--md-on-surface)] tabular-nums">
                {overrideCount} mã
              </p>
            </div>
          </div>
        )}

        {config.updatedAt ? (
          <p className="mt-4 text-xs text-[var(--md-on-surface-variant)]">
            Cập nhật lần cuối:{' '}
            <strong className="text-[var(--md-on-surface)]">
              {new Date(config.updatedAt).toLocaleDateString('vi-VN')}
            </strong>
            {config.updatedBy ? (
              <>
                {' '}bởi <strong className="text-[var(--md-on-surface)]">{config.updatedBy}</strong>
              </>
            ) : null}
          </p>
        ) : null}
      </SectionCard>

      {canEditMarkup ? (
        <AdminMarkupSettingModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          config={config}
          onSave={saveConfig}
          isSaving={isSaving}
        />
      ) : null}
    </>
  );
}
