import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Clock, Search, X } from 'lucide-react';
import { useSession } from '../../auth/AuthProvider';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { unifiedSidebarMenu } from '../../constants/sidebarMenus';
import { isNavItemAccessible } from '../../lib/protectedNavigation';
import { removeVietnameseTones } from '../../lib/vietnamese';
import '../../styles/pages/workspace-home.css';
import type { SidebarChildItem, SidebarMenuItem } from '../../types';

const RECENT_IDS_STORAGE_KEY = 'mayzer_workspace_recent_ids';
const MAX_RECENT_ITEMS = 5;

interface LauncherGroup {
  id: string;
  label: string;
  icon: SidebarMenuItem['icon'];
  items: SidebarChildItem[];
}

function normalizeQuery(value: string): string {
  return removeVietnameseTones(value).trim().toLowerCase();
}

function formatVietnameseDate(): string {
  try {
    const formatted = new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return '';
  }
}

function readRecentIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_RECENT_ITEMS)
      : [];
  } catch {
    return [];
  }
}

function saveRecentId(itemId: string): string[] {
  const prev = readRecentIds();
  const next = [itemId, ...prev.filter(id => id !== itemId)].slice(0, MAX_RECENT_ITEMS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_IDS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

function getColumnCountForWidth(width: number): number {
  if (width <= 0) return 5;
  if (width >= 1280) return 5;
  if (width >= 1024) return 4;
  if (width >= 640) return 2;
  return 1;
}

function useColumnCount(): number {
  const [colCount, setColCount] = useState<number>(() =>
    typeof window === 'undefined' ? 5 : getColumnCountForWidth(window.innerWidth),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setColCount(getColumnCountForWidth(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return colCount;
}

function packIntoColumns<T extends { items: unknown[] }>(groups: T[], colCount: number): T[][] {
  const count = Math.max(1, colCount);
  const columns: T[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);

  for (const group of groups) {
    let shortestIdx = 0;
    for (let i = 1; i < count; i += 1) {
      if (heights[i]! < heights[shortestIdx]!) {
        shortestIdx = i;
      }
    }
    columns[shortestIdx]!.push(group);
    heights[shortestIdx]! += group.items.length + 2;
  }

  return columns;
}

export default function WorkspaceHomePage() {
  const navigate = useNavigate();
  const { user, permissions } = useSession();
  const [search, setSearch] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>(() => readRecentIds());
  const searchInputRef = useRef<HTMLInputElement>(null);
  const colCount = useColumnCount();
  const todayLabel = useMemo(() => formatVietnameseDate(), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === '/' && !isEditingText) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const accessibleGroups = useMemo<LauncherGroup[]>(() => {
    return unifiedSidebarMenu
      .map(mod => {
        const rawItems: SidebarChildItem[] = mod.children?.length
          ? mod.children
          : [
              {
                id: mod.id,
                label: mod.label,
                path: mod.path,
                icon: mod.icon,
                permission: mod.permission,
              },
            ];

        const accessibleItems = rawItems.filter(item =>
          isNavItemAccessible(permissions, item),
        );

        return {
          id: mod.id,
          label: mod.label,
          icon: mod.icon,
          items: accessibleItems,
        };
      })
      .filter(group => group.items.length > 0);
  }, [permissions]);

  const accessibleItemMap = useMemo(() => {
    const map = new Map<string, { item: SidebarChildItem; groupIcon: SidebarMenuItem['icon'] }>();
    for (const group of accessibleGroups) {
      for (const item of group.items) {
        if (!map.has(item.id)) {
          map.set(item.id, { item, groupIcon: group.icon });
        }
      }
    }
    return map;
  }, [accessibleGroups]);

  const recentItems = useMemo(() => {
    return recentIds
      .map(id => accessibleItemMap.get(id))
      .filter((entry): entry is { item: SidebarChildItem; groupIcon: SidebarMenuItem['icon'] } => Boolean(entry));
  }, [recentIds, accessibleItemMap]);

  const visibleGroups = useMemo<LauncherGroup[]>(() => {
    const query = normalizeQuery(search);
    if (!query) return accessibleGroups;

    return accessibleGroups
      .map(group => ({
        ...group,
        items: group.items.filter(item => normalizeQuery(item.label).includes(query)),
      }))
      .filter(group => group.items.length > 0);
  }, [accessibleGroups, search]);

  const filteredFlatItems = useMemo(
    () => visibleGroups.flatMap(group => group.items),
    [visibleGroups],
  );

  const packedColumns = useMemo(
    () => packIntoColumns(visibleGroups, colCount),
    [visibleGroups, colCount],
  );

  const handleLaunchItem = (item: SidebarChildItem) => {
    setRecentIds(saveRecentId(item.id));
    navigate(item.path);
  };

  return (
    <div className="nv-workspace-home">
      <div className="nv-workspace-home__inner space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 ring-1 ring-slate-900/[0.07] text-[#0b4d8c]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden />
                <span>MAYZER WORKSPACE</span>
              </span>
              <span className="hidden sm:inline text-slate-400">·</span>
              <span className="hidden sm:inline normal-case font-medium text-slate-500">
                Hệ thống sẵn sàng
              </span>
              {todayLabel ? (
                <>
                  <span className="hidden md:inline text-slate-400">·</span>
                  <span className="hidden md:inline normal-case font-medium text-slate-500">
                    {todayLabel}
                  </span>
                </>
              ) : null}
            </div>
            <h1 className="text-[20px] font-bold tracking-[-0.02em] text-[#091e3a] leading-tight">
              Xin chào, {user?.name || 'bạn'}
            </h1>
          </div>

          <div className="w-full sm:w-[340px] shrink-0">
            <div className="p-1 rounded-full bg-white/60 ring-1 ring-slate-900/[0.07] shadow-xs">
              <div className="relative h-[36px] rounded-full bg-white flex items-center">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  aria-hidden
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && filteredFlatItems.length === 1) {
                      e.preventDefault();
                      handleLaunchItem(filteredFlatItems[0]!);
                    }
                  }}
                  placeholder="Tìm nhanh chức năng..."
                  aria-label="Tìm nhanh chức năng"
                  className="w-full h-full rounded-full bg-transparent pl-9 pr-9 text-[13px] text-[#0f2942] placeholder:text-slate-400 focus:outline-none"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Xóa tìm kiếm"
                    title="Xóa tìm kiếm"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <X size={13} />
                  </button>
                ) : (
                  <kbd
                    aria-hidden
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-slate-100/90 border border-slate-200/80 rounded-md leading-none pointer-events-none"
                  >
                    /
                  </kbd>
                )}
              </div>
            </div>
          </div>
        </div>

        {!search.trim() && recentItems.length > 0 ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            aria-label="Truy cập gần đây"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mr-1">
              <Clock size={12} aria-hidden />
              <span>Truy cập gần đây</span>
            </span>
            {recentItems.map(({ item, groupIcon }) => {
              const RecentIcon = item.icon ?? groupIcon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLaunchItem(item)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-white/85 hover:bg-white text-[12px] font-medium text-slate-700 hover:text-[#0b4d8c] ring-1 ring-slate-900/[0.07] hover:ring-[#0b4d8c]/30 shadow-2xs transition-all"
                >
                  <RecentIcon size={12} className="text-[#0b4d8c] shrink-0" aria-hidden />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {visibleGroups.length === 0 ? (
          <EmptyState
            icon={Search}
            message={
              search.trim()
                ? `Không tìm thấy chức năng nào khớp với "${search.trim()}".`
                : 'Tài khoản hiện chưa được phân quyền chức năng nào.'
            }
            action={
              search.trim() ? (
                <Button type="button" variant="outlined" size="sm" onClick={() => setSearch('')}>
                  Xóa bộ lọc
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div
            className="grid gap-3.5 items-start"
            style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
          >
            {packedColumns.map((colGroups, colIdx) => (
              <div key={colIdx} className="space-y-3.5">
                {colGroups.map((group, groupIdx) => {
                  const GroupIcon = group.icon;
                  return (
                    <section
                      key={group.id}
                      data-module={group.id}
                      aria-labelledby={`launcher-group-${group.id}`}
                      className="nv-bento-card"
                      style={{ animationDelay: `${(colIdx * 2 + groupIdx) * 30}ms` }}
                    >
                      <div className="nv-bento-card__core">
                        <div className="pb-2 mb-1.5 border-b border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="nv-bento-icon-box" aria-hidden>
                              <GroupIcon size={15} />
                            </span>
                            <h2
                              id={`launcher-group-${group.id}`}
                              className="text-[12.5px] font-extrabold uppercase tracking-[0.04em] text-[#0f2942] truncate"
                            >
                              {group.label}
                            </h2>
                          </div>
                        </div>

                        <div className="space-y-0.5">
                          {group.items.map(item => {
                            const ItemIcon = item.icon ?? GroupIcon;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleLaunchItem(item)}
                                className="nv-bento-item"
                              >
                                <span className="nv-bento-item__left">
                                  <ItemIcon size={14} className="nv-bento-item__icon" aria-hidden />
                                  <span className="nv-bento-item__label">{item.label}</span>
                                </span>
                                <span className="nv-bento-item__arrow" aria-hidden>
                                  <ChevronRight size={12} />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
