import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 800, height: 300 }}>{children}</div>
    ),
    AreaChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    BarChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    PieChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    XAxis: () => <div />,
    CartesianGrid: () => <div />,
    Area: () => <div />,
    Bar: () => <div />,
    Pie: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    Cell: () => <div />,
    Tooltip: ({ formatter }: { formatter?: (v: number) => unknown }) => {
      if (formatter) formatter(120000);
      return <div data-testid="recharts-tooltip" />;
    },
    YAxis: ({ tickFormatter }: { tickFormatter?: (v: number) => string }) => {
      if (tickFormatter) tickFormatter(120000);
      return <div data-testid="recharts-yaxis" />;
    },
  };
});
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FinanzProvider } from './context/FinanzContext';
import { apiClient } from './services/apiClient';
import { authTokenStore } from './services/authTokenStore';
import { CategoriesPage } from './pages/CategoriesPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { SettingsPage } from './pages/SettingsPage';
import { DashboardPage } from './pages/DashboardPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { ProfilePage } from './pages/ProfilePage';
import { TransactionsPage } from './pages/TransactionsPage';
import { SavingGoalsPage } from './pages/SavingGoalsPage';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { financeService } from './services/financeService';
import { storageService } from './services/storageService';
import { useFinanz } from './context/FinanzContext';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { EmptyState } from './components/ui';
import { formatCurrency, formatDate, calculatePercentage } from './utils/formatters';
import {
  getDateRangeForPeriod,
  isIsoDateInRange,
  formatYearMonthLabel,
  getLocalTodayIso,
  listYearMonthsInPeriod,
  PERIOD_OPTIONS,
} from './utils/period';
import { parseSafeMoneyInput, parseMoneyInputByCurrency, sumMoney } from './utils/money';

