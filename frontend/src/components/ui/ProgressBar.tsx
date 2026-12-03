type ProgressTone = 'primary' | 'success' | 'warning' | 'danger';

interface ProgressBarProps {
  percentage: number;
  tone?: ProgressTone;
  showLabel?: boolean;
}

const toneColor: Record<ProgressTone, string> = {
  primary: 'bg-finanz-primary',
  success: 'bg-finanz-secondary',
  warning: 'bg-finanz-warning',
  danger: 'bg-finanz-danger',
};

export function ProgressBar({ percentage, tone = 'primary', showLabel = false }: ProgressBarProps) {
  const clamped = Math.min(Math.max(percentage, 0), 100);

  return (
    <div className="flex items-center gap-3">
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-finanz-bg">
        <div
          className={`h-full rounded-full transition-all duration-300 ${toneColor[tone]}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="min-w-[3rem] text-right text-xs font-semibold text-finanz-muted">
          {percentage.toFixed(0)}%
        </span>
      )}
    </div>
  );
}

