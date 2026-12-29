import { useLocation, NavLink } from 'react-router-dom';
import { ArrowUpDown, Globe, Package, Ruler } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import PageShell from '../../components/ui/PageShell';
import MaterialCategoriesSettingsPanel from './MaterialCategoriesSettingsPanel';
import MaterialOriginsSettingsPanel from './MaterialOriginsSettingsPanel';
import MaterialSortOrderSettingsPanel from './MaterialSortOrderSettingsPanel';
import MaterialUnitsSettingsPanel from './MaterialUnitsSettingsPanel';

export default function SettingsPage() {
  const { pathname } = useLocation();
  const isOrigins = pathname.includes('/settings/material-origins');
  const isUnits = pathname.includes('/settings/material-units');
  const isSortOrder = pathname.includes('/settings/material-sort-order');

  const title = isSortOrder
    ? 'Thứ tự vật tư'
    : isOrigins
      ? 'Xuất xứ & Nhãn hiệu'
      : isUnits
        ? 'Đơn vị tính'
        : 'Cây vật tư';
  const subtitle = isSortOrder
    ? 'Quy định thứ tự ưu tiên hiển thị vật tư toàn hệ thống theo tiền tố mã và kéo thả.'
    : isOrigins
      ? 'Quản lý hãng sản xuất, quốc gia xuất xứ và nhóm nước dùng khi tạo mã vật tư.'
      : isUnits
        ? 'Danh sách đơn vị tính dùng khi tạo mã vật tư.'
        : 'Cấu trúc phân loại vật tư dùng chung trong kho.';

  return (
    <PageShell variant="settings">
      <PageHeader eyebrow="SLC · Thiết lập" title={title} subtitle={subtitle} />
      <div className="flex flex-wrap gap-2 border-b border-[var(--md-outline-variant)] mb-4">
        <NavLink
          to="/operations/settings/material-categories"
          className={({ isActive }) =>
            `px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
              isActive
                ? 'border-[var(--md-primary)] text-[var(--md-primary)] font-semibold'
                : 'border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`
          }
        >
          <Package size={16} aria-hidden />
          Cây vật tư
        </NavLink>
        <NavLink
          to="/operations/settings/material-units"
          className={({ isActive }) =>
            `px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
              isActive
                ? 'border-[var(--md-primary)] text-[var(--md-primary)] font-semibold'
                : 'border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`
          }
        >
          <Ruler size={16} aria-hidden />
          Đơn vị tính
        </NavLink>
        <NavLink
          to="/operations/settings/material-origins"
          className={({ isActive }) =>
            `px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
              isActive
                ? 'border-[var(--md-primary)] text-[var(--md-primary)] font-semibold'
                : 'border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`
          }
        >
          <Globe size={16} aria-hidden />
          Xuất xứ & Nhãn hiệu
        </NavLink>
        <NavLink
          to="/operations/settings/material-sort-order"
          className={({ isActive }) =>
            `px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap ${
              isActive
                ? 'border-[var(--md-primary)] text-[var(--md-primary)] font-semibold'
                : 'border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`
          }
        >
          <ArrowUpDown size={16} aria-hidden />
          Thứ tự vật tư
        </NavLink>
      </div>
      {isSortOrder ? (
        <MaterialSortOrderSettingsPanel />
      ) : isOrigins ? (
        <MaterialOriginsSettingsPanel />
      ) : isUnits ? (
        <MaterialUnitsSettingsPanel />
      ) : (
        <MaterialCategoriesSettingsPanel />
      )}
    </PageShell>
  );
}
