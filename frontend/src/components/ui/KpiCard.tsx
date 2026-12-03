import { ReactNode } from 'react';
import { Card } from './Card';
import { Badge, BadgeVariant } from './Badge';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  trend?: string;
  trendVariant?: BadgeVariant;
  icon: ReactNode;
  accent?: 'primary' | 'danger' | 'warning' | 'neutral';
}

const accentIconMap = {
  primary: 'bg-finanz-primary/15 text-finanz-secondary',
  danger: 'bg-finanz-danger/15 text-finanz-danger',
  warning: 'bg-finanz-warning/15 text-finanz-warning',
  neutral: 'bg-slate-500/15 text-slate-300',
};

export function KpiCard({
  title,
  value,
  subtitle,
  trend,
  trendVariant = 'primary',
  icon,
  accent = 'primary',
}: KpiCardProps) {
  return (
    <Card interactive className="flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-finanz-muted">{title}</span>
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accentIconMap[accent]}`}>
          {icon}
        </div>
      </div>

      <div>
        <div className="text-2xl font-bold tracking-tight text-finanz-text">{value}</div>
        {(subtitle || trend) && (
          <div className="mt-2 flex items-center justify-between gap-2">
            {subtitle && <span className="text-xs text-finanz-muted">{subtitle}</span>}
            {trend && <Badge variant={trendVariant}>{trend}</Badge>}
          </div>
        )}
      </div>
    </Card>
  );
}

