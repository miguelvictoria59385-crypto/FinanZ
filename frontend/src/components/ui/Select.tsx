import { SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options?: SelectOption[];
}

export function Select({
  label,
  error,
  options,
  children,
  id,
  className = '',
  ...props
}: SelectProps) {
  const selectId = id || props.name;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-xs font-semibold uppercase tracking-wide text-finanz-muted">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-xl border bg-finanz-surface px-3.5 py-2.5 text-sm text-finanz-text transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-finanz-danger/70 focus:border-finanz-danger focus:ring-finanz-danger/25'
            : 'border-finanz-border focus:border-finanz-primary focus:ring-finanz-primary/25'
        } ${className}`}
        {...props}
      >
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-finanz-surface text-finanz-text">
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {error && <span className="text-xs text-finanz-danger">{error}</span>}
    </div>
  );
}

