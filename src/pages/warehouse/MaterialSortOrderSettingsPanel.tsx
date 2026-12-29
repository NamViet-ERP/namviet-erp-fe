import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  ScanSearch,
  Trash2,
  X,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import IOSSwitch from '../../components/ui/IOSSwitch';
import Modal from '../../components/ui/Modal';
import SearchBar from '../../components/ui/SearchBar';
import SectionCard from '../../components/ui/SectionCard';
import StatusBadge from '../../components/ui/StatusBadge';
import TableShell from '../../components/ui/TableShell';
import { showToast } from '../../components/ui/Toast';
import {
  useMaterialSortOrder,
  useSaveMaterialSortOrder,
  useScanMaterialSortPrefixes,
} from '../../hooks/useMaterialSortOrder';
import { usePermission } from '../../hooks/usePermission';
import { getApiErrorMessage } from '../../lib/apiClient';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import {
  normalizeSortPrefix,
  type MaterialSortOrderPrefixSuggestionDto,
  type MaterialSortOrderRuleDto,
} from '../../lib/wms/materialSortOrder';

function normalizeRuleList(rules: readonly MaterialSortOrderRuleDto[]): MaterialSortOrderRuleDto[] {
  return rules
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((rule, idx) => ({
      prefix: normalizeSortPrefix(rule.prefix),
      label: rule.label.trim(),
      sortOrder: idx + 1,
      isActive: Boolean(rule.isActive),
    }));
}

function areRulesEqual(
  left: readonly MaterialSortOrderRuleDto[],
  right: readonly MaterialSortOrderRuleDto[],
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (normalizeSortPrefix(left[i].prefix) !== normalizeSortPrefix(right[i].prefix)) return false;
    if (left[i].label.trim() !== right[i].label.trim()) return false;
    if (Boolean(left[i].isActive) !== Boolean(right[i].isActive)) return false;
  }
  return true;
}

