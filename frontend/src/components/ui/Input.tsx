import { InputHTMLAttributes, ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
}

export function Input({
  label,
  error,
  helperText,
  leftIcon,
  id,
  className = '',
  ...props
}: InputProps) {
  const inputId = id || props.name;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold uppercase tracking-wide text-finanz-muted">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-finanz-muted">
            {leftIcon}
          </div>
        )}
        <input
          id={inputId}
          className={`w-full rounded-xl border bg-finanz-surface px-3.5 py-2.5 text-sm text-finanz-text placeholder:text-slate-500 transition-colors focus:outline-none focus:ring-2 ${
            leftIcon ? 'pl-10' : ''
          } ${
            error
              ? 'border-finanz-danger/70 focus:border-finanz-danger focus:ring-finanz-danger/25'
              : 'border-finanz-border focus:border-finanz-primary focus:ring-finanz-primary/25'
          } ${className}`}
          {...props}
        />
      </div>
      {error && <span className="text-xs text-finanz-danger">{error}</span>}
      {!error && helperText && <span className="text-xs text-finanz-muted">{helperText}</span>}
    </div>
  );
}

