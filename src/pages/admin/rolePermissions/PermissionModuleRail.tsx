import {
  Activity,
  Building2,
  FolderKanban,
  Layers,
  LayoutDashboard,
  ShieldCheck,
  ShoppingCart,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import type { PermissionModuleGroup } from '../../../lib/permissions/groupPermissionCatalog';
import { countSelected, keysOfGroup } from './rolePermissionHelpers';

const MODULE_ICONS: Record<string, LucideIcon> = {
  Overview: LayoutDashboard,
  Executive: Activity,
  Operations: FolderKanban,
  Purchasing: ShoppingCart,
  Suppliers: Building2,
  Warehouse,
  System: ShieldCheck,
  HRM: Users,
};

interface PermissionModuleRailProps {
  groups: PermissionModuleGroup[];
  visibleGroups: PermissionModuleGroup[];
  activeGroup: PermissionModuleGroup | null;
  selected: Set<string>;
  searchCrossModules: boolean;
  isFiltered: boolean;
  onSelectModule: (module: string) => void;
}

export default function PermissionModuleRail({
  groups,
  visibleGroups,
  activeGroup,
  selected,
  searchCrossModules,
  isFiltered,
  onSelectModule,
}: PermissionModuleRailProps) {
  const regularGroups = groups.filter(g => !g.isHiddenMenu);
  const hiddenGroups = groups.filter(g => g.isHiddenMenu);

  const renderItem = (fullGroup: PermissionModuleGroup) => {
    const fullKeys = keysOfGroup(fullGroup);
    const fullChecked = countSelected(fullKeys, selected);
    const isSelectedModule =
      !searchCrossModules &&
      fullGroup.module === (activeGroup?.module ?? visibleGroups[0]?.module);

    const matchingGroup = visibleGroups.find(
      g => g.module === fullGroup.module,
    );
    const matchingCount = matchingGroup
      ? matchingGroup.resources.reduce((sum, r) => sum + r.entries.length, 0)
      : 0;

    const Icon = MODULE_ICONS[fullGroup.module] ?? Layers;
    const isDimmed = isFiltered && matchingCount === 0 && !isSelectedModule;

    return (
      <button
        key={fullGroup.module}
        type="button"
        className={`admin-role-permissions-rail__item${
          isSelectedModule ? ' admin-role-permissions-rail__item--active' : ''
        }${isDimmed ? ' admin-role-permissions-rail__item--dimmed' : ''}`}
        aria-current={isSelectedModule ? 'true' : undefined}
        onClick={() => onSelectModule(fullGroup.module)}
      >
        <div className="admin-role-permissions-rail__item-main">
          <Icon
            size={15}
            className="admin-role-permissions-rail__icon"
            aria-hidden
          />
          <div className="flex flex-col min-w-0 text-left">
            <span className="admin-role-permissions-rail__label">
              {fullGroup.moduleLabel}
            </span>
            {fullGroup.isHiddenMenu && (
              <span className="admin-role-permissions-rail__hidden-pill">
                Tạm ẩn
              </span>
            )}
            {isFiltered && (
              <span className="text-xs opacity-75">
                {matchingCount > 0 ? `${matchingCount} kết quả` : '0 kết quả'}
              </span>
            )}
          </div>
        </div>
        <span
          className={`admin-role-permissions-rail__count tabular-nums${
            fullChecked > 0 ? ' admin-role-permissions-rail__count--granted' : ''
          }`}
        >
          {fullChecked}/{fullKeys.length}
        </span>
      </button>
    );
  };

  return (
    <nav className="admin-role-permissions-rail" aria-label="Phân hệ theo menu">
      <div className="admin-role-permissions-rail__eyebrow">
        Theo bố cục menu trái
      </div>
      {regularGroups.map(renderItem)}
      {hiddenGroups.length > 0 && (
        <>
          <div
            className="admin-role-permissions-rail__divider"
            role="separator"
            aria-orientation="horizontal"
          />
          {hiddenGroups.map(renderItem)}
        </>
      )}
    </nav>
  );
}
