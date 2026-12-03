import { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-finanz-border bg-finanz-surface/50 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-finanz-card text-finanz-muted">
        {icon || <Inbox className="h-6 w-6" />}
      </div>
      <h4 className="text-sm font-semibold text-finanz-text">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-xs text-finanz-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

