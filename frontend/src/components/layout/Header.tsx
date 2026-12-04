import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Calendar, ChevronDown, LogOut, Menu, Settings, User } from 'lucide-react';
import { useFinanz } from '../../context/FinanzContext';
import { PeriodFilterKey } from '../../types/finance';
import { PERIOD_OPTIONS } from '../../utils/period';
import { Select } from '../ui';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

const ROUTE_META: Record<string, { title: string; showPeriod: boolean }> = {
  '/dashboard': { title: 'Dashboard Financiero', showPeriod: true },
  '/transactions': { title: 'Movimientos', showPeriod: false },
  '/categories': { title: 'Categorías', showPeriod: false },
  '/budgets': { title: 'Presupuestos', showPeriod: false },
  '/saving-goals': { title: 'Metas de Ahorro', showPeriod: false },
  '/statistics': { title: 'Estadísticas', showPeriod: true },
  '/settings': { title: 'Configuración', showPeriod: false },
  '/profile': { title: 'Perfil del Usuario', showPeriod: false },
};

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, selectedPeriod, setSelectedPeriod, notifications, markAllNotificationsRead, logout } =
    useFinanz();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const meta = ROUTE_META[pathname] || { title: 'FinanZ', showPeriod: false };
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-finanz-border bg-finanz-surface/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-finanz-muted hover:bg-white/5 hover:text-finanz-text lg:hidden"
          aria-label="Abrir navegación"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold tracking-tight text-finanz-text sm:text-lg">{meta.title}</h1>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4">
        {meta.showPeriod && (
          <div className="hidden items-center gap-2 sm:flex">
            <Calendar className="h-4 w-4 text-finanz-muted" />
            <Select
              aria-label="Selector de periodo"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as PeriodFilterKey)}
              options={PERIOD_OPTIONS}
              className="!py-1.5 !text-xs"
            />
          </div>
        )}

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((o) => !o);
              setProfileOpen(false);
            }}
            aria-label="Notificaciones"
            className="relative rounded-xl border border-finanz-border bg-finanz-card p-2 text-finanz-muted transition-colors hover:text-finanz-text"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-finanz-primary text-[10px] font-bold text-slate-950">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-finanz-border bg-finanz-card p-3 shadow-modal animate-fade-in">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-finanz-muted">
                  Notificaciones
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-medium text-finanz-primary hover:text-finanz-secondary"
                  >
                    Marcar leídas
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {notifications.length === 0 ? (
                  <p className="px-1 py-2 text-xs text-finanz-muted">
                    No tienes alertas ni notificaciones pendientes.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        n.read
                          ? 'border-finanz-border bg-finanz-surface/40'
                          : 'border-finanz-primary/25 bg-finanz-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-finanz-text">{n.title}</span>
                        <span className="text-[10px] text-finanz-muted">{n.timeLabel}</span>
                      </div>
                      <p className="mt-1 text-finanz-muted">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-finanz-border bg-finanz-card py-1.5 pl-1.5 pr-2.5 transition-colors hover:bg-finanz-cardHover"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-finanz-primary/20 text-xs font-bold text-finanz-secondary">
              {user.avatarInitials}
            </div>
            <span className="hidden text-xs font-medium text-finanz-text sm:inline">
              {user.fullName || user.email}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-finanz-muted" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-finanz-border bg-finanz-card p-1.5 shadow-modal animate-fade-in">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/profile');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-finanz-text hover:bg-white/5"
              >
                <User className="h-4 w-4 text-finanz-muted" />
                Perfil del usuario
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-finanz-text hover:bg-white/5"
              >
                <Settings className="h-4 w-4 text-finanz-muted" />
                Configuración
              </button>
              <div className="my-1 border-t border-finanz-border" />
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-finanz-danger hover:bg-finanz-danger/10"
              >
                <LogOut className="h-4 w-4" />
                Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
