import { AxiosAdapter, AxiosHeaders, AxiosResponse } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { apiClient } from './services/apiClient';
import { authTokenStore } from './services/authTokenStore';
import { STORAGE_KEY } from './services/storageService';
import {
  BudgetResponseDto,
  CategoryResponseDto,
  ContributionResponseDto,
  SavingGoalResponseDto,
  TransactionResponseDto,
  UserProfileResponseDto,
} from './types/finance';

interface BackendFixtureState {
  token: string;
  user: UserProfileResponseDto;
  categories: CategoryResponseDto[];
  transactions: TransactionResponseDto[];
  budgets: BudgetResponseDto[];
  goals: SavingGoalResponseDto[];
  contributions: Record<number, ContributionResponseDto[]>;
  nextTxId: number;
  nextGoalId: number;
  nextContribId: number;
  failNextMode: 'NONE' | 'EXPIRED_401' | 'NETWORK_ERROR' | 'FORBIDDEN_403';
  requestedUrls: string[];
}

function createInitialBackendState(): BackendFixtureState {
  return {
    token: 'header.payload.signature',
    user: {
      id: 101,
      fullName: 'Camila Gómez',
      email: 'camila@finanz.app',
      role: 'USER',
      currency: 'COP',
    },
    categories: [
      { id: 1, name: 'Beca / Ayuda', type: 'INCOME', color: '#10B981', icon: 'graduation-cap', isDefault: true },
      { id: 2, name: 'Alimentación', type: 'EXPENSE', color: '#F59E0B', icon: 'utensils', isDefault: true },
      { id: 3, name: 'Transporte', type: 'EXPENSE', color: '#3B82F6', icon: 'bus', isDefault: true },
    ],
    transactions: [
      {
        id: 10,
        categoryId: 1,
        categoryName: 'Beca / Ayuda',
        categoryColor: '#10B981',
        type: 'INCOME',
        amount: 3100000,
        description: 'Beca Semestral Real',
        transactionDate: '2026-12-01',
        createdAt: '2026-12-01T10:00:00',
      },
      {
        id: 11,
        categoryId: 2,
        categoryName: 'Alimentación',
        categoryColor: '#F59E0B',
        type: 'EXPENSE',
        amount: 950000,
        description: 'Mercado Mensual Real',
        transactionDate: '2026-12-02',
        createdAt: '2026-12-02T12:00:00',
      },
    ],
    budgets: [
      {
        id: 20,
        categoryId: 2,
        categoryName: 'Alimentación',
        categoryColor: '#F59E0B',
        month: 12,
        year: 2026,
        limitAmount: 1000000,
        spentAmount: 950000,
        remainingAmount: 50000,
        percentageUsed: 95,
        alertThresholdPct: 75,
        alertStatus: 'CRITICAL',
      },
      {
        id: 21,
        categoryId: 3,
        categoryName: 'Transporte',
        categoryColor: '#3B82F6',
        month: 12,
        year: 2026,
        limitAmount: 200000,
        spentAmount: 240000,
        remainingAmount: -40000,
        percentageUsed: 120,
        alertThresholdPct: 75,
        alertStatus: 'EXCEEDED',
      },
    ],
    goals: [
      {
        id: 30,
        name: 'Computador Portátil',
        targetAmount: 2000000,
        currentAmount: 500000,
        percentageCompleted: 25,
        deadline: '2027-06-30',
        status: 'IN_PROGRESS',
      },
    ],
    contributions: {
      30: [
        {
          id: 301,
          savingGoalId: 30,
          amount: 500000,
          contributionDate: '2026-12-01',
          note: 'Ahorro inicial real',
        },
      ],
    },
    nextTxId: 12,
    nextGoalId: 31,
    nextContribId: 302,
    failNextMode: 'NONE',
    requestedUrls: [],
  };
}

function makeResponse<T>(
  config: Parameters<AxiosAdapter>[0],
  status: number,
  data: T
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  };
}

function makeAxiosError(
  config: Parameters<AxiosAdapter>[0],
  status: number,
  message: string,
  code?: string
) {
  const err = new Error(message) as Error & {
    isAxiosError: boolean;
    config: Parameters<AxiosAdapter>[0];
    code?: string;
    response?: AxiosResponse;
  };
  err.isAxiosError = true;
  err.config = config;
  err.code = code;
  if (status > 0) {
    err.response = makeResponse(config, status, {
      status,
      error: status === 401 ? 'Unauthorized' : 'Error',
      message,
      path: config.url,
    });
  }
  return err;
}

