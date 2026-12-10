interface QtyStepperProps {
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number | 'any';
  allowDecimal?: boolean;
  onRequestAboveMax?: () => void;
  className?: string;
  ariaLabel?: string;
  decrementLabel?: string;
  incrementLabel?: string;
  disabled?: boolean;
}

export default function QtyStepper({
  value,
  onChange,
  min = 0,
  max,
  step,
  allowDecimal = false,
  onRequestAboveMax,
  className = '',
  ariaLabel = 'Số lượng',
  decrementLabel = 'Giảm số lượng',
  incrementLabel = 'Tăng số lượng',
  disabled = false,
}: QtyStepperProps) {
  const n = Number(String(value).replace(',', '.')) || 0;

  const applyValue = (raw: number) => {
    if (disabled) return;
    let next = Math.max(min, raw);
    if (max !== undefined && next > max) {
      const overflow = next - max;
      next = max;
      onChange(String(next));
      if (overflow > 0) onRequestAboveMax?.();
      return;
    }
    onChange(String(next));
  };

  const handleInputChange = (rawStr: string) => {
    if (disabled) return;
    if (!allowDecimal) {
      applyValue(Number(rawStr) || 0);
      return;
    }
    if (rawStr === '') {
      onChange('');
      return;
    }
    const normalized = rawStr.replace(',', '.');
    if (!/^\d*\.?\d*$/.test(normalized)) return;
    if (normalized.endsWith('.')) {
      onChange(normalized);
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return;
    if (max !== undefined && parsed > max) {
      const overflow = parsed - max;
      onChange(String(max));
      if (overflow > 0) onRequestAboveMax?.();
      return;
    }
    if (parsed < min) {
      onChange(String(min));
      return;
    }
    onChange(normalized);
  };

  const bump = (delta: number) => {
    if (disabled) return;
    if (delta > 0 && max !== undefined && n >= max) {
      onRequestAboveMax?.();
      return;
    }
    const stepSize = typeof step === 'number' && step > 0 ? step : 1;
    const nextRaw = Math.round((n + delta * stepSize) * 1e6) / 1e6;
    applyValue(nextRaw);
  };

  return (
    <div className={`qty-stepper${disabled ? ' qty-stepper--disabled' : ''}${className ? ` ${className}` : ''}`}>
      <button
        type="button"
        className="qty-stepper__btn"
        aria-label={decrementLabel}
        onClick={() => bump(-1)}
        disabled={disabled || n <= min}
      >
        −
      </button>
      <input
        type="number"
        min={min}
        max={max}
        step={step ?? (allowDecimal ? 'any' : undefined)}
        aria-label={ariaLabel}
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        className="qty-stepper__input"
        value={value}
        disabled={disabled}
        onChange={e => handleInputChange(e.target.value)}
      />
      <button
        type="button"
        className="qty-stepper__btn"
        aria-label={incrementLabel}
        onClick={() => bump(1)}
        disabled={disabled || (max !== undefined && n >= max)}
      >
        +
      </button>
    </div>
  );
}