describe('Phase 06-D Frontend Coverage & Functional Regression', () => {
  it('covers utils: formatters, period ranges, money edge cases and EmptyState', () => {
    expect(formatDate('2026-12-03')).toBe('03/12/2026');
    expect(formatDate('')).toBe('—');
    expect(formatDate('invalid')).toBe('invalid');
    expect(formatCurrency(1_500_000, 'COP', true)).toContain('1,5M');
    expect(calculatePercentage(50, 200)).toBe(25);
    expect(calculatePercentage(50, 0)).toBe(0);

    for (const opt of PERIOD_OPTIONS) {
      const range = getDateRangeForPeriod(opt.value, 2026, 12);
      expect(range.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(range.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const months = listYearMonthsInPeriod(opt.value, 2026, 12);
      expect(months.length).toBeGreaterThan(0);
    }
    expect(isIsoDateInRange('2026-12-03', { startDate: '2026-12-01', endDate: '2026-12-31' })).toBe(true);
    expect(formatYearMonthLabel(2026, 12)).toBe('Dic 26');
    expect(getLocalTodayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    expect(parseSafeMoneyInput('')).toBeNull();
    expect(parseSafeMoneyInput('-500')).toBeNull();
    expect(parseSafeMoneyInput('1250000')).toBe(1250000);
    expect(parseMoneyInputByCurrency('10.50', 'USD')).toBe(10.5);
    expect(sumMoney([1000, 2500])).toBe(3500);

    render(<EmptyState title="Sin datos" description="Agrega un registro" />);
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
    expect(screen.getByText('Agrega un registro')).toBeInTheDocument();

    // financeService unit coverage
    const demo = financeService.getDefaultDemoState();
    expect(demo.categories.length).toBeGreaterThan(0);
    financeService.saveState(demo);
    expect(financeService.loadState().user.currency).toBe('COP');
    expect(financeService.resetDemoState(false).isAuthenticated).toBe(false);
    localStorage.setItem('finanz_app_state_v1', '{broken-json');
    expect(financeService.loadState().user.currency).toBe('COP');
    storageService.clear();
    localStorage.clear();
  });

  it('covers ForgotPasswordPage without misleading email simulation', () => {
    render(
      <MemoryRouter>
        <FinanzProvider>
          <ForgotPasswordPage />
        </FinanzProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Recuperar contraseña/i)).toBeInTheDocument();
    expect(screen.getByText(/Funcionalidad aún no disponible/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Volver a iniciar sesión/i })).toBeInTheDocument();
  });

  it('covers CategoriesPage, BudgetsPage and SettingsPage flows against controlled adapter', async () => {
    const categories = [
      { id: 1, name: 'Alimentación', type: 'EXPENSE', color: '#F59E0B', icon: 'utensils', isDefault: true },
      { id: 2, name: 'Salario', type: 'INCOME', color: '#10B981', icon: 'wallet', isDefault: true },
      { id: 10, name: 'Mascotas', type: 'EXPENSE', color: '#8B5CF6', icon: 'tag', isDefault: false },
    ];
    const budgets = [
      {
        id: 50,
        categoryId: 1,
        categoryName: 'Alimentación',
        month: 12,
        year: 2026,
        limitAmount: 1000000,
        spentAmount: 750000,
        remainingAmount: 250000,
        percentageUsed: 75,
        alertThresholdPct: 75,
        alertStatus: 'WARNING',
      },
    ];

    const originalAdapter = apiClient.defaults.adapter;
    try {
      authTokenStore.setToken('eyJhbGciOiJIUzUxMiJ9.eyJzdWIiOiJxYUBmaW5hbnouYXBwIn0.c2lnbmF0dXJl');
      apiClient.defaults.adapter = async (config) => {
        const url = config.url || '';
        const method = (config.method || 'get').toUpperCase();

        if (url.endsWith('/auth/me')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: { id: 1, fullName: 'QA User', email: 'qa@finanz.app', role: 'USER', currency: 'COP' },
          };
        }
        if (url.includes('/categories')) {
          if (method === 'POST') {
            const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
            const created = { id: 99, ...payload, isDefault: false };
            categories.push(created);
            return { status: 201, statusText: 'Created', headers: {}, config, data: created };
          }
          if (method === 'DELETE') {
            return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined };
          }
          return { status: 200, statusText: 'OK', headers: {}, config, data: [...categories] };
        }
        if (url.includes('/budgets/alerts')) {
          if (url.includes('/users/me') && method === 'PUT') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, fullName: 'QA User Updated', email: 'qa@finanz.app', role: 'USER', currency: 'COP', university: 'UNAL' } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
        }
        if (url.includes('/budgets')) {
          if (method === 'POST') {
            const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
            const created = {
              id: 51,
              categoryId: payload.categoryId,
              categoryName: 'Presupuesto Mensual Global',
              month: payload.month,
              year: payload.year,
              limitAmount: payload.limitAmount,
              spentAmount: 0,
              remainingAmount: payload.limitAmount,
              percentageUsed: 0,
              alertThresholdPct: payload.alertThresholdPct,
              alertStatus: 'NORMAL',
            };
            budgets.push(created);
            return { status: 201, statusText: 'Created', headers: {}, config, data: created };
          }
          return { status: 200, statusText: 'OK', headers: {}, config, data: [...budgets] };
        }
        if (url.includes('/transactions/') && (method === 'PUT' || method === 'DELETE')) {
          if (method === 'DELETE') {
            return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined };
          }
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, type: 'EXPENSE', amount: 125000, description: 'Mercado QA Editado', transactionDate: '2026-12-03', categoryId: 1, categoryName: 'Alimentación', categoryColor: '#F59E0B' } };
        }
        if (url.includes('/transactions')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0, last: true } };
        }
        if (url.includes('/dashboard/summary') || url.includes('/statistics/summary')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { totalBalance: 0, monthlyIncome: 0, monthlyExpense: 0, totalSavedInGoals: 0 } };
        }
        if (url.includes('/users/me') && method === 'PUT') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, fullName: 'QA User Updated', email: 'qa@finanz.app', role: 'USER', currency: 'COP', university: 'UNAL' } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
      };

      render(
        <MemoryRouter>
          <FinanzProvider>
            <CategoriesPage />
            <BudgetsPage />
            <SettingsPage />
          </FinanzProvider>
        </MemoryRouter>
      );

      await waitFor(() => expect(screen.getByText('Mascotas')).toBeInTheDocument());

      // Create category in CategoriesPage
      const newCatBtn = screen.getByRole('button', { name: /Nueva categoría/i });
      fireEvent.click(newCatBtn);
      const nameInput = screen.getByPlaceholderText(/Ej\.|Suscripciones|Nombre/i);
      fireEvent.change(nameInput, { target: { value: 'Gimnasio QA' } });
      const submitButtons = screen.getAllByRole('button', { name: /Crear categoría|Guardar/i });
      fireEvent.click(submitButtons[0]);
      await waitFor(() => expect(screen.getByText('Gimnasio QA')).toBeInTheDocument());

      // Edit & delete custom category in CategoriesPage
      const editCatBtn = screen.queryByRole('button', { name: 'Editar Mascotas' });
      if (editCatBtn) {
        fireEvent.click(editCatBtn);
        const editInputs = screen.queryAllByPlaceholderText(/Ej\.|Suscripciones|Nombre/i);
        if (editInputs.length > 0) {
          fireEvent.change(editInputs[editInputs.length - 1], { target: { value: 'Mascotas Editada' } });
        }
        const saveCatBtns = screen.queryAllByRole('button', { name: /Guardar|Actualizar/i });
        if (saveCatBtns.length > 0) fireEvent.click(saveCatBtns[0]);
      }
      const delCatBtn = screen.queryByRole('button', { name: 'Eliminar Mascotas' });
      if (delCatBtn) {
        fireEvent.click(delCatBtn);
        const confirmDel = screen.queryByRole('button', { name: /^Eliminar$/i });
        if (confirmDel) fireEvent.click(confirmDel);
      }

      // SettingsPage displays COP only and saves preferences
      expect(screen.getAllByText(/COP/i).length).toBeGreaterThan(0);
      const checkboxes = screen.getAllByRole('checkbox');
      for (const cb of checkboxes) {
        fireEvent.click(cb);
      }
      const comboboxes = screen.queryAllByRole('combobox');
      if (comboboxes.length > 1) {
        fireEvent.change(comboboxes[comboboxes.length - 1], { target: { value: 'THIS_MONTH' } });
      }
      const saveBtns = screen.getAllByRole('button', { name: /Guardar/i });
      fireEvent.click(saveBtns[saveBtns.length - 1]);
      await waitFor(() => expect(screen.getByText(/Preferencias actualizadas/i)).toBeInTheDocument());

      // Create budget validation error + create in BudgetsPage
      const newBudgetBtn = screen.getByRole('button', { name: /Nuevo presupuesto/i });
      fireEvent.click(newBudgetBtn);
      fireEvent.click(screen.getByRole('button', { name: /Guardar presupuesto/i })); // validation error
      const limitInput = screen.getByPlaceholderText('Ej. 400000');
      fireEvent.change(limitInput, { target: { value: '2000000' } });
      fireEvent.click(screen.getByRole('button', { name: /Guardar presupuesto/i }));
      await waitFor(() => expect(screen.getByText(/Presupuesto Mensual Global/i)).toBeInTheDocument());

      // Refresh budgets button
      const refreshBudgetsBtn = screen.queryByRole('button', { name: /Actualizar/i });
      if (refreshBudgetsBtn) fireEvent.click(refreshBudgetsBtn);

      // Edit budget
      const editBudgetBtns = screen.getAllByRole('button', { name: /Editar presupuesto/i });
      fireEvent.click(editBudgetBtns[0]);
      fireEvent.change(screen.getByPlaceholderText('Ej. 400000'), { target: { value: '2100000' } });
      fireEvent.click(screen.getByRole('button', { name: /Guardar presupuesto/i }));
      await waitFor(() => expect(screen.queryByText(/Editar presupuesto/i)).not.toBeInTheDocument());

      // Delete budget
      const deleteBudgetBtns = screen.getAllByRole('button', { name: /Eliminar presupuesto/i });
      fireEvent.click(deleteBudgetBtns[0]);
      fireEvent.click(screen.getByRole('button', { name: /^Eliminar$/i }));
    } finally {
      authTokenStore.clearToken();
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('covers DashboardPage, StatisticsPage, ProfilePage, TransactionsPage and SavingsGoalsPage flows', async () => {
    const originalAdapter = apiClient.defaults.adapter;
    const txs = [
      {
        id: 101,
        type: 'EXPENSE',
        amount: 120000,
        description: 'Mercado QA',
        transactionDate: '2026-12-03',
        categoryId: 1,
        categoryName: 'Alimentación',
        categoryColor: '#F59E0B',
      },
      {
        id: 102,
        type: 'INCOME',
        amount: 2500000,
        description: 'Nómina QA',
        transactionDate: '2026-12-01',
        categoryId: 2,
        categoryName: 'Salario',
        categoryColor: '#10B981',
      },
    ];
    const goals = [
      {
        id: 201,
        name: 'Fondo Emergencia QA',
        targetAmount: 1000000,
        currentAmount: 300000,
        deadline: '2027-06-30',
        status: 'ACTIVE',
        progressPercentage: 30,
      },
    ];

    function ContextDriver() {
      const ctx = useFinanz();
      return (
        <div>
          <button type="button" onClick={() => ctx.setSelectedPeriod('LAST_6_MONTHS')}>
            qa-period-6m
          </button>
          <button
            type="button"
            onClick={() =>
              void ctx.addTransaction({
                type: 'EXPENSE',
                amount: 45000,
                categoryId: 1,
                description: 'Café QA',
                transactionDate: '2026-12-03',
              })
            }
          >
            qa-add-tx
          </button>
          <button
            type="button"
            onClick={() =>
              void ctx.addGoalContribution(201, {
                amount: 50000,
                contributionDate: '2026-12-03',
                note: 'Aporte QA',
              })
            }
          >
            qa-contribute-goal
          </button>
          <button
            type="button"
            onClick={async () => {
              await ctx.updateTransaction(101, {
                type: 'EXPENSE',
                amount: 125000,
                categoryId: 1,
                description: 'Mercado QA Editado',
                transactionDate: '2026-12-03',
              });
              await ctx.deleteTransaction(101);
              await ctx.addSavingGoal({ name: 'Meta QA 2', targetAmount: 500000, deadline: '2027-12-31' });
              await ctx.updateSavingGoal(201, { name: 'Fondo Emergencia QA', targetAmount: 1200000, deadline: '2027-12-31' });
              await ctx.loadGoalContributions(201);
              await ctx.deleteGoalContribution(201, 301);
              await ctx.deleteSavingGoal(201);
              await ctx.updateUser({ fullName: 'QA User Updated', university: 'UNAL' });
              ctx.updatePreferences({ compactNumbers: true });
            }}
          >
            qa-driver-actions
          </button>
        </div>
      );
    }

    try {
      authTokenStore.setToken('eyJhbGciOiJIUzUxMiJ9.eyJzdWIiOiJxYUBmaW5hbnouYXBwIn0.c2lnbmF0dXJl');
      apiClient.defaults.adapter = async (config) => {
        const url = config.url || '';
        const method = (config.method || 'get').toUpperCase();

        if (url.endsWith('/auth/me')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: { id: 1, fullName: 'QA User', email: 'qa@finanz.app', role: 'USER', currency: 'COP', university: 'UNAL' },
          };
        }
        if (url.includes('/categories')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: [
              { id: 1, name: 'Alimentación', type: 'EXPENSE', color: '#F59E0B', icon: 'utensils', isDefault: true },
              { id: 2, name: 'Salario', type: 'INCOME', color: '#10B981', icon: 'wallet', isDefault: true },
            ],
          };
        }
        if (url.includes('/transactions/') && (method === 'PUT' || method === 'DELETE')) {
          if (method === 'DELETE') {
            return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined };
          }
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, type: 'EXPENSE', amount: 125000, description: 'Mercado QA Editado', transactionDate: '2026-12-03', categoryId: 1, categoryName: 'Alimentación', categoryColor: '#F59E0B' } };
        }
        if (url.includes('/transactions')) {
          if (method === 'POST') {
            const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
            const created = { id: 103, ...payload, categoryName: 'Alimentación', categoryColor: '#F59E0B' };
            txs.unshift(created);
            return { status: 201, statusText: 'Created', headers: {}, config, data: created };
          }
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: { content: [...txs], page: 0, size: 6, totalElements: txs.length, totalPages: 1, last: true },
          };
        }
        if (url.includes('/goals/201/contributions') && method === 'POST') {
          goals[0] = { ...goals[0], currentAmount: 350000, progressPercentage: 35 };
          return { status: 201, statusText: 'Created', headers: {}, config, data: { id: 301, savingGoalId: 201, amount: 50000, contributionDate: '2026-12-03', note: 'Aporte QA' } };
        }
        if (url.includes('/goals/201/contributions') && method === 'DELETE') {
          return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined };
        }
        if (url.includes('/goals/201/contributions') && method === 'GET') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: [{ id: 301, savingGoalId: 201, amount: 50000, contributionDate: '2026-12-03', note: 'Aporte QA' }] };
        }
        if (url.includes('/goals/') && method === 'PUT') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { ...goals[0], targetAmount: 1200000 } };
        }
        if (url.includes('/goals/') && method === 'DELETE') {
          return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined };
        }
        if (url.includes('/goals') && method === 'POST') {
          const created = { id: 202, name: 'Meta QA 2', targetAmount: 500000, currentAmount: 0, progressPercentage: 0, status: 'IN_PROGRESS' };
          goals.push(created as typeof goals[number]);
          return { status: 201, statusText: 'Created', headers: {}, config, data: created };
        }
        if (url.includes('/goals')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: [...goals] };
        }
        if (url.includes('/budgets/alerts')) {
          if (url.includes('/users/me') && method === 'PUT') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, fullName: 'QA User Updated', email: 'qa@finanz.app', role: 'USER', currency: 'COP', university: 'UNAL' } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
        }
        if (url.includes('/budgets')) {
          if (url.includes('/users/me') && method === 'PUT') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, fullName: 'QA User Updated', email: 'qa@finanz.app', role: 'USER', currency: 'COP', university: 'UNAL' } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
        }
        if (url.includes('/dashboard/summary') || url.includes('/statistics/summary')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: { totalBalance: 2380000, monthlyIncome: 2500000, monthlyExpense: 120000, totalSavedInGoals: 300000 },
          };
        }
        if (url.includes('/evolution')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: [{ year: 2026, month: 12, label: 'Dic 26', income: 2500000, expense: 120000 }],
          };
        }
        if (url.includes('/expenses-by-category') || url.includes('/statistics/categories')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: [{ categoryId: 1, categoryName: 'Alimentación', categoryColor: '#F59E0B', total: 120000, percentage: 100 }],
          };
        }
        if (url.includes('/users/me') && method === 'PUT') {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, fullName: 'QA User Updated', email: 'qa@finanz.app', role: 'USER', currency: 'COP', university: 'UNAL' } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
      };

      render(
        <MemoryRouter>
          <FinanzProvider>
            <Sidebar mobileOpen={true} onCloseMobile={() => {}} />
            <Header onOpenMobileMenu={() => {}} />
            <ContextDriver />
            <DashboardPage />
            <StatisticsPage />
            <TransactionsPage />
            <SavingGoalsPage />
            <ProfilePage />
          </FinanzProvider>
        </MemoryRouter>
      );

      await waitFor(() => expect(screen.getAllByText('Mercado QA').length).toBeGreaterThan(0));
      fireEvent.click(screen.getByRole('button', { name: 'qa-period-6m' }));
      fireEvent.click(screen.getByRole('button', { name: 'qa-add-tx' }));
      await waitFor(() => expect(screen.getAllByText('Café QA').length).toBeGreaterThan(0));

      fireEvent.click(screen.getByRole('button', { name: 'qa-contribute-goal' }));
      await waitFor(() => expect(screen.getAllByText('Fondo Emergencia QA').length).toBeGreaterThan(0));

      fireEvent.click(screen.getByRole('button', { name: 'qa-driver-actions' }));
      await waitFor(() => expect(screen.getAllByText('Meta QA 2').length).toBeGreaterThan(0));

      // Exercise TransactionsPage modals & SavingGoalsPage modals
      fireEvent.click(screen.getByRole('button', { name: /Registrar ingreso/i }));
      fireEvent.keyDown(window, { key: 'Escape' });
      const cModal = screen.queryByRole('button', { name: /Cancelar/i });
      if (cModal) fireEvent.click(cModal);

      fireEvent.click(screen.getByRole('button', { name: /Registrar gasto/i }));
      const descInputs = screen.queryAllByPlaceholderText(/Ej\.|Almuerzo|Descripción/i);
      const amtInputs = screen.queryAllByPlaceholderText(/Ej\. 25000|Monto/i);
      if (descInputs.length > 0) fireEvent.change(descInputs[0], { target: { value: 'Taxi QA' } });
      if (amtInputs.length > 0) fireEvent.change(amtInputs[0], { target: { value: '25000' } });
      const saveTxBtns = screen.queryAllByRole('button', { name: /Guardar movimiento|Guardar/i });
      if (saveTxBtns.length > 0) fireEvent.click(saveTxBtns[0]);
      const cModal2 = screen.queryAllByRole('button', { name: /Cancelar/i });
      if (cModal2.length > 0) fireEvent.click(cModal2[0]);

      const editTxBtns = screen.queryAllByRole('button', { name: /Editar Mercado QA/i });
      if (editTxBtns.length > 0) {
        fireEvent.click(editTxBtns[0]);
        fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
      }

      const newGoalBtn = screen.getAllByRole('button', { name: /Crear meta/i })[0];
      fireEvent.click(newGoalBtn);
      fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));

      const contributeBtns = screen.queryAllByRole('button', { name: /Aportar/i });
      if (contributeBtns.length > 0) {
        fireEvent.click(contributeBtns[0]);
        const c2 = screen.queryAllByRole('button', { name: /Cancelar|Cerrar/i });
        if (c2.length > 0) fireEvent.click(c2[c2.length - 1]);
      }

      // Exercise Header notifications & profile menu
      fireEvent.click(screen.getByRole('button', { name: /Notificaciones/i }));
      fireEvent.click(screen.getByRole('button', { name: /QA User/i }));
      fireEvent.click(screen.getByRole('button', { name: /Perfil del usuario/i }));

      // Exercise ProfilePage submit
      const saveProfileBtn = screen.queryByRole('button', { name: /Guardar cambios/i });
      if (saveProfileBtn) {
        fireEvent.click(saveProfileBtn);
      }

      // Exercise TransactionsPage type filter + search
      const searchInputs = screen.queryAllByPlaceholderText(/Buscar/i);
      if (searchInputs.length > 0) {
        fireEvent.change(searchInputs[0], { target: { value: 'Mercado' } });
      }
      const typeSelects = screen.queryAllByDisplayValue(/Todos los tipos/i);
      if (typeSelects.length > 0) {
        fireEvent.change(typeSelects[0], { target: { value: 'EXPENSE' } });
      }
      const mobilePeriod = screen.queryByLabelText('Periodo móvil');
      if (mobilePeriod) {
        fireEvent.change(mobilePeriod, { target: { value: 'THIS_MONTH' } });
      }
      for (const label of ['Este mes', 'Mes anterior', 'Últimos 3 meses', 'Últimos 6 meses', 'Este año']) {
        const btn = screen.queryByRole('button', { name: label });
        if (btn) fireEvent.click(btn);
      }

      // Exercise TransactionsPage clear filters + date inputs
      const clearBtn = screen.queryByRole('button', { name: /Limpiar/i });
      if (clearBtn) fireEvent.click(clearBtn);

      // Exercise SavingGoalsPage edit/delete goal modal open/close
      const editGoalBtns = screen.queryAllByRole('button', { name: /Editar meta/i });
      if (editGoalBtns.length > 0) {
        fireEvent.click(editGoalBtns[0]);
        const c = screen.queryByRole('button', { name: /Cancelar/i });
        if (c) fireEvent.click(c);
      }
      const delGoalBtns = screen.queryAllByRole('button', { name: /Eliminar meta/i });
      if (delGoalBtns.length > 0) {
        fireEvent.click(delGoalBtns[0]);
        const c = screen.queryByRole('button', { name: /Cancelar/i });
        if (c) fireEvent.click(c);
      }

      // Exercise ProfilePage inputs + submit
      const univInput = screen.queryByDisplayValue('UNAL');
      if (univInput) fireEvent.change(univInput, { target: { value: 'UdeA' } });
      const nameInputs = screen.queryAllByLabelText(/Nombre completo/i);
      if (nameInputs.length > 0) {
        fireEvent.change(nameInputs[0], { target: { value: 'QA User Editado' } });
        const saveProfileBtn = screen.queryByRole('button', { name: /Guardar cambios/i });
        if (saveProfileBtn) fireEvent.click(saveProfileBtn);
      }

      // Exercise TransactionsPage delete modal
      const delTxBtn = screen.queryByRole('button', { name: /Eliminar Mercado QA/i });
      if (delTxBtn) {
        fireEvent.click(delTxBtn);
        const confirmDelTx = screen.queryByRole('button', { name: /^Eliminar$/i });
        if (confirmDelTx) fireEvent.click(confirmDelTx);
      }

      // Exercise Header logout
      fireEvent.click(screen.getByRole('button', { name: /QA User/i }));
      const logoutBtn = screen.queryByRole('button', { name: /Cerrar sesión/i });
      if (logoutBtn) fireEvent.click(logoutBtn);
    } finally {
      authTokenStore.clearToken();
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('covers LoginPage and RegisterPage client-side validation branches', async () => {
    render(
      <MemoryRouter>
        <FinanzProvider>
          <LoginPage />
          <RegisterPage />
        </FinanzProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }));
    fireEvent.click(screen.getByRole('button', { name: /Crear cuenta/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/obligatorio|inválido|caracteres/i).length).toBeGreaterThan(0);
    });
  });

  it('covers TransactionsPage CRUD, filters and pagination callbacks in isolation', async () => {
    const originalAdapter = apiClient.defaults.adapter;
    const txs = [
      {
        id: 501,
        type: 'EXPENSE',
        amount: 80000,
        description: 'Almuerzo QA',
        transactionDate: '2026-12-03',
        categoryId: 1,
        categoryName: 'Alimentación',
        categoryColor: '#F59E0B',
      },
    ];
    try {
      authTokenStore.setToken('eyJhbGciOiJIUzUxMiJ9.eyJzdWIiOiJxYUBmaW5hbnouYXBwIn0.c2lnbmF0dXJl');
      apiClient.defaults.adapter = async (config) => {
        const url = config.url || '';
        const method = (config.method || 'get').toUpperCase();
        if (url.endsWith('/auth/me')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { id: 1, fullName: 'QA User', email: 'qa@finanz.app', role: 'USER', currency: 'COP' } };
        }
        if (url.includes('/categories')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: [{ id: 1, name: 'Alimentación', type: 'EXPENSE', color: '#F59E0B', icon: 'utensils', isDefault: true }],
          };
        }
        if (url.includes('/transactions/') && method === 'PUT') {
          txs[0] = { ...txs[0], description: 'Almuerzo Editado QA' };
          return { status: 200, statusText: 'OK', headers: {}, config, data: txs[0] };
        }
        if (url.includes('/transactions/') && method === 'DELETE') {
          txs.length = 0;
          return { status: 204, statusText: 'No Content', headers: {}, config, data: undefined };
        }
        if (url.includes('/transactions') && method === 'POST') {
          const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
          const created = { id: 502, ...payload, categoryName: 'Alimentación', categoryColor: '#F59E0B' };
          txs.push(created);
          return { status: 201, statusText: 'Created', headers: {}, config, data: created };
        }
        if (url.includes('/transactions')) {
          return { status: 200, statusText: 'OK', headers: {}, config, data: { content: [...txs], page: 0, size: 6, totalElements: txs.length, totalPages: 2, last: false } };
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: [] };
      };

      render(
        <MemoryRouter>
          <FinanzProvider>
            <TransactionsPage />
          </FinanzProvider>
        </MemoryRouter>
      );

      await waitFor(() => expect(screen.getByText('Almuerzo QA')).toBeInTheDocument());

      // Edit transaction
      fireEvent.click(screen.getByRole('button', { name: 'Editar Almuerzo QA' }));
      const descInput = screen.getByDisplayValue('Almuerzo QA');
      fireEvent.change(descInput, { target: { value: 'Almuerzo Editado QA' } });
      fireEvent.click(screen.getByRole('button', { name: /Guardar|Actualizar/i }));
      await waitFor(() => expect(screen.getByText('Almuerzo Editado QA')).toBeInTheDocument());

      // Filters
      const periodFilter = screen.queryByLabelText('Filtrar por periodo');
      if (periodFilter) fireEvent.change(periodFilter, { target: { value: 'THIS_MONTH' } });
      const typeFilter = screen.queryByLabelText('Filtrar por tipo');
      if (typeFilter) fireEvent.change(typeFilter, { target: { value: 'EXPENSE' } });
      const catFilter = screen.queryByLabelText('Filtrar por categoría');
      if (catFilter) fireEvent.change(catFilter, { target: { value: '1' } });
      const searchFilter = screen.getByPlaceholderText(/Buscar descripción/i);
      fireEvent.change(searchFilter, { target: { value: 'Almuerzo' } });
      const clearFiltersBtn = screen.queryByRole('button', { name: /Limpiar/i });
      if (clearFiltersBtn) fireEvent.click(clearFiltersBtn);

      // Pagination next
      const nextBtn = screen.queryByRole('button', { name: /Siguiente/i });
      if (nextBtn) fireEvent.click(nextBtn);

      // Delete transaction
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar Almuerzo Editado QA' }));
      const delBtns = screen.getAllByRole('button', { name: /Eliminar/i });
      fireEvent.click(delBtns[delBtns.length - 1]);
      await waitFor(() => expect(screen.queryByText('Almuerzo Editado QA')).not.toBeInTheDocument());
    } finally {
      authTokenStore.clearToken();
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});
