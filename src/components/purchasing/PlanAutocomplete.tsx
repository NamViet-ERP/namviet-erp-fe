import { useCallback } from 'react';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import { FACTORY_WAREHOUSE_LABEL } from '../../lib/wms/stockTerminology';
import type { PurchasePlanApiDto } from '../../types/api/purchasingApi';
import EntityCombobox from '../ui/EntityCombobox';
import { formatProjectNameWithCode } from './ProjectAutocomplete';

interface PlanAutocompleteProps {
  value: string;
  onChange: (planCode: string) => void;
  plans: PurchasePlanApiDto[];
  placeholder?: string;
  disabled?: boolean;
  emptyMessage?: string;
  /** aria-label khi không có selection */
  ariaLabel?: string;
}

function planLabel(p: PurchasePlanApiDto) {
  if (p.targetScope === 'factory') return `${p.code} - ${FACTORY_WAREHOUSE_LABEL}`;
  const project = formatProjectNameWithCode(p.projectCode, p.projectName);
  return project !== '—' ? `${p.code} - ${project}` : p.code;
}

/** Combobox chọn KHMH / MHPS — tìm theo mã hoặc dự án. */
export default function PlanAutocomplete({
  value,
  onChange,
  plans,
  placeholder = 'Chọn kế hoạch…',
  disabled = false,
  emptyMessage = 'Không có kế hoạch khớp.',
  ariaLabel = 'Chọn kế hoạch mua hàng',
}: PlanAutocompleteProps) {
  const getKey = useCallback((p: PurchasePlanApiDto) => p.code, []);
  const filterItem = useCallback(
    (p: PurchasePlanApiDto, q: string) =>
      matchesVietnameseSearch(q, p.code, p.projectCode, p.projectName, p.note),
    [],
  );
  const resolveClosedLabel = useCallback(
    (selected: PurchasePlanApiDto | undefined) => (selected ? planLabel(selected) : value || ''),
    [value],
  );

  const resolvedEmptyMessage =
    plans.length === 0 ? 'Không còn kế hoạch nào còn SL đặt được.' : emptyMessage;

  return (
    <EntityCombobox<PurchasePlanApiDto>
      items={plans}
      getKey={getKey}
      getLabel={planLabel}
      filterItem={filterItem}
      value={value}
      onChange={onChange}
      resolveClosedLabel={resolveClosedLabel}
      showEmptyWhenUnfiltered
      placeholder={placeholder}
      emptyMessage={resolvedEmptyMessage}
      disabled={disabled}
      ariaLabel={ariaLabel}
      openLabel="Mở danh sách kế hoạch"
      closeLabel="Đóng danh sách kế hoạch"
      renderOption={p => (
        <>
          <span
            className="search-autocomplete__name"
            title={(p.targetScope === 'factory' ? FACTORY_WAREHOUSE_LABEL : (p.projectName ?? p.projectCode)) ?? undefined}
          >
            {p.targetScope === 'factory'
              ? FACTORY_WAREHOUSE_LABEL
              : (p.projectName?.trim() || p.projectCode || '—')}
          </span>
          <span className="search-autocomplete__code" title={p.code}>
            {p.code}
          </span>
        </>
      )}
    />
  );
}
