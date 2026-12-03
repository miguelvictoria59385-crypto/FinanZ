import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = 'Cargando información...' }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-finanz-muted">
      <Loader2 className="h-7 w-7 animate-spin text-finanz-primary" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