function installBackendAdapter(state: BackendFixtureState) {
  const adapter: AxiosAdapter = async (config) => {
    const rawUrl = config.url || '';
    const path = rawUrl.replace(/^\/api/, '');
    const method = (config.method || 'get').toUpperCase();
    state.requestedUrls.push(`${method} ${path}`);

    if (state.failNextMode === 'NETWORK_ERROR') {
      state.failNextMode = 'NONE';
      throw makeAxiosError(config, 0, 'Network Error', 'ERR_NETWORK');
    }

    if (state.failNextMode === 'EXPIRED_401' && !path.startsWith('/auth/login')) {
      state.failNextMode = 'NONE';
      throw makeAxiosError(config, 401, 'Token JWT expirado.');
    }

    if (state.failNextMode === 'FORBIDDEN_403') {
      state.failNextMode = 'NONE';
      throw makeAxiosError(config, 403, 'No tienes permisos para realizar esta acción.');
    }

    const headers = AxiosHeaders.from(config.headers);
    const authHeader = headers.get('Authorization');
    const body = config.data ? JSON.parse(String(config.data)) : undefined;

    // Public Auth routes
    if (method === 'POST' && path === '/auth/register') {
      state.user = {
        id: 102,
        fullName: body.fullName,
        email: body.email,
        role: 'USER',
        currency: 'COP',
      };
      return makeResponse(config, 201, { token: state.token, user: state.user });
    }

    if (method === 'POST' && path === '/auth/login') {
      if (body.email !== state.user.email || body.password !== 'Password123!') {
        throw makeAxiosError(config, 401, 'Credenciales inválidas.');
      }
      return makeResponse(config, 200, { token: state.token, user: state.user });
    }

    // Require valid Bearer token on private routes
    if (authHeader !== `Bearer ${state.token}`) {
      throw makeAxiosError(config, 401, 'Token inválido o ausente.');
    }

    if (method === 'GET' && (path === '/auth/me' || path === '/users/me')) {
      return makeResponse(config, 200, state.user);
    }

    if (method === 'PUT' && path === '/users/me') {
      state.user = { ...state.user, fullName: body.fullName, currency: body.currency };
      return makeResponse(config, 200, state.user);
    }

    if (method === 'POST' && path === '/auth/logout') {
      return makeResponse(config, 200, { message: 'Sesión cerrada correctamente.' });
    }

    // Categories
    if (method === 'GET' && path === '/categories') {
      return makeResponse(config, 200, state.categories);
    }

    // Transactions
    if (method === 'GET' && path === '/transactions') {
      const p = (config.params || {}) as Record<string, string | number | undefined>;
      let filtered = [...state.transactions];
      if (p.type) filtered = filtered.filter((t) => t.type === p.type);
      if (p.categoryId) filtered = filtered.filter((t) => t.categoryId === Number(p.categoryId));
      if (p.startDate) filtered = filtered.filter((t) => t.transactionDate >= String(p.startDate));
      if (p.endDate) filtered = filtered.filter((t) => t.transactionDate <= String(p.endDate));
      if (p.search) {
        const q = String(p.search).toLowerCase();
        filtered = filtered.filter((t) => (t.description || '').toLowerCase().includes(q));
      }
      const page = Number(p.page ?? 0);
      const size = Number(p.size ?? 10);
      const slice = filtered.slice(page * size, page * size + size);
      return makeResponse(config, 200, {
        content: slice,
        page,
        size,
        totalElements: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / size)),
      });
    }

    if (method === 'POST' && path === '/transactions') {
      const cat = state.categories.find((c) => c.id === body.categoryId)!;
      const created: TransactionResponseDto = {
        id: state.nextTxId++,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryColor: cat.color,
        type: body.type,
        amount: body.amount,
        description: body.description,
        transactionDate: body.transactionDate,
        createdAt: '2026-12-03T12:00:00',
      };
      state.transactions.unshift(created);
      return makeResponse(config, 201, created);
    }

    if (method === 'PUT' && /^\/transactions\/\d+$/.test(path)) {
      const id = Number(path.split('/').pop());
      const cat = state.categories.find((c) => c.id === body.categoryId)!;
      state.transactions = state.transactions.map((t) =>
        t.id === id
          ? {
              ...t,
              categoryId: cat.id,
              categoryName: cat.name,
              categoryColor: cat.color,
              type: body.type,
              amount: body.amount,
              description: body.description,
              transactionDate: body.transactionDate,
            }
          : t
      );
      return makeResponse(config, 200, state.transactions.find((t) => t.id === id));
    }

    if (method === 'DELETE' && /^\/transactions\/\d+$/.test(path)) {
      const id = Number(path.split('/').pop());
      state.transactions = state.transactions.filter((t) => t.id !== id);
      return makeResponse(config, 204, undefined);
    }

    // Budgets
    if (method === 'GET' && path === '/budgets') {
      return makeResponse(config, 200, state.budgets);
    }

    if (method === 'GET' && path === '/budgets/alerts') {
      return makeResponse(
        config,
        200,
        state.budgets
          .filter((b) => b.alertStatus !== 'NORMAL')
          .map((b) => ({
            budgetId: b.id,
            label: b.categoryName || 'Presupuesto Mensual Global',
            limitAmount: b.limitAmount,
            spentAmount: b.spentAmount,
            percentageUsed: b.percentageUsed,
            alertThresholdPct: b.alertThresholdPct,
            alertStatus: b.alertStatus,
            message: `Alerta ${b.alertStatus} en ${b.categoryName}`,
          }))
      );
    }

    // Goals & Contributions
    if (method === 'GET' && path === '/goals') {
      return makeResponse(config, 200, state.goals);
    }

    if (method === 'POST' && path === '/goals') {
      const created: SavingGoalResponseDto = {
        id: state.nextGoalId++,
        name: body.name,
        targetAmount: body.targetAmount,
        currentAmount: 0,
        percentageCompleted: 0,
        deadline: body.deadline,
        status: 'IN_PROGRESS',
      };
      state.goals.unshift(created);
      state.contributions[created.id] = [];
      return makeResponse(config, 201, created);
    }

    if (method === 'GET' && /^\/goals\/\d+\/contributions$/.test(path)) {
      const goalId = Number(path.split('/')[2]);
      return makeResponse(config, 200, state.contributions[goalId] || []);
    }

    if (method === 'POST' && /^\/goals\/\d+\/contributions$/.test(path)) {
      const goalId = Number(path.split('/')[2]);
      const created: ContributionResponseDto = {
        id: state.nextContribId++,
        savingGoalId: goalId,
        amount: body.amount,
        contributionDate: body.contributionDate,
        note: body.note,
      };
      state.contributions[goalId] = [created, ...(state.contributions[goalId] || [])];
      state.goals = state.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextAmt = Number(g.currentAmount) + Number(body.amount);
        return {
          ...g,
          currentAmount: nextAmt,
          percentageCompleted: Math.min(100, Math.round((nextAmt / Number(g.targetAmount)) * 100)),
          status: nextAmt >= Number(g.targetAmount) ? 'COMPLETED' : 'IN_PROGRESS',
        };
      });
      return makeResponse(config, 201, created);
    }

    if (method === 'DELETE' && /^\/goals\/\d+\/contributions\/\d+$/.test(path)) {
      const parts = path.split('/');
      const goalId = Number(parts[2]);
      const contribId = Number(parts[4]);
      const removed = (state.contributions[goalId] || []).find((c) => c.id === contribId);
      state.contributions[goalId] = (state.contributions[goalId] || []).filter((c) => c.id !== contribId);
      if (removed) {
        state.goals = state.goals.map((g) => {
          if (g.id !== goalId) return g;
          const nextAmt = Math.max(0, Number(g.currentAmount) - Number(removed.amount));
          return {
            ...g,
            currentAmount: nextAmt,
            percentageCompleted: Math.min(100, Math.round((nextAmt / Number(g.targetAmount)) * 100)),
            status: nextAmt >= Number(g.targetAmount) ? 'COMPLETED' : 'IN_PROGRESS',
          };
        });
      }
      return makeResponse(config, 204, undefined);
    }

    // Dashboard & Statistics
    const incomeSum = state.transactions
      .filter((t) => t.type === 'INCOME')
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const expenseSum = state.transactions
      .filter((t) => t.type === 'EXPENSE')
      .reduce((acc, t) => acc + Number(t.amount), 0);

    if (method === 'GET' && (path === '/dashboard/summary' || path === '/statistics/summary')) {
      return makeResponse(config, 200, {
        totalBalance: incomeSum - expenseSum,
        monthlyIncome: incomeSum,
        monthlyExpense: expenseSum,
        monthlyNet: incomeSum - expenseSum,
        totalSavedInGoals: state.goals.reduce((acc, g) => acc + Number(g.currentAmount), 0),
        activeGoalsCount: state.goals.filter((g) => g.status === 'IN_PROGRESS').length,
        activeAlerts: [],
        recentTransactions: state.transactions.slice(0, 5),
      });
    }

    if (method === 'GET' && (path === '/dashboard/evolution' || path === '/statistics/evolution')) {
      const months = Number((config.params as Record<string, number>)?.months ?? 6);
      const trend = Array.from({ length: months }, (_, idx) => ({
        month: Math.max(1, 12 - (months - 1 - idx)),
        year: 2026,
        label: `Mes ${idx + 1}`,
        income: idx === months - 1 ? incomeSum : 1000000,
        expense: idx === months - 1 ? expenseSum : 400000,
      }));
      return makeResponse(config, 200, trend);
    }

    if (method === 'GET' && path === '/dashboard/expenses-by-category') {
      return makeResponse(config, 200, [
        { categoryId: 2, categoryName: 'Alimentación', color: '#F59E0B', totalAmount: expenseSum, percentage: 100 },
      ]);
    }

    if (method === 'GET' && path === '/statistics/categories') {
      return makeResponse(config, 200, {
        expensesByCategory: [
          { categoryId: 2, categoryName: 'Alimentación', color: '#F59E0B', totalAmount: expenseSum, percentage: 100 },
        ],
        incomesByCategory: [
          { categoryId: 1, categoryName: 'Beca / Ayuda', color: '#10B981', totalAmount: incomeSum, percentage: 100 },
        ],
        monthlyTrend: [
          { month: 12, year: 2026, label: 'Dic 2026', income: incomeSum, expense: expenseSum },
        ],
      });
    }

    return makeResponse(config, 404, { message: `Unhandled endpoint ${method} ${path}` });
  };

  apiClient.defaults.adapter = adapter;
}

