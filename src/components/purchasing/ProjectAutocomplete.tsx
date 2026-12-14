/* eslint-disable react-refresh/only-export-components -- formatting helpers colocated with ProjectAutocomplete */
import { useCallback } from 'react';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import type { WarehouseProjectApiDto } from '../../types/wms';
import EntityCombobox from '../ui/EntityCombobox';

interface ProjectAutocompleteProps {
  id?: string;
  value: string;
  onChange: (projectCode: string) => void;
  projects: WarehouseProjectApiDto[];
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  ariaLabel?: string;
  'aria-label'?: string;
}

function isSameCodeAndName(p: WarehouseProjectApiDto): boolean {
  const code = (p.projectCode ?? '').trim().toLowerCase();
  const name = (p.projectName ?? '').trim().toLowerCase();
  return Boolean(code && name && code === name);
}

export function formatProjectNameWithCode(
  projectCode?: string | null,
  projectName?: string | null,
): string {
  const code = projectCode?.trim() || '';
  const name = projectName?.trim() || '';
  if (!name && !code) return '—';
  if (!name) return code;
  if (!code) return name;
  if (code.toLowerCase() === name.toLowerCase()) return name;
  return `${name} (${code})`;
}

export function formatProjectDisplayLabel(p: Pick<WarehouseProjectApiDto, 'projectCode' | 'projectName'>): string {
  const code = (p.projectCode ?? '').trim();
  const name = (p.projectName ?? '').trim();
  if (!name || (code && code.toLowerCase() === name.toLowerCase())) {
    return code || name;
  }
  return `[${code}] ${name}`;
}

/** Combobox chọn dự án theo mã/tên — value = projectCode. */
export default function ProjectAutocomplete({
  id,
  value,
  onChange,
  projects,
  placeholder = 'Chọn dự án…',
  disabled = false,
  compact = false,
  className,
  ariaLabel,
  'aria-label': ariaLabelAttr,
}: ProjectAutocompleteProps) {
  const getKey = useCallback((p: WarehouseProjectApiDto) => p.projectCode, []);
  const filterItem = useCallback(
    (p: WarehouseProjectApiDto, q: string) =>
      matchesVietnameseSearch(q, p.projectCode, p.projectName, p.clientName),
    [],
  );
  const resolveClosedLabel = useCallback(
    (selected: WarehouseProjectApiDto | undefined) => (selected ? formatProjectDisplayLabel(selected) : value),
    [value],
  );

  return (
    <EntityCombobox<WarehouseProjectApiDto>
      id={id}
      items={projects}
      getKey={getKey}
      getLabel={formatProjectDisplayLabel}
      filterItem={filterItem}
      value={value}
      onChange={onChange}
      resolveClosedLabel={resolveClosedLabel}
      optionStacked
      clearOnEmptyInput
      clearOnBlurEmpty
      placeholder={placeholder}
      emptyMessage="Không có dự án khớp."
      compact={compact}
      disabled={disabled}
      className={className}
      ariaLabel={ariaLabelAttr ?? ariaLabel}
      openLabel="Mở danh sách dự án"
      closeLabel="Đóng danh sách dự án"
      getTitle={({ inputValue }) => inputValue}
      renderOption={p => {
        const same = isSameCodeAndName(p);
        const nameText = (p.projectName ?? '').trim();
        return (
          <>
            <div className="flex items-center gap-1.5 w-full">
              <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-[var(--md-surface-container-high)] text-[var(--md-primary)]">
                [{p.projectCode}]
              </span>
              {same && p.clientName ? (
                <span className="text-xs text-[var(--md-on-surface-variant)] whitespace-normal break-words leading-snug font-normal">
                  — {p.clientName}
                </span>
              ) : null}
            </div>
            {!same ? (
              <div className="text-xs text-[var(--md-on-surface)] whitespace-normal break-words leading-snug w-full" title={nameText}>
                <span className="font-medium">{nameText}</span>
                {p.clientName ? (
                  <span className="text-xs text-[var(--md-on-surface-variant)] ml-1.5 font-normal">
                    — {p.clientName}
                  </span>
                ) : null}
              </div>
            ) : null}
          </>
        );
      }}
    />
  );
}
