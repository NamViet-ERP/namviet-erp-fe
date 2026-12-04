import { FileCheck2, SlidersHorizontal } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import PurchaseMarkupSettingsPanel from './settings/PurchaseMarkupSettingsPanel';
import PurchasePaymentDocTypesPanel from './settings/PurchasePaymentDocTypesPanel';
import PoInstallmentSettingsCard from './settings/PoInstallmentSettingsCard';

type PurchasingSettingsTab = 'doc-types' | 'markup';

function resolveInitialTab(pathname: string, tabParam: string | null): PurchasingSettingsTab {
  if (!pathname.includes('/doc-types') && tabParam === 'markup') {
    return 'markup';
  }
  return 'doc-types';
}

export default function PurchasingSettingsPage() {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = resolveInitialTab(pathname, searchParams.get('tab'));

  const setActiveTab = (nextTab: PurchasingSettingsTab) => {
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'doc-types') next.delete('tab');
        else next.set('tab', nextTab);
        return next;
      },
      { replace: true },
    );
  };

  const subtitle =
    activeTab === 'markup'
      ? 'Xem và thiết lập hệ số markup Sổ giá chào thầu cho các nhóm vật tư.'
      : 'Quản lý danh mục loại chứng từ bắt buộc theo từng đợt thanh toán PO và DNTT.';

  return (
    <PageShell variant="settings">
      <PageHeader
        eyebrow="Mua hàng · Thiết lập"
        title="Thiết lập Mua hàng"
        subtitle={subtitle}
      />

      <div
        role="tablist"
        aria-label="Danh mục thiết lập mua hàng"
        className="flex gap-2 border-b border-[var(--md-outline-variant)] mb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'doc-types'}
          onClick={() => setActiveTab('doc-types')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'doc-types'
              ? 'border-[var(--md-primary)] text-[var(--md-primary)] font-semibold'
              : 'border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
          }`}
        >
          <FileCheck2 size={16} aria-hidden />
          Loại chứng từ thanh toán
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'markup'}
          onClick={() => setActiveTab('markup')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'markup'
              ? 'border-[var(--md-primary)] text-[var(--md-primary)] font-semibold'
              : 'border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
          }`}
        >
          <SlidersHorizontal size={16} aria-hidden />
          Hệ số markup Sổ giá
        </button>
      </div>

      {activeTab === 'markup' ? (
        <PurchaseMarkupSettingsPanel />
      ) : (
        <>
          <PoInstallmentSettingsCard />
          <PurchasePaymentDocTypesPanel />
        </>
      )}
    </PageShell>
  );
}
