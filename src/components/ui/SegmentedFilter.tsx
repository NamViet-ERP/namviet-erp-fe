import { useId } from 'react';

export interface SegmentedFilterOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedFilterProps<T extends string = string> {
  options: readonly SegmentedFilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Visible field label above the segmented control (aligns baseline with VoucherDateFilter). */
  label?: string;
  /** Accessible name for the radiogroup (`aria-label`). Falls back to `label`. */
  ariaLabel?: string;
  /** Optional id prefix for label element. */
  id?: string;
  className?: string;
  groupClassName?: string;
}

/**
 * Canonical ERP segmented radio filter using design-system tokens.
 * Pair with `.erp-filter-field` siblings (`VoucherDateFilter`, labeled `SelectField`) inside `items-end` toolbars.
 */
export default function SegmentedFilter<T extends string = string>({
  options,
  value,
  onChange,
  label,
  ariaLabel,
  id,
  className = '',
  groupClassName = '',
}: SegmentedFilterProps<T>) {
  const autoId = useId();
  const labelId = label ? `${id ?? autoId}-label` : undefined;
  const resolvedAriaLabel = ariaLabel ?? label;

  return (
    <div className={['erp-filter-field', className].filter(Boolean).join(' ')}>
      {label ? (
        <span id={labelId} className="erp-filter-field__label">
          {label}
        </span>
      ) : null}
      <div
        role="radiogroup"
        aria-label={resolvedAriaLabel}
        aria-labelledby={!ariaLabel && labelId ? labelId : undefined}
        className={['erp-segmented', groupClassName].filter(Boolean).join(' ')}
      >
        {options.map(opt => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value === '' ? '__empty__' : opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={opt.disabled}
              onClick={() => onChange(opt.value)}
              className={['erp-segmented__option', active ? 'is-active' : '']
                .filter(Boolean)
                .join(' ')}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
