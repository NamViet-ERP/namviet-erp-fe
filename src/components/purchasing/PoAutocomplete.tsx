import { useCallback } from 'react';
import { matchesVietnameseSearch } from '../../lib/vietnamese';
import type { PurchaseOrderApiDto } from '../../types/api/purchasingApi';
import { formatCurrencyFull } from '../../utils/formatCurrency';
import EntityCombobox from '../ui/EntityCombobox';

interface PoAutocompleteProps {
  value: string;
  onChange: (poCode: string) => void;
  orders: PurchaseOrderApiDto[];
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  compact?: boolean;
  allowFreeText?: boolean;
  className?: string;
  ariaLabel?: string;
}

function poLabel(o: PurchaseOrderApiDto) {
  const supplier = o.supplierName?.trim() || '—';
  return `${o.code} · ${supplier} · ${formatCurrencyFull(o.totalAmount)}`;
}

/** Combobox chọn PO — hỗ trợ chế độ compact và nhập lọc tự do khi bật allowFreeText. */
export default function PoAutocomplete({
  value,
  onChange,
  orders,
  placeholder = 'Chọn đơn hàng PO…',
  disabled = false,
  allowClear = false,
  compact = false,
  allowFreeText = false,
  className,
  ariaLabel,
}: PoAutocompleteProps) {
  const getKey = useCallback((o: PurchaseOrderApiDto) => o.code, []);
  const filterItem = useCallback(
    (o: PurchaseOrderApiDto, q: string) =>
      matchesVietnameseSearch(q, o.code, o.supplierName, o.planCode, o.projectCode),
    [],
  );
  const resolveClosedLabel = useCallback(
    (selected: PurchaseOrderApiDto | undefined) =>
      selected ? (compact ? selected.code : poLabel(selected)) : (allowFreeText ? value : ''),
    [compact, allowFreeText, value],
  );
  const resolveEditDraft = useCallback(
    (selected: PurchaseOrderApiDto | undefined, closed: string) =>
      selected ? selected.code : closed,
    [],
  );

  return (
    <EntityCombobox<PurchaseOrderApiDto>
      items={orders}
      getKey={getKey}
      getLabel={poLabel}
      filterItem={filterItem}
      value={value}
      onChange={onChange}
      resolveClosedLabel={resolveClosedLabel}
      resolveEditDraft={allowFreeText ? resolveEditDraft : undefined}
      allowFreeText={allowFreeText}
      compact={compact}
      className={className}
      ariaLabel={ariaLabel}
      clearOnEmptyInput
      clearOnBlurEmpty
      allowClearOption={allowClear}
      clearOptionLabel="— Không gắn PO (Bỏ chọn) —"
      placeholder={placeholder}
      emptyMessage="Không có PO khớp."
      disabled={disabled}
      openLabel="Mở danh sách PO"
      closeLabel="Đóng danh sách PO"
      renderOption={o => (
        <>
          <span className="search-autocomplete__name" title={o.supplierName ?? o.code}>
            {o.supplierName || '—'}
          </span>
          <span className="search-autocomplete__code" title={o.code}>
            {o.code} · {formatCurrencyFull(o.totalAmount)}
          </span>
        </>
      )}
    />
  );
}
