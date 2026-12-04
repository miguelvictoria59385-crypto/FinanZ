import { ReactNode } from 'react';
import { ShieldCheck, Wallet } from 'lucide-react';
import { IS_DEMO_MODE } from '../../context/FinanzContext';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-finanz-bg px-4 py-10">
      <div className="w-full max-w-md space-y-6 animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-finanz-primary text-slate-950 shadow-card">
            <Wallet className="h-6 w-6" />
          </div>
          <span className="text-xl font-bold tracking-tight text-finanz-text">FinanZ</span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-finanz-text">{title}</h1>
          <p className="mt-1 text-sm text-finanz-muted">{subtitle}</p>
        </div>

        <div className="rounded-2xl border border-finanz-border bg-finanz-card p-6 shadow-card sm:p-7">
          {children}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-finanz-muted">
          <ShieldCheck className="h-4 w-4 text-finanz-primary" />
          <span>
            {IS_DEMO_MODE
              ? 'Modo demostración visual · Datos ficticios en COP'
              : 'Conexión segura JWT · FinanZ'}
          </span>
        </div>
      </div>
    </div>
  );
}

