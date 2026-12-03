import { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

type AlertVariant = 'error' | 'success' | 'warning' | 'info';

interface AlertMessageProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
}

const styles: Record<AlertVariant, string> = {
  error: 'border-finanz-danger/30 bg-finanz-danger/10 text-red-300',
  success: 'border-finanz-primary/30 bg-finanz-primary/10 text-emerald-300',
  warning: 'border-finanz-warning/30 bg-finanz-warning/10 text-amber-300',
  info: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
};

const icons: Record<AlertVariant, typeof Info> = {
  error: AlertCircle,
  success: CheckCircle2,
  warning: AlertTriangle,
  info: Info,
};

export function AlertMessage({ variant = 'info', title, children }: AlertMessageProps) {
  const Icon = icons[variant];

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${styles[variant]}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">
        {title && <div className="font-semibold">{title}</div>}
        <div className={title ? 'mt-0.5 text-xs opacity-90' : ''}>{children}</div>
      </div>
    </div>
  );
}

