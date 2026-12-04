import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { ArrowLeftRight, BarChart3, Home, PieChart, Target } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

const MOBILE_BOTTOM_NAV = [
  { to: '/dashboard', label: 'Inicio', icon: Home },
  { to: '/transactions', label: 'Movimientos', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Presupuestos', icon: PieChart },
  { to: '/saving-goals', label: 'Metas', icon: Target },
  { to: '/statistics', label: 'Stats', icon: BarChart3 },
];

export function MainLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-finanz-bg text-finanz-text">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-8">
          <div className="min-w-0 animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-finanz-border bg-finanz-surface/95 py-2 backdrop-blur-md lg:hidden">
        {MOBILE_BOTTOM_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-finanz-primary' : 'text-finanz-muted'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

