import { NavLink } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Home,
  PieChart,
  Settings,
  Tags,
  Target,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useFinanz } from '../../context/FinanzContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MAIN_NAV = [
  { to: '/dashboard', label: 'Inicio', icon: Home },
  { to: '/transactions', label: 'Movimientos', icon: ArrowLeftRight },
  { to: '/categories', label: 'Categorías', icon: Tags },
  { to: '/budgets', label: 'Presupuestos', icon: PieChart },
  { to: '/saving-goals', label: 'Metas de ahorro', icon: Target },
  { to: '/statistics', label: 'Estadísticas', icon: BarChart3 },
];

const ACCOUNT_NAV = [
  { to: '/settings', label: 'Configuración', icon: Settings },
  { to: '/profile', label: 'Perfil', icon: User },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { user } = useFinanz();

  const renderLinks = (items: typeof MAIN_NAV) =>
    items.map(({ to, label, icon: Icon }) => (
      <NavLink
        key={to}
        to={to}
        onClick={onCloseMobile}
        className={({ isActive }) =>
          `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
            isActive
              ? 'bg-finanz-primary/15 text-finanz-secondary shadow-sm ring-1 ring-finanz-primary/25'
              : 'text-finanz-muted hover:bg-white/[0.04] hover:text-finanz-text'
          }`
        }
      >
        <Icon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105" />
        <span>{label}</span>
      </NavLink>
    ));

  const roleLabel = user.role === 'ADMIN' ? 'Administrador' : 'Estudiante';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-finanz-border bg-finanz-surface px-4 py-5">
      <div>
        <div className="mb-7 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-finanz-primary text-slate-950 shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-finanz-text">FinanZ</span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-finanz-primary">
                Smart Finance
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-finanz-muted hover:bg-white/5 hover:text-finanz-text lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Finanzas
            </p>
            <nav className="space-y-1">{renderLinks(MAIN_NAV)}</nav>
          </div>

          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Cuenta
            </p>
            <nav className="space-y-1">{renderLinks(ACCOUNT_NAV)}</nav>
          </div>
        </div>
      </div>

      <NavLink
        to="/profile"
        onClick={onCloseMobile}
        className="flex items-center gap-3 rounded-xl border border-finanz-border bg-finanz-card/70 p-3 transition-colors hover:bg-finanz-card"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-finanz-primary/20 text-xs font-bold text-finanz-secondary">
          {user.avatarInitials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-finanz-text">{user.fullName || user.email}</p>
          <p className="truncate text-xs text-finanz-muted">
            {user.currency} · {roleLabel}
          </p>
        </div>
      </NavLink>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