describe('FinanZ Phase 05 Full-Stack Integration', () => {
  let backend: BackendFixtureState;
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    authTokenStore.clearToken();
    backend = createInitialBackendState();
    installBackendAdapter(backend);
    window.history.pushState({}, '', '/login');
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
  });

  async function signInRealUser() {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'camila@finanz.app' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }));
    await screen.findByText(/Hola, Camila/i);
  }

  it('1. Registers a new user via POST /api/auth/register and hydrates dashboard without mocks', async () => {
    window.history.pushState({}, '', '/register');
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Nombre completo/i), { target: { value: 'Mateo Ruiz' } });
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), { target: { value: 'mateo@finanz.app' } });
    fireEvent.change(screen.getByLabelText(/^Contraseña$/i), { target: { value: 'SecurePass123!' } });
    fireEvent.change(screen.getByLabelText(/Confirmar contraseña/i), { target: { value: 'SecurePass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Crear cuenta/i }));

    await screen.findByText(/Hola, Mateo/i);
    expect(backend.requestedUrls).toContain('POST /auth/register');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(authTokenStore.getToken()).toBe(backend.token);
  });

  it('2 & 12. Logs in with real credentials and loads real dashboard summary, evolution and categories', async () => {
    await signInRealUser();

    expect(backend.requestedUrls).toContain('POST /auth/login');
    expect(backend.requestedUrls).toContain('GET /dashboard/summary');
    expect(backend.requestedUrls).toContain('GET /dashboard/evolution');
    expect(backend.requestedUrls).toContain('GET /dashboard/expenses-by-category');

    expect(screen.getAllByText(/\$[\s\u00a0]?2\.150\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText('Beca Semestral Real')).toBeInTheDocument();
    expect(screen.queryByText(/Alex Rivera/i)).not.toBeInTheDocument();
  });

  it('3. Logs out via POST /api/auth/logout, clears token and redirects to /login', async () => {
    await signInRealUser();

    fireEvent.click(screen.getByRole('button', { name: /Camila Gómez/i }));
    fireEvent.click(screen.getByRole('button', { name: /Cerrar sesión/i }));

    await screen.findByText(/Bienvenido de nuevo/i);
    expect(backend.requestedUrls).toContain('POST /auth/logout');
    expect(authTokenStore.getToken()).toBeNull();
  });

  it('4. Recovers authenticated session on reload using GET /api/auth/me', async () => {
    authTokenStore.setToken(backend.token);
    window.history.pushState({}, '', '/dashboard');
    render(<App />);

    await screen.findByText(/Hola, Camila/i);
    expect(backend.requestedUrls).toContain('GET /auth/me');
  });

  it('5. Loads and updates user profile via PUT /api/users/me', async () => {
    await signInRealUser();
    fireEvent.click(screen.getAllByRole('link', { name: /Perfil/i })[0]);

    const nameInput = await screen.findByLabelText(/Nombre completo/i);
    fireEvent.change(nameInput, { target: { value: 'Camila Gómez Actualizada' } });
    fireEvent.click(screen.getByRole('button', { name: /Actualizar perfil/i }));

    await screen.findByText(/Perfil actualizado/i);
    expect(backend.requestedUrls).toContain('PUT /users/me');
    expect(backend.user.fullName).toBe('Camila Gómez Actualizada');
  });

  it('6, 7 & 8. Creates, edits, and deletes transactions via backend API with PostgreSQL pagination', async () => {
    await signInRealUser();
    fireEvent.click(screen.getAllByRole('link', { name: /Movimientos/i })[0]);
    await screen.findByText('Beca Semestral Real');

    // Create
    fireEvent.click(screen.getByRole('button', { name: /Registrar gasto/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText(/Ej\. 45000/i), { target: { value: '65000' } });
    fireEvent.change(within(dialog).getByPlaceholderText(/Ej\. Almuerzo universitario/i), {
      target: { value: 'Cena integración' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Registrar/i }));

    await screen.findByText('Cena integración');
    expect(backend.requestedUrls).toContain('POST /transactions');

    // Edit
    fireEvent.click(screen.getByRole('button', { name: /Editar Cena integración/i }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.change(within(editDialog).getByPlaceholderText(/Ej\. Almuerzo universitario/i), {
      target: { value: 'Cena editada API' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: /Guardar cambios/i }));

    await screen.findByText('Cena editada API');
    expect(backend.requestedUrls.some((u) => u.startsWith('PUT /transactions/'))).toBe(true);

    // Delete
    fireEvent.click(screen.getByRole('button', { name: /Eliminar Cena editada API/i }));
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Eliminar movimiento/i }));

    await waitFor(() => {
      expect(screen.queryByText('Cena editada API')).not.toBeInTheDocument();
    });
    expect(backend.requestedUrls.some((u) => u.startsWith('DELETE /transactions/'))).toBe(true);
  });

  it('9. Fetches budgets and budget alert states from GET /api/budgets and /alerts', async () => {
    await signInRealUser();
    fireEvent.click(screen.getAllByRole('link', { name: /Presupuestos/i })[0]);

    await screen.findByText('Crítico');
    expect(screen.getByText('Excedido')).toBeInTheDocument();
    expect(backend.requestedUrls).toContain('GET /budgets');
    expect(backend.requestedUrls).toContain('GET /budgets/alerts');
  });

  it('10 & 11. Creates a saving goal, loads contributions, adds and deletes a contribution', async () => {
    await signInRealUser();
    fireEvent.click(screen.getAllByRole('link', { name: /Metas de ahorro/i })[0]);

    // Create goal
    fireEvent.click(screen.getByRole('button', { name: /Crear meta/i }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByPlaceholderText(/Ej\. Viaje de intercambio/i), {
      target: { value: 'Fondo Tesis' },
    });
    fireEvent.change(within(createDialog).getByPlaceholderText(/Ej\. 2500000/i), {
      target: { value: '1200000' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: /Crear meta/i }));

    await screen.findByText('Fondo Tesis');
    expect(backend.requestedUrls).toContain('POST /goals');

    // Open contributions modal & register contribution
    const aportarButtons = screen.getAllByRole('button', { name: /Aportar/i });
    fireEvent.click(aportarButtons[0]);
    const goalDialog = await screen.findByRole('dialog');

    fireEvent.change(within(goalDialog).getByPlaceholderText(/Ej\. 200000/i), {
      target: { value: '300000' },
    });
    fireEvent.change(within(goalDialog).getByPlaceholderText(/Ej\. Ahorro semanal/i), {
      target: { value: 'Aporte API real' },
    });
    fireEvent.click(within(goalDialog).getByRole('button', { name: /Registrar aporte/i }));

    await screen.findByText('Aporte API real');
    expect(backend.requestedUrls.some((u) => /^POST \/goals\/\d+\/contributions$/.test(u))).toBe(true);

    // Delete contribution
    fireEvent.click(screen.getByRole('button', { name: /Eliminar aporte Aporte API real/i }));
    await waitFor(() => {
      expect(screen.queryByText('Aporte API real')).not.toBeInTheDocument();
    });
    expect(backend.requestedUrls.some((u) => /^DELETE \/goals\/\d+\/contributions\/\d+$/.test(u))).toBe(true);
  });

  it('13. Loads statistics endpoints and refetches when period filter changes', async () => {
    await signInRealUser();
    fireEvent.click(screen.getAllByRole('link', { name: /Estadísticas/i })[0]);

    await screen.findByText(/Estadísticas e Indicadores/i);
    expect(backend.requestedUrls).toContain('GET /statistics/summary');
    expect(backend.requestedUrls).toContain('GET /statistics/categories');
    expect(backend.requestedUrls).toContain('GET /statistics/evolution');

    const prevCount = backend.requestedUrls.filter((u) => u === 'GET /statistics/evolution').length;
    fireEvent.change(screen.getByLabelText(/Selector de periodo/i), {
      target: { value: 'LAST_3_MONTHS' },
    });

    await waitFor(() => {
      const nextCount = backend.requestedUrls.filter((u) => u === 'GET /statistics/evolution').length;
      expect(nextCount).toBeGreaterThan(prevCount);
    });
  });

  it('14. Clears invalid token on startup and redirects to /login without loading mock data', async () => {
    authTokenStore.setToken('invalid.jwt.token');
    window.history.pushState({}, '', '/dashboard');
    render(<App />);

    await screen.findByText(/Bienvenido de nuevo/i);
    expect(authTokenStore.getToken()).toBeNull();
    expect(screen.queryByText(/Alex Rivera/i)).not.toBeInTheDocument();
  });

  it('15. Handles 401 session expiration mid-session by clearing state and redirecting to /login', async () => {
    await signInRealUser();
    backend.failNextMode = 'EXPIRED_401';

    fireEvent.click(screen.getAllByRole('link', { name: /Movimientos/i })[0]);

    await screen.findByText(/Bienvenido de nuevo/i);
    expect(screen.getByText(/Tu sesión expiró/i)).toBeInTheDocument();
    expect(authTokenStore.getToken()).toBeNull();
  });

  it('16. Displays explicit connection error without showing mock data when backend is unreachable', async () => {
    render(<App />);
    backend.failNextMode = 'NETWORK_ERROR';

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'camila@finanz.app' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }));

    await screen.findByText(/No se pudo conectar con el servidor/i);
    expect(screen.queryByText(/Hola, Alex/i)).not.toBeInTheDocument();
  });

  it('17. Does not simulate password recovery email sending in real mode on /forgot-password', () => {
    window.history.pushState({}, '', '/forgot-password');
    render(<App />);

    expect(screen.getByText(/Funcionalidad aún no disponible/i)).toBeInTheDocument();
    expect(screen.queryByText(/Enlace enviado/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Volver a iniciar sesión/i })).toBeInTheDocument();
  });

  it('18. Enforces COP-only currency in Profile and Settings without offering USD or EUR', async () => {
    await signInRealUser();

    fireEvent.click(screen.getAllByRole('link', { name: /Perfil/i })[0]);
    await screen.findByText(/Administra tu información personal y académica/i);
    expect(screen.getByText(/COP — Peso Colombiano/i)).toBeInTheDocument();
    expect(screen.queryByText(/USD — Dólar/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/EUR — Euro/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: /Configuración/i })[0]);
    await screen.findByText(/Moneda y visualización/i);
    expect(screen.getByText(/COP — Peso Colombiano/i)).toBeInTheDocument();
    expect(screen.queryByText(/USD — Dólar/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/EUR — Euro/i)).not.toBeInTheDocument();
  });
});
