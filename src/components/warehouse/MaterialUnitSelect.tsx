import { useId, useMemo } from 'react';
import { MATERIAL_SELECT_PLACEHOLDER } from '../../constants/materialCategoryLevels';
import { useMaterialUnits } from '../../hooks/useMaterialUnits';
import HrmSelect from '../hr/HrmSelect';
import FormField from '../ui/FormField';

interface MaterialUnitSelectProps {
  value?: string | null;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  className?: string;
  selectClassName?: string;
  /** Giữ hiển thị đơn vị cũ khi không còn trong danh mục active (chế độ sửa). */
  preserveUnknownValue?: boolean;
  disabled?: boolean;
  variant?: 'form' | 'hrm';
}

export default function MaterialUnitSelect({
  value,
  onChange,
  error,
  required,
  className = '',
  selectClassName,
  preserveUnknownValue = false,
  disabled = false,
  variant = 'form',
}: MaterialUnitSelectProps) {
  const selectId = useId();
  const errorId = `${selectId}-error`;
  const { data: units = [], isLoading } = useMaterialUnits(true);
  const safeValue = (value ?? '').trim();

  const options = useMemo(() => {
    const mapped = units.map(u => ({ value: u.name, label: u.name }));
    if (preserveUnknownValue && safeValue && !mapped.some(o => o.value === safeValue)) {
      return [...mapped, { value: safeValue, label: safeValue }];
    }
    return mapped;
  }, [units, preserveUnknownValue, safeValue]);

  const control = (
    <HrmSelect
      id={selectId}
      value={safeValue}
      onChange={onChange}
      options={options}
      placeholder={MATERIAL_SELECT_PLACEHOLDER}
      disabled={isLoading || disabled}
      error={Boolean(error)}
      className={selectClassName}
      aria-label="Đơn vị tính"
      aria-describedby={variant === 'hrm' && error ? errorId : undefined}
      aria-required={required}
    />
  );

  if (variant === 'hrm') {
    return (
      <div className={['hrm-field', className].filter(Boolean).join(' ')}>
        <label
          htmlFor={selectId}
          className={`hrm-field__label${required ? ' hrm-field__label--required' : ''}`}
        >
          Đơn vị tính
        </label>
        {control}
        {error ? (
          <p id={errorId} className="hrm-field__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <FormField
      label="Đơn vị tính"
      htmlFor={selectId}
      required={required}
      error={error}
      className={className}
    >
      {control}
    </FormField>
  );
}
