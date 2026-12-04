import { Activity, ArrowUpRight, Percent, RefreshCw, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { formatCurrency } from '../utils/formatters';
import { PERIOD_OPTIONS } from '../utils/period';
import { AlertMessage, Badge, Button, Card, EmptyState, KpiCard, LoadingState, ProgressBar } from '../components/ui';

export function StatisticsPage() {
  const {
    isDemoMode,
    user,
    selectedPeriod,
    statisticsLoading,
    statisticsError,
    statisticsSummary,
    refreshStatistics,
  } = useFinanz();

  const {
    periodTxs,
    totalIncome,
    totalExpense,
    periodBalance,
    savingsRate,
    expenseByCategory,
    statisticsMonthlyEvolution,
    periodComparison,
  } = useDashboardMetrics();

  if (!isDemoMode && statisticsLoading && !statisticsSummary) {
    return <LoadingState message="Cargando estadísticas financieras..." />;
  }

  if (!isDemoMode && statisticsError && !statisticsSummary) {
    return (
      <div className="space-y-4">
        <AlertMessage variant="error" title="Error al cargar estadísticas">
          {statisticsError}
        </AlertMessage>
        <Button
          variant="secondary"
          leftIcon={<RefreshCw className="h-4 w-4" />}
          onClick={() => void refreshStatistics(selectedPeriod)}
        >
          Reintentar
        </Button>
      </div>
    );
  }

  const periodLabel = PERIOD_OPTIONS.find((p) => p.value === selectedPeriod)?.label || 'Periodo';
  const prev = periodComparison[0] ?? { income: 0, expense: 0 };
  const cur = periodComparison[1] ?? { income: 0, expense: 0 };
  const incomeDelta = prev.income > 0 ? (((cur.income - prev.income) / prev.income) * 100).toFixed(1) : '0.0';
  const expenseDelta = prev.expense > 0 ? (((cur.expense - prev.expense) / prev.expense) * 100).toFixed(1) : '0.0';

  const hasChartData =
    isDemoMode
      ? periodTxs.length > 0
      : statisticsMonthlyEvolution.some((m) => m.income > 0 || m.expense > 0) || expenseByCategory.length > 0;

  const tooltipStyle = {
    backgroundColor: '#111827',
    borderColor: 'rgba(148,163,184,0.2)',
    borderRadius: '12px',
    color: '#F8FAFC',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-finanz-text">Estadísticas e Indicadores</h2>
          <p className="text-sm text-finanz-muted">Análisis dinámico para: {periodLabel}</p>
        </div>
        <Badge variant="primary">
          {isDemoMode ? `${periodTxs.length} movimientos analizados` : `${statisticsMonthlyEvolution.length} meses analizados`}
        </Badge>
      </div>

      {!isDemoMode && statisticsError && (
        <AlertMessage variant="error" title="Error al actualizar estadísticas">
          {statisticsError}
        </AlertMessage>
      )}

      {/* Financial Indicators */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Balance del periodo"
          value={formatCurrency(periodBalance, user.currency)}
          subtitle="Ingresos menos gastos"
          icon={<TrendingUp className="h-4 w-4" />}
          accent="primary"
        />
        <KpiCard
          title="Tasa de ahorro"
          value={`${savingsRate}%`}
          subtitle="Porcentaje de ingreso retenido"
          trend={savingsRate >= 20 ? 'Óptima' : 'Mejorable'}
          trendVariant={savingsRate >= 20 ? 'success' : 'warning'}
          icon={<Percent className="h-4 w-4" />}
          accent="primary"
        />
        <KpiCard
          title="Variación ingresos"
          value={`${Number(incomeDelta) >= 0 ? '+' : ''}${incomeDelta}%`}
          subtitle="Este mes vs mes anterior"
          icon={<ArrowUpRight className="h-4 w-4" />}
          accent="primary"
        />
        <KpiCard
          title="Variación gastos"
          value={`${Number(expenseDelta) >= 0 ? '+' : ''}${expenseDelta}%`}
          subtitle="Este mes vs mes anterior"
          icon={<Activity className="h-4 w-4" />}
          accent="warning"
        />
      </div>

      {!hasChartData ? (
        <EmptyState
          title="Sin datos suficientes en este periodo"
          description="Registra ingresos o gastos en el periodo seleccionado para generar los gráficos estadísticos."
        />
      ) : (
        <>
          {/* 1. Ingresos frente a gastos & 2. Evolución del balance */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-1 text-sm font-semibold text-finanz-text">1. Ingresos frente a gastos</h3>
              <p className="mb-4 text-xs text-finanz-muted">Serie mensual del periodo seleccionado</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statisticsMonthlyEvolution} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis dataKey="period" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${(Number(v) / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(Number(v), user.currency)} />
                    <Bar dataKey="income" name="Ingresos" fill="#10B981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="Gastos" fill="#EF4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-1 text-sm font-semibold text-finanz-text">2. Evolución del balance</h3>
              <p className="mb-4 text-xs text-finanz-muted">Saldo neto acumulado mes a mes</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={statisticsMonthlyEvolution}>
                    <defs>
                      <linearGradient id="balanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis dataKey="period" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${(Number(v) / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(Number(v), user.currency)} />
                    <Area type="monotone" dataKey="balance" name="Balance neto" stroke="#34D399" strokeWidth={2} fill="url(#balanceGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* 3. Gastos por categoría & 4. Distribución de gastos */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-1 text-sm font-semibold text-finanz-text">3. Gastos por categoría</h3>
              <p className="mb-4 text-xs text-finanz-muted">Comparativa de monto por cada categoría de gasto</p>
              {expenseByCategory.length === 0 ? (
                <EmptyState
                  title="Sin gastos por categoría"
                  description="No hay gastos registrados en el mes seleccionado."
                />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={expenseByCategory} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="#94A3B8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                      />
                      <YAxis type="category" dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} width={100} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(Number(v), user.currency)} />
                      <Bar dataKey="value" name="Gasto" radius={[0, 6, 6, 0]}>
                        {expenseByCategory.map((item) => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <h3 className="mb-1 text-sm font-semibold text-finanz-text">4. Distribución de gastos</h3>
              <p className="mb-4 text-xs text-finanz-muted">
                Participación porcentual sobre {formatCurrency(totalExpense, user.currency)}
              </p>
              {expenseByCategory.length === 0 ? (
                <EmptyState
                  title="Sin distribución de gastos"
                  description="Registra gastos para visualizar la participación porcentual."
                />
              ) : (
                <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={expenseByCategory} dataKey="value" nameKey="name" innerRadius={46} outerRadius={76} paddingAngle={3}>
                          {expenseByCategory.map((item) => (
                            <Cell key={item.name} fill={item.color} stroke="none" />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(Number(v), user.currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-3">
                    {expenseByCategory.map((item) => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-finanz-text">{item.name}</span>
                          <span className="font-semibold text-finanz-muted">{item.percentage}%</span>
                        </div>
                        <ProgressBar percentage={item.percentage} tone="primary" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          {/* 5. Comparación entre periodos */}
          <Card>
            <h3 className="mb-1 text-sm font-semibold text-finanz-text">5. Comparación entre periodos</h3>
            <p className="mb-4 text-xs text-finanz-muted">
              Mes anterior frente al mes actual (Total ingresos: {formatCurrency(totalIncome, user.currency)})
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodComparison} barGap={12}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `$${(Number(v) / 1000000).toFixed(1)}M`}
                  />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(Number(v), user.currency)} />
                  <Bar dataKey="income" name="Ingresos" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Gastos" fill="#EF4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
