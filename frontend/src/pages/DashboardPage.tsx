import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinanz } from '../context/FinanzContext';
import { useDashboardMetrics } from '../hooks/useDashboardMetrics';
import { formatCurrency, formatDate } from '../utils/formatters';
import { calculateMoneyPercentage, clampPercentage } from '../utils/money';
import { PERIOD_OPTIONS } from '../utils/period';
import {
  AlertMessage,
  Badge,
  Button,
  Card,
  EmptyState,
  KpiCard,
  LoadingState,
  ProgressBar,
  Select,
} from '../components/ui';
import { PeriodFilterKey } from '../types/finance';

export function DashboardPage() {
  const {
    isDemoMode,
    user,
    preferences,
    selectedPeriod,
    setSelectedPeriod,
    savingGoals,
    dashboardLoading,
    dashboardError,
    refreshDashboard,
    dashboardSummary,
  } = useFinanz();

  const {
    periodTxs,
    transactionCount,
    totalIncome,
    totalExpense,
    availableBalance,
    netSavings,
    savingsRate,
    expenseByCategory,
    monthlyEvolution,
    totalSavedInGoals,
    alertBudgets,
  } = useDashboardMetrics();

  const periodLabel = PERIOD_OPTIONS.find((p) => p.value === selectedPeriod)?.label || 'Periodo actual';

  if (!isDemoMode && dashboardLoading && !dashboardSummary) {
    return <LoadingState message="Cargando resumen financiero..." />;
  }

  if (!isDemoMode && dashboardError && !dashboardSummary) {
    return (
      <div className="space-y-4">
        <AlertMessage variant="error" title="Error al cargar el dashboard">
          {dashboardError}
        </AlertMessage>
        <Button
          variant="secondary"
          leftIcon={<RefreshCw className="h-4 w-4" />}
          onClick={() => void refreshDashboard(selectedPeriod)}
        >
          Reintentar
        </Button>
      </div>
    );
  }

  const firstName = (user.fullName || user.email || 'Usuario').split(' ')[0];

  return (
    <div className="space-y-6">
      {/* Greeting, Period Filter & Quick Action */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-finanz-text">Hola, {firstName}</h2>
          <p className="text-sm text-finanz-muted">
            Resumen dinámico · {periodLabel} · {transactionCount} movimientos recientes
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="sm:hidden">
            <Select
              aria-label="Periodo móvil"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as PeriodFilterKey)}
              options={PERIOD_OPTIONS}
              className="!py-2 !text-xs"
            />
          </div>
          <Link to="/transactions">
            <Button leftIcon={<Plus className="h-4 w-4" />}>Registrar movimiento</Button>
          </Link>
        </div>
      </div>

      {!isDemoMode && dashboardError && (
        <AlertMessage variant="error" title="No se pudo actualizar la información">
          {dashboardError}
        </AlertMessage>
      )}

      {/* Budget Alerts */}
      {preferences.showBudgetAlertsOnDashboard && alertBudgets.length > 0 && (
        <div className="space-y-2">
          {alertBudgets.map((b) => (
            <AlertMessage
              key={b.id}
              variant={b.alertStatus === 'EXCEEDED' || b.alertStatus === 'CRITICAL' ? 'error' : 'warning'}
              title={
                b.alertStatus === 'EXCEEDED'
                  ? `Presupuesto excedido: ${b.categoryName || 'Mensual Global'}`
                  : b.alertStatus === 'CRITICAL'
                    ? `Presupuesto crítico: ${b.categoryName || 'Mensual Global'}`
                    : `Presupuesto en advertencia: ${b.categoryName || 'Mensual Global'}`
              }
            >
              Has utilizado {b.percentageUsed}% ({formatCurrency(b.spentAmount, user.currency)}) de tu límite de{' '}
              {formatCurrency(b.limitAmount, user.currency)}.
            </AlertMessage>
          ))}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Balance disponible"
          value={formatCurrency(availableBalance, user.currency, preferences.compactNumbers)}
          subtitle={isDemoMode ? `${transactionCount} movimientos en el periodo` : 'Balance neto acumulado'}
          trend={availableBalance >= 0 ? 'Positivo' : 'Déficit'}
          trendVariant={availableBalance >= 0 ? 'success' : 'danger'}
          icon={<Wallet className="h-4 w-4" />}
          accent="primary"
        />
        <KpiCard
          title="Total ingresos"
          value={formatCurrency(totalIncome, user.currency, preferences.compactNumbers)}
          subtitle={periodLabel}
          icon={<ArrowUpRight className="h-4 w-4" />}
          accent="primary"
        />
        <KpiCard
          title="Total gastos"
          value={formatCurrency(totalExpense, user.currency, preferences.compactNumbers)}
          subtitle={periodLabel}
          icon={<ArrowDownRight className="h-4 w-4" />}
          accent="danger"
        />
        <KpiCard
          title="Ahorro neto"
          value={formatCurrency(netSavings, user.currency, preferences.compactNumbers)}
          subtitle={`En metas: ${formatCurrency(totalSavedInGoals, user.currency, preferences.compactNumbers)}`}
          trend={`Tasa ${savingsRate}%`}
          trendVariant={savingsRate >= 20 ? 'success' : 'warning'}
          icon={<PiggyBank className="h-4 w-4" />}
          accent="primary"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-finanz-text">Evolución de ingresos y gastos</h3>
              <p className="text-xs text-finanz-muted">Calculado dinámicamente para {periodLabel.toLowerCase()}</p>
            </div>
            <Badge variant="primary">
              <TrendingUp className="h-3 w-3" /> {periodLabel}
            </Badge>
          </div>
          {monthlyEvolution.length === 0 ? (
            <EmptyState
              title="Sin evolución disponible"
              description="Registra ingresos o gastos para visualizar tu evolución mensual."
            />
          ) : (
            <div className="h-64 w-full min-w-0 overflow-x-auto">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyEvolution} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="period" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `$${(Number(v) / 1000000).toFixed(1)}M`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                    formatter={(value) => formatCurrency(Number(value), user.currency)}
                  />
                  <Bar dataKey="income" name="Ingresos" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Gastos" fill="#EF4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="min-w-0">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-finanz-text">Gastos por categoría</h3>
            <p className="text-xs text-finanz-muted">Distribución del periodo</p>
          </div>

          {expenseByCategory.length === 0 ? (
            <EmptyState
              title="Sin gastos en este periodo"
              description="Registra un gasto para visualizar su distribución."
            />
          ) : (
            <>
              <div className="h-44 w-full min-w-0 overflow-x-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseByCategory}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {expenseByCategory.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111827',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                      formatter={(value) => formatCurrency(Number(value), user.currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 space-y-2">
                {expenseByCategory.slice(0, 4).map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-finanz-muted">{item.name}</span>
                    </div>
                    <span className="font-semibold text-finanz-text">{item.percentage}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Bottom Grid: Recent Transactions, Budgets Summary, Saving Goals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-finanz-text">Últimos movimientos</h3>
            <Link to="/transactions" className="text-xs font-medium text-finanz-primary hover:text-finanz-secondary">
              Ver todos
            </Link>
          </div>

          {periodTxs.length === 0 ? (
            <EmptyState
              title="Sin movimientos recientes"
              description="Registra tu primer ingreso o gasto para comenzar."
            />
          ) : (
            <div className="divide-y divide-finanz-border">
              {periodTxs.slice(0, 5).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: tx.categoryColor }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-finanz-text">
                        {tx.description || tx.categoryName}
                      </p>
                      <p className="text-xs text-finanz-muted">
                        {tx.categoryName} · {formatDate(tx.transactionDate)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold ${
                      tx.type === 'INCOME' ? 'text-finanz-secondary' : 'text-finanz-text'
                    }`}
                  >
                    {tx.type === 'INCOME' ? '+' : '-'}
                    {formatCurrency(tx.amount, user.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          <Card className="min-w-0">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-finanz-text">Presupuestos próximos a agotarse</h3>
              <Link to="/budgets" className="text-xs font-medium text-finanz-primary hover:text-finanz-secondary">
                Gestionar
              </Link>
            </div>
            <div className="space-y-3.5">
              {alertBudgets.slice(0, 3).map((b) => (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-finanz-text">{b.categoryName || 'Mensual Global'}</span>
                    <span className="text-finanz-muted">{b.percentageUsed}%</span>
                  </div>
                  <ProgressBar
                    percentage={b.percentageUsed}
                    tone={
                      b.alertStatus === 'EXCEEDED' || b.alertStatus === 'CRITICAL'
                        ? 'danger'
                        : b.alertStatus === 'WARNING'
                          ? 'warning'
                          : 'primary'
                    }
                  />
                </div>
              ))}
              {alertBudgets.length === 0 && (
                <p className="text-xs text-finanz-muted">Todos tus presupuestos están bajo control.</p>
              )}
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-finanz-text">Avance de metas</h3>
              <Link to="/saving-goals" className="text-xs font-medium text-finanz-primary hover:text-finanz-secondary">
                Ver metas
              </Link>
            </div>
            <div className="space-y-3.5">
              {savingGoals.length === 0 ? (
                <p className="text-xs text-finanz-muted">Aún no tienes metas de ahorro registradas.</p>
              ) : (
                savingGoals.slice(0, 3).map((g) => {
                  const pct = clampPercentage(
                    g.percentageCompleted ?? calculateMoneyPercentage(g.currentAmount, g.targetAmount)
                  );
                  return (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-finanz-text">{g.name}</span>
                        <span className="font-semibold text-finanz-secondary">{pct}%</span>
                      </div>
                      <ProgressBar percentage={pct} tone="success" />
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