export default function MaterialSortOrderSettingsPanel() {
  const { hasAny } = usePermission();
  const canUpdate = hasAny(['wms.categories.update', 'wms.materials.update']);

  const { data, isLoading, isError, error, refetch } = useMaterialSortOrder();
  const saveMutation = useSaveMaterialSortOrder();
  const scanMutation = useScanMaterialSortPrefixes();

  const serverRules = useMemo(() => normalizeRuleList(data?.rules ?? []), [data?.rules]);
  const [localDraft, setLocalDraft] = useState<MaterialSortOrderRuleDto[] | null>(null);
  const draftRules = localDraft ?? serverRules;

  const isDirty = useMemo(
    () => (localDraft !== null ? !areRulesEqual(localDraft, serverRules) : false),
    [localDraft, serverRules],
  );

  const [search, setSearch] = useState('');
  const [newPrefix, setNewPrefix] = useState('');
  const [newLabel, setNewLabel] = useState('');

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editPrefix, setEditPrefix] = useState('');
  const [editLabel, setEditLabel] = useState('');

  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanSuggestions, setScanSuggestions] = useState<MaterialSortOrderPrefixSuggestionDto[]>([]);
  const [selectedScanPrefixes, setSelectedScanPrefixes] = useState<Set<string>>(() => new Set());

  const isFiltering = search.trim().length > 0;

  const visibleRules = useMemo(() => {
    const indexed = draftRules.map((rule, originalIndex) => ({ rule, originalIndex }));
    if (!isFiltering) return indexed;
    return indexed.filter(({ rule }) =>
      matchesVietnameseSearch(search, rule.prefix, rule.label),
    );
  }, [draftRules, isFiltering, search]);

  const activeRules = useMemo(
    () => draftRules.filter(rule => rule.isActive && normalizeSortPrefix(rule.prefix).length > 0),
    [draftRules],
  );

  const configuredPrefixSet = useMemo(
    () => new Set(draftRules.map(rule => normalizeSortPrefix(rule.prefix))),
    [draftRules],
  );

  const commitDraft = (next: MaterialSortOrderRuleDto[]) => {
    setLocalDraft(
      next.map((rule, idx) => ({
        prefix: normalizeSortPrefix(rule.prefix),
        label: rule.label.trim(),
        sortOrder: idx + 1,
        isActive: Boolean(rule.isActive),
      })),
    );
  };

  const handleAddRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canUpdate) return;

    const prefix = normalizeSortPrefix(newPrefix);
    const label = newLabel.trim();

    if (!prefix) {
      showToast('warning', 'Vui lòng nhập tiền tố mã vật tư.');
      return;
    }
    if (!label) {
      showToast('warning', 'Vui lòng nhập tên phân loại.');
      return;
    }
    if (configuredPrefixSet.has(prefix)) {
      showToast('warning', `Tiền tố "${prefix}" đã tồn tại trong danh sách.`);
      return;
    }

    commitDraft([
      ...draftRules,
      {
        prefix,
        label,
        sortOrder: draftRules.length + 1,
        isActive: true,
      },
    ]);
    setNewPrefix('');
    setNewLabel('');
  };

  const reorderRules = (fromIndex: number, toIndex: number) => {
    if (!canUpdate || isFiltering) return;
    if (fromIndex === toIndex) return;
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= draftRules.length || toIndex >= draftRules.length) {
      return;
    }
    const next = [...draftRules];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);
    commitDraft(next);
  };

  const handleToggleRule = (index: number, nextActive: boolean) => {
    if (!canUpdate) return;
    const next = draftRules.map((rule, idx) =>
      idx === index ? { ...rule, isActive: nextActive } : rule,
    );
    commitDraft(next);
  };

  const startInlineEdit = (index: number) => {
    const target = draftRules[index];
    if (!target || !canUpdate) return;
    setEditingIndex(index);
    setEditPrefix(target.prefix);
    setEditLabel(target.label);
  };

  const cancelInlineEdit = () => {
    setEditingIndex(null);
    setEditPrefix('');
    setEditLabel('');
  };

  const saveInlineEdit = (index: number) => {
    const prefix = normalizeSortPrefix(editPrefix);
    const label = editLabel.trim();

    if (!prefix) {
      showToast('warning', 'Tiền tố mã không được để trống.');
      return;
    }
    if (!label) {
      showToast('warning', 'Tên phân loại không được để trống.');
      return;
    }
    const duplicate = draftRules.some(
      (rule, idx) => idx !== index && normalizeSortPrefix(rule.prefix) === prefix,
    );
    if (duplicate) {
      showToast('warning', `Tiền tố "${prefix}" đã tồn tại trong danh sách.`);
      return;
    }

    const next = draftRules.map((rule, idx) =>
      idx === index ? { ...rule, prefix, label } : rule,
    );
    commitDraft(next);
    cancelInlineEdit();
  };

  const handleDeleteRule = (index: number) => {
    if (!canUpdate) return;
    if (editingIndex === index) {
      cancelInlineEdit();
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
    const next = draftRules.filter((_, idx) => idx !== index);
    commitDraft(next);
  };

  const handleRevert = () => {
    cancelInlineEdit();
    setLocalDraft(null);
  };

  const handleSaveOrder = async () => {
    if (!canUpdate || !isDirty || saveMutation.isPending) return;
    const payload = draftRules.map((rule, idx) => ({
      prefix: normalizeSortPrefix(rule.prefix),
      label: rule.label.trim(),
      sortOrder: idx + 1,
      isActive: Boolean(rule.isActive),
    }));

    try {
      await saveMutation.mutateAsync(payload);
      cancelInlineEdit();
      setLocalDraft(null);
      showToast('success', 'Đã lưu thứ tự ưu tiên vật tư toàn hệ thống.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể lưu thứ tự vật tư.'));
    }
  };

  const handleOpenScanModal = async () => {
    if (!canUpdate || scanMutation.isPending) return;
    try {
      const suggestions = await scanMutation.mutateAsync();
      setScanSuggestions(suggestions);
      const selectable = suggestions
        .filter(item => !item.alreadyConfigured && !configuredPrefixSet.has(normalizeSortPrefix(item.prefix)))
        .map(item => normalizeSortPrefix(item.prefix));
      setSelectedScanPrefixes(new Set(selectable));
      setScanModalOpen(true);
    } catch (err) {
      showToast('error', getApiErrorMessage(err, 'Không thể quét tiền tố từ danh mục vật tư.'));
    }
  };

  const toggleScanPrefix = (prefix: string) => {
    const normalized = normalizeSortPrefix(prefix);
    setSelectedScanPrefixes(prev => {
      const next = new Set(prev);
      if (next.has(normalized)) next.delete(normalized);
      else next.add(normalized);
      return next;
    });
  };

  const selectableScanSuggestions = useMemo(
    () =>
      scanSuggestions.filter(
        item =>
          !item.alreadyConfigured &&
          !configuredPrefixSet.has(normalizeSortPrefix(item.prefix)),
      ),
    [scanSuggestions, configuredPrefixSet],
  );

  const allSelectableChecked =
    selectableScanSuggestions.length > 0 &&
    selectableScanSuggestions.every(item =>
      selectedScanPrefixes.has(normalizeSortPrefix(item.prefix)),
    );

  const handleToggleAllScan = () => {
    if (allSelectableChecked) {
      setSelectedScanPrefixes(new Set());
      return;
    }
    setSelectedScanPrefixes(
      new Set(selectableScanSuggestions.map(item => normalizeSortPrefix(item.prefix))),
    );
  };

  const handleImportSelectedPrefixes = () => {
    const toImport = scanSuggestions.filter(item => {
      const normalized = normalizeSortPrefix(item.prefix);
      return (
        selectedScanPrefixes.has(normalized) &&
        !configuredPrefixSet.has(normalized)
      );
    });

    if (toImport.length === 0) {
      setScanModalOpen(false);
      return;
    }

    const appended: MaterialSortOrderRuleDto[] = toImport.map((item, idx) => {
      const normalized = normalizeSortPrefix(item.prefix);
      return {
        prefix: normalized,
        label: item.suggestedLabel?.trim() || normalized,
        sortOrder: draftRules.length + idx + 1,
        isActive: true,
      };
    });

    commitDraft([...draftRules, ...appended]);
    setScanModalOpen(false);
    showToast('success', `Đã thêm ${appended.length} tiền tố vào danh sách chờ lưu.`);
  };

  const colCount = canUpdate ? 5 : 4;
  const errorMessage = isError
    ? getApiErrorMessage(error, 'Không tải được cấu hình thứ tự ưu tiên vật tư.')
    : null;

  const emptyMessage =
    draftRules.length === 0
      ? 'Chưa có quy tắc ưu tiên tiền tố vật tư. Hệ thống đang sắp xếp tự nhiên theo mã (A→Z).'
      : 'Không tìm thấy tiền tố phù hợp với từ khóa.';

  return (
    <>
      <SectionCard
        title="Thứ tự ưu tiên hiển thị vật tư"
        description="Quy định thứ tự nhóm vật tư theo tiền tố mã (áp dụng đồng bộ trên Danh mục vật tư, Tồn kho, KHMH, PO và Phiếu kho)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canUpdate ? (
              <>
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  leftIcon={ScanSearch}
                  loading={scanMutation.isPending}
                  disabled={saveMutation.isPending}
                  onClick={() => { void handleOpenScanModal(); }}
                  className="whitespace-nowrap"
                >
                  Quét tiền tố từ danh mục
                </Button>
                {isDirty ? (
                  <Button
                    type="button"
                    variant="text"
                    size="sm"
                    leftIcon={RotateCcw}
                    disabled={saveMutation.isPending}
                    onClick={handleRevert}
                    className="whitespace-nowrap"
                  >
                    Hoàn tác
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="filled"
                  size="sm"
                  leftIcon={Save}
                  loading={saveMutation.isPending}
                  disabled={!isDirty || saveMutation.isPending}
                  onClick={() => { void handleSaveOrder(); }}
                  className="whitespace-nowrap"
                >
                  Lưu thứ tự
                </Button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">
                <Lock size={14} aria-hidden />
                Chỉ xem (cần quyền cập nhật danh mục/vật tư)
              </span>
            )}
          </div>
        }
        footer={
          <div className="space-y-2 text-xs text-[var(--md-on-surface-variant)]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--md-on-surface)] whitespace-nowrap">
                Chuỗi ưu tiên đang áp dụng:
              </span>
              {activeRules.map((rule, idx) => (
                <span key={rule.prefix} className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-xs)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-medium whitespace-nowrap">
                    <span className="font-mono font-semibold">#{idx + 1}</span>
                    <span className="font-mono font-semibold">{rule.prefix}</span>
                    <span>·</span>
                    <span>{rule.label}</span>
                  </span>
                  <span aria-hidden="true">→</span>
                </span>
              ))}
              <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-xs)] bg-[var(--md-surface-container-low)] border border-[var(--md-outline-variant)] text-[var(--md-on-surface)] whitespace-nowrap">
                Mã khác (A→Z)
              </span>
              <span aria-hidden="true">→</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-xs)] bg-[var(--md-surface-container-low)] border border-[var(--md-outline-variant)] text-[var(--md-on-surface-variant)] whitespace-nowrap">
                Dịch vụ / Chi phí
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="m-0">
                Nguyên tắc: Khớp tiền tố dài nhất trước (VD: <span className="font-mono font-semibold text-[var(--md-on-surface)]">BAO-ONG</span> ưu tiên khớp trước{' '}
                <span className="font-mono font-semibold text-[var(--md-on-surface)]">BAO</span>). Trong cùng nhóm, sắp xếp theo số tự nhiên (VD:{' '}
                <span className="font-mono font-semibold text-[var(--md-on-surface)]">DN20 &lt; DN100</span>).
              </p>
              {data?.updatedAt ? (
                <span className="whitespace-nowrap">
                  Cập nhật lần cuối:{' '}
                  <strong className="text-[var(--md-on-surface)]">
                    {new Date(data.updatedAt).toLocaleString('vi-VN')}
                  </strong>
                  {data.updatedBy ? (
                    <>
                      {' '}bởi <strong className="text-[var(--md-on-surface)]">{data.updatedBy}</strong>
                    </>
                  ) : null}
                </span>
              ) : null}
            </div>
          </div>
        }
        noPadding
      >
        {canUpdate ? (
          <form
            onSubmit={handleAddRule}
            className="px-5 py-4 border-y border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="w-full sm:w-56">
              <label
                htmlFor="material-sort-prefix-input"
                className="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 whitespace-nowrap"
              >
                Tiền tố mã
              </label>
              <input
                id="material-sort-prefix-input"
                type="text"
                value={newPrefix}
                onChange={e => setNewPrefix(e.target.value.toUpperCase())}
                placeholder="VD: TH, BAO-ONG, PK..."
                className="form-input form-input-compact font-mono uppercase w-full"
                disabled={saveMutation.isPending}
              />
            </div>

            <div className="flex-1 min-w-0">
              <label
                htmlFor="material-sort-label-input"
                className="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1 whitespace-nowrap"
              >
                Tên phân loại
              </label>
              <input
                id="material-sort-label-input"
                type="text"
                value={newLabel}
                onChange={e => setNewLabel(e.target.value)}
                placeholder="VD: Thép, Bông Ống, Phụ kiện..."
                className="form-input form-input-compact w-full"
                disabled={saveMutation.isPending}
              />
            </div>

            <Button
              type="submit"
              variant="tonal"
              size="md"
              leftIcon={Plus}
              disabled={saveMutation.isPending}
              className="shrink-0 whitespace-nowrap"
            >
              Thêm
            </Button>
          </form>
        ) : null}

        <div className="px-5 py-3 border-b border-[var(--md-outline-variant)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto sm:flex-1 min-w-0">
            <div className="w-full sm:w-96 max-w-full">
              <SearchBar
                value={search}
                onChange={setSearch}
                onRefresh={() => { void refetch(); }}
                placeholder="Tìm theo tiền tố hoặc tên phân loại..."
                ariaLabel="Tìm theo tiền tố hoặc tên phân loại"
              />
            </div>
            {isFiltering ? (
              <div className="inline-flex flex-wrap items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
                <span>Đang lọc — xóa từ khóa để kéo thả hoặc đổi thứ tự</span>
                <Button
                  type="button"
                  variant="text"
                  size="sm"
                  leftIcon={X}
                  onClick={() => setSearch('')}
                  className="whitespace-nowrap"
                >
                  Xóa lọc
                </Button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--md-on-surface-variant)] whitespace-nowrap">
            {isDirty ? <StatusBadge tone="warning" label="Chưa lưu thay đổi" /> : null}
            <span>
              Đang áp dụng: <strong className="text-[var(--md-on-surface)]">{activeRules.length}</strong>/{draftRules.length}
            </span>
          </div>
        </div>

        {!isLoading && !errorMessage && draftRules.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={ArrowUpDown}
              message={emptyMessage}
              action={
                canUpdate ? (
                  <Button
                    type="button"
                    variant="filled"
                    size="sm"
                    leftIcon={ScanSearch}
                    loading={scanMutation.isPending}
                    onClick={() => { void handleOpenScanModal(); }}
                  >
                    Quét tiền tố từ danh mục
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <TableShell
            colSpan={colCount}
            loading={isLoading}
            skeletonRows={5}
            error={errorMessage}
            isEmpty={visibleRules.length === 0}
            emptyIcon={ArrowUpDown}
            emptyMessage={emptyMessage}
            emptyAction={
              isFiltering ? (
                <Button type="button" variant="outlined" size="sm" onClick={() => setSearch('')}>
                  Xóa bộ lọc
                </Button>
              ) : undefined
            }
            header={(
              <tr>
                <th className="table-header-cell w-28 text-center whitespace-nowrap">Thứ tự</th>
                <th className="table-header-cell w-44 whitespace-nowrap">Tiền tố mã</th>
                <th className="table-header-cell whitespace-nowrap">Tên phân loại</th>
                <th className="table-header-cell w-40 text-center whitespace-nowrap">Áp dụng</th>
                {canUpdate ? (
                  <th className="table-header-cell w-56 text-center whitespace-nowrap">Thao tác</th>
                ) : null}
              </tr>
            )}
          >
            {visibleRules.map(({ rule, originalIndex }) => {
              const isEditing = editingIndex === originalIndex;
              const canDrag = canUpdate && !isFiltering && editingIndex === null && !saveMutation.isPending;
              const isDragTarget = dragOverIndex === originalIndex && draggingIndex !== originalIndex;
              const isDragging = draggingIndex === originalIndex;

              const rowClasses = [
                'table-row transition-colors',
                isDragTarget ? 'bg-[var(--tint-primary-soft)] ring-2 ring-inset ring-[var(--md-primary)]' : '',
                isDragging ? 'opacity-60' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <tr
                  key={`${rule.prefix}-${originalIndex}`}
                  className={rowClasses}
                  draggable={canDrag}
                  onDragStart={event => {
                    if (!canDrag) return;
                    setDraggingIndex(originalIndex);
                    if (event.dataTransfer) {
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', String(originalIndex));
                    }
                  }}
                  onDragOver={event => {
                    if (!canDrag) return;
                    event.preventDefault();
                    if (event.dataTransfer) {
                      event.dataTransfer.dropEffect = 'move';
                    }
                    if (dragOverIndex !== originalIndex) {
                      setDragOverIndex(originalIndex);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === originalIndex) {
                      setDragOverIndex(null);
                    }
                  }}
                  onDrop={event => {
                    event.preventDefault();
                    if (!canDrag) return;
                    const rawFrom = event.dataTransfer?.getData('text/plain');
                    const parsedFrom =
                      rawFrom !== undefined && rawFrom !== '' ? Number(rawFrom) : draggingIndex;
                    if (
                      parsedFrom !== null &&
                      Number.isInteger(parsedFrom) &&
                      parsedFrom !== originalIndex
                    ) {
                      reorderRules(parsedFrom, originalIndex);
                    }
                    setDraggingIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggingIndex(null);
                    setDragOverIndex(null);
                  }}
                >
                  <td className="table-cell text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <span
                        className={
                          canDrag
                            ? 'inline-flex items-center text-[var(--md-on-surface-variant)] cursor-grab active:cursor-grabbing'
                            : 'inline-flex items-center text-[var(--md-outline)]'
                        }
                        title={canDrag ? 'Kéo thả để thay đổi thứ tự' : undefined}
                        aria-hidden="true"
                      >
                        <GripVertical size={15} />
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[var(--md-on-surface)]">
                        #{originalIndex + 1}
                      </span>
                    </div>
                  </td>

                  <td className="table-cell whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editPrefix}
                        onChange={e => setEditPrefix(e.target.value.toUpperCase())}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            saveInlineEdit(originalIndex);
                          } else if (e.key === 'Escape') {
                            cancelInlineEdit();
                          }
                        }}
                        aria-label={`Sửa tiền tố ${rule.prefix}`}
                        className="form-input form-input-compact font-mono uppercase w-full"
                        autoFocus
                      />
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-[var(--radius-xs)] font-mono text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border border-[var(--md-outline-variant)] whitespace-nowrap">
                        {rule.prefix}
                      </span>
                    )}
                  </td>

                  <td className="table-cell">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editLabel}
                        onChange={e => setEditLabel(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            saveInlineEdit(originalIndex);
                          } else if (e.key === 'Escape') {
                            cancelInlineEdit();
                          }
                        }}
                        aria-label={`Sửa tên phân loại ${rule.prefix}`}
                        className="form-input form-input-compact w-full"
                      />
                    ) : (
                      <span
                        className={
                          rule.isActive
                            ? 'font-medium text-[var(--md-on-surface)]'
                            : 'font-medium text-[var(--md-on-surface-variant)]'
                        }
                      >
                        {rule.label}
                      </span>
                    )}
                  </td>

                  <td className="table-cell text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-2">
                      <IOSSwitch
                        checked={rule.isActive}
                        disabled={!canUpdate || saveMutation.isPending}
                        onChange={next => handleToggleRule(originalIndex, next)}
                        ariaLabel={`Áp dụng tiền tố ${rule.prefix}`}
                        title={rule.isActive ? 'Đang áp dụng' : 'Đang tắt'}
                        stopPropagation
                      />
                      <StatusBadge
                        tone={rule.isActive ? 'success' : 'neutral'}
                        label={rule.isActive ? 'Bật' : 'Tắt'}
                      />
                    </div>
                  </td>

                  {canUpdate ? (
                    <td className="table-cell text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1">
                        <Button
                          type="button"
                          variant="text"
                          size="sm"
                          leftIcon={ArrowUp}
                          className="btn-icon"
                          disabled={isFiltering || originalIndex === 0 || editingIndex !== null || saveMutation.isPending}
                          onClick={() => reorderRules(originalIndex, originalIndex - 1)}
                          aria-label={`Di chuyển ${rule.prefix} lên`}
                          title="Đưa lên ưu tiên cao hơn"
                        />
                        <Button
                          type="button"
                          variant="text"
                          size="sm"
                          leftIcon={ArrowDown}
                          className="btn-icon"
                          disabled={
                            isFiltering ||
                            originalIndex === draftRules.length - 1 ||
                            editingIndex !== null ||
                            saveMutation.isPending
                          }
                          onClick={() => reorderRules(originalIndex, originalIndex + 1)}
                          aria-label={`Di chuyển ${rule.prefix} xuống`}
                          title="Đưa xuống ưu tiên thấp hơn"
                        />
                        {isEditing ? (
                          <>
                            <Button
                              type="button"
                              variant="tonal"
                              size="sm"
                              leftIcon={Check}
                              onClick={() => saveInlineEdit(originalIndex)}
                              aria-label={`Lưu sửa ${rule.prefix}`}
                              className="whitespace-nowrap"
                            >
                              Lưu
                            </Button>
                            <Button
                              type="button"
                              variant="text"
                              size="sm"
                              leftIcon={X}
                              onClick={cancelInlineEdit}
                              aria-label={`Hủy sửa ${rule.prefix}`}
                              className="whitespace-nowrap"
                            >
                              Hủy
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              variant="text"
                              size="sm"
                              leftIcon={Pencil}
                              disabled={saveMutation.isPending}
                              onClick={() => startInlineEdit(originalIndex)}
                              aria-label={`Sửa ${rule.prefix}`}
                              className="whitespace-nowrap"
                            >
                              Sửa
                            </Button>
                            <Button
                              type="button"
                              variant="text"
                              size="sm"
                              leftIcon={Trash2}
                              disabled={saveMutation.isPending}
                              onClick={() => handleDeleteRule(originalIndex)}
                              aria-label={`Xóa ${rule.prefix}`}
                              className="whitespace-nowrap"
                            >
                              Xóa
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </TableShell>
        )}
      </SectionCard>

      <Modal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        title="Quét tiền tố từ danh mục vật tư"
        subtitle="Chọn các tiền tố chưa cấu hình để thêm vào danh sách thứ tự ưu tiên."
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outlined"
              onClick={() => setScanModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="filled"
              leftIcon={Plus}
              disabled={selectedScanPrefixes.size === 0}
              onClick={handleImportSelectedPrefixes}
              className="whitespace-nowrap"
            >
              Thêm các tiền tố đã chọn ({selectedScanPrefixes.size})
            </Button>
          </div>
        }
      >
        <TableShell
          colSpan={6}
          isEmpty={scanSuggestions.length === 0}
          emptyIcon={ScanSearch}
          emptyMessage="Chưa phát hiện tiền tố nào trong danh mục vật tư."
          header={(
            <tr>
              <th className="table-header-cell w-12 text-center">
                <input
                  type="checkbox"
                  checked={allSelectableChecked}
                  disabled={selectableScanSuggestions.length === 0}
                  onChange={handleToggleAllScan}
                  aria-label="Chọn tất cả tiền tố mới"
                />
              </th>
              <th className="table-header-cell whitespace-nowrap">Tiền tố</th>
              <th className="table-header-cell w-24 text-right whitespace-nowrap">Số VT</th>
              <th className="table-header-cell whitespace-nowrap">Mã mẫu</th>
              <th className="table-header-cell whitespace-nowrap">Gợi ý phân loại</th>
              <th className="table-header-cell w-32 text-center whitespace-nowrap">Trạng thái</th>
            </tr>
          )}
        >
          {scanSuggestions.map(item => {
            const normalized = normalizeSortPrefix(item.prefix);
            const alreadyPresent = item.alreadyConfigured || configuredPrefixSet.has(normalized);
            const isChecked = !alreadyPresent && selectedScanPrefixes.has(normalized);

            return (
              <tr key={normalized} className="table-row">
                <td className="table-cell text-center">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={alreadyPresent}
                    onChange={() => toggleScanPrefix(normalized)}
                    aria-label={`Chọn tiền tố ${normalized}`}
                  />
                </td>
                <td className="table-cell whitespace-nowrap">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-xs)] font-mono text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border border-[var(--md-outline-variant)]">
                    {normalized}
                  </span>
                </td>
                <td className="table-cell text-right font-mono tabular-nums">
                  {item.materialCount}
                </td>
                <td className="table-cell font-mono text-xs text-[var(--md-on-surface-variant)]">
                  {item.sampleCodes.length > 0 ? item.sampleCodes.slice(0, 3).join(', ') : '—'}
                </td>
                <td className="table-cell font-medium text-[var(--md-on-surface)]">
                  {item.suggestedLabel?.trim() || '—'}
                </td>
                <td className="table-cell text-center whitespace-nowrap">
                  <StatusBadge
                    tone={alreadyPresent ? 'success' : 'info'}
                    label={alreadyPresent ? 'Đã có' : 'Mới'}
                  />
                </td>
              </tr>
            );
          })}
        </TableShell>
      </Modal>
    </>
  );
}
