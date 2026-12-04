import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getApiErrorMessage, isApiClientError, registerUnauthorizedHandler } from '../services/apiClient';
import {
  authApi,
  budgetApi,
  categoryApi,
  dashboardApi,
  goalApi,
  statisticsApi,
  transactionApi,
  userApi,
} from '../services/apiService';
import { authTokenStore } from '../services/authTokenStore';
import { financeService } from '../services/financeService';
import { computeAvatarInitials, mapPeriodToApiParams } from '../services/mappers';
import {
  DEFAULT_USER_PREFERENCES,
  STORAGE_VERSION,
  storageService,
} from '../services/storageService';
import {
  ActionResult,
  AppNotification,
  Budget,
  BudgetAlertItem,
  BudgetAlertStatus,
  BudgetWithUsage,
  Category,
  CategoryDistributionPoint,
  CurrencyCode,
  DashboardSummaryData,
  GoalContribution,
  MonthlyTrendPoint,
  PaginatedTransactionsResult,
  PeriodFilterKey,
  SavingGoal,
  Transaction,
  TransactionFilters,
  TransactionType,
  UserPreferences,
  UserProfile,
} from '../types/finance';
import { BUDGET_THRESHOLDS } from '../utils/budgetThresholds';
import { calculateMoneyPercentage, subtractMoney, sumMoney } from '../utils/money';
import { formatYearMonthKey } from '../utils/period';

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

const EMPTY_USER: UserProfile = {
  id: 0,
  fullName: '',
  email: '',
  role: 'USER',
  currency: 'COP',
  university: '',
  avatarInitials: 'FZ',
};

const EMPTY_TX_PAGE: PaginatedTransactionsResult = {
  content: [],
  page: 0,
  size: 6,
  totalElements: 0,
  totalPages: 1,
};

interface TransactionInput {
  categoryId: number;
  type: TransactionType;
  amount: number;
  description: string;
  transactionDate: string;
}

interface CategoryInput {
  name: string;
  type: TransactionType;
  color: string;
  icon?: string;
}

interface BudgetInput {
  categoryId: number | null;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholdPct: number;
}

interface SavingGoalInput {
  name: string;
  targetAmount: number;
  deadline: string | null;
}

interface ContributionInput {
  amount: number;
  contributionDate: string;
  note: string;
}

interface UserUpdateInput {
  fullName?: string;
  currency?: CurrencyCode;
  university?: string;
}

interface FinanzContextValue {
  isDemoMode: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;

  login: (email: string, password: string) => Promise<ActionResult>;
  register: (fullName: string, email: string, password: string) => Promise<ActionResult>;
  logout: () => Promise<void>;
  loginDemo: (email?: string) => void;
  registerDemo: (fullName: string, email: string) => void;
  logoutDemo: () => void;

  user: UserProfile;
  updateUser: (patch: UserUpdateInput) => Promise<ActionResult>;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;

  selectedPeriod: PeriodFilterKey;
  setSelectedPeriod: (period: PeriodFilterKey) => void;

  categories: Category[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  refreshCategories: () => Promise<void>;
  addCategory: (input: CategoryInput) => Promise<ActionResult>;
  updateCategory: (id: number, input: CategoryInput) => Promise<ActionResult>;
  deleteCategory: (id: number) => Promise<ActionResult>;

  transactions: Transaction[];
  transactionsPage: PaginatedTransactionsResult;
  transactionsFilters: TransactionFilters;
  transactionsLoading: boolean;
  transactionsError: string | null;
  fetchTransactions: (filters?: TransactionFilters) => Promise<void>;
  addTransaction: (input: TransactionInput) => Promise<ActionResult>;
  updateTransaction: (id: number, input: TransactionInput) => Promise<ActionResult>;
  deleteTransaction: (id: number) => Promise<ActionResult>;

  budgets: BudgetWithUsage[];
  budgetAlerts: BudgetAlertItem[];
  budgetsLoading: boolean;
  budgetsError: string | null;
  refreshBudgets: (month?: number, year?: number) => Promise<void>;
  addBudget: (input: BudgetInput) => Promise<ActionResult>;
  updateBudget: (id: number, input: BudgetInput) => Promise<ActionResult>;
  deleteBudget: (id: number) => Promise<ActionResult>;

  savingGoals: SavingGoal[];
  goalsLoading: boolean;
  goalsError: string | null;
  refreshGoals: () => Promise<void>;
  loadGoalContributions: (goalId: number) => Promise<GoalContribution[]>;
  addSavingGoal: (input: SavingGoalInput) => Promise<ActionResult>;
  updateSavingGoal: (id: number, input: SavingGoalInput) => Promise<ActionResult>;
  deleteSavingGoal: (id: number) => Promise<ActionResult>;
  addGoalContribution: (goalId: number, input: ContributionInput) => Promise<ActionResult>;
  deleteGoalContribution: (goalId: number, contributionId: number) => Promise<ActionResult>;

  dashboardSummary: DashboardSummaryData | null;
  dashboardEvolution: MonthlyTrendPoint[];
  dashboardExpensesByCategory: CategoryDistributionPoint[];
  dashboardLoading: boolean;
  dashboardError: string | null;
  refreshDashboard: (period?: PeriodFilterKey) => Promise<void>;

  statisticsSummary: DashboardSummaryData | null;
  statisticsExpensesByCategory: CategoryDistributionPoint[];
  statisticsIncomesByCategory: CategoryDistributionPoint[];
  statisticsEvolution: MonthlyTrendPoint[];
  statisticsLoading: boolean;
  statisticsError: string | null;
  refreshStatistics: (period?: PeriodFilterKey) => Promise<void>;

  notifications: AppNotification[];
  markAllNotificationsRead: () => void;
  restoreDemoData: () => void;
}

const FinanzContext = createContext<FinanzContextValue | null>(null);

export function FinanzProvider({ children }: { children: ReactNode }) {
  const demoInitial = useMemo(
    () => (IS_DEMO_MODE ? financeService.loadState() : null),
    []
  );

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    IS_DEMO_MODE ? Boolean(demoInitial?.isAuthenticated) : false
  );
  const [authLoading, setAuthLoading] = useState<boolean>(() =>
    IS_DEMO_MODE ? false : authTokenStore.hasToken()
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile>(
    IS_DEMO_MODE && demoInitial ? demoInitial.user : EMPTY_USER
  );
  const [preferences, setPreferences] = useState<UserPreferences>(
    IS_DEMO_MODE && demoInitial ? demoInitial.preferences : { ...DEFAULT_USER_PREFERENCES }
  );
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodFilterKey>(
    IS_DEMO_MODE && demoInitial ? demoInitial.selectedPeriod : 'THIS_MONTH'
  );

  // Domain state (real API or explicit demo)
  const [categories, setCategories] = useState<Category[]>(
    IS_DEMO_MODE && demoInitial ? demoInitial.categories : []
  );
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [demoTransactions, setDemoTransactions] = useState<Transaction[]>(
    IS_DEMO_MODE && demoInitial ? demoInitial.transactions : []
  );
  const [transactionsPage, setTransactionsPage] = useState<PaginatedTransactionsResult>(EMPTY_TX_PAGE);
  const [transactionsFilters, setTransactionsFilters] = useState<TransactionFilters>({ page: 0, size: 6 });
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState<string | null>(null);

  const [demoRawBudgets, setDemoRawBudgets] = useState<Budget[]>(
    IS_DEMO_MODE && demoInitial ? demoInitial.budgets : []
  );
  const [apiBudgets, setApiBudgets] = useState<BudgetWithUsage[]>([]);
  const [budgetAlerts, setBudgetAlerts] = useState<BudgetAlertItem[]>([]);
  const [budgetsLoading, setBudgetsLoading] = useState(false);
  const [budgetsError, setBudgetsError] = useState<string | null>(null);

  const [savingGoals, setSavingGoals] = useState<SavingGoal[]>(
    IS_DEMO_MODE && demoInitial ? demoInitial.savingGoals : []
  );
  const [goalsLoading, setGoalsLoading] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);

  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummaryData | null>(null);
  const [dashboardEvolution, setDashboardEvolution] = useState<MonthlyTrendPoint[]>([]);
  const [dashboardExpensesByCategory, setDashboardExpensesByCategory] = useState<CategoryDistributionPoint[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [statisticsSummary, setStatisticsSummary] = useState<DashboardSummaryData | null>(null);
  const [statisticsExpensesByCategory, setStatisticsExpensesByCategory] = useState<CategoryDistributionPoint[]>([]);
  const [statisticsIncomesByCategory, setStatisticsIncomesByCategory] = useState<CategoryDistributionPoint[]>([]);
  const [statisticsEvolution, setStatisticsEvolution] = useState<MonthlyTrendPoint[]>([]);
  const [statisticsLoading, setStatisticsLoading] = useState(false);
  const [statisticsError, setStatisticsError] = useState<string | null>(null);

  const [demoNotifications, setDemoNotifications] = useState<AppNotification[]>(
    IS_DEMO_MODE && demoInitial ? demoInitial.notifications : []
  );
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() => new Set());

  const filtersRef = useRef<TransactionFilters>(transactionsFilters);
  filtersRef.current = transactionsFilters;

  const periodRef = useRef<PeriodFilterKey>(selectedPeriod);
  periodRef.current = selectedPeriod;

  const userRef = useRef<UserProfile>(user);
  userRef.current = user;

  const sessionEpochRef = useRef<number>(0);

  // Demo mode persistence only
  useEffect(() => {
    if (!IS_DEMO_MODE) return;
    financeService.saveState({
      version: STORAGE_VERSION,
      isAuthenticated,
      user,
      preferences,
      selectedPeriod,
      categories,
      transactions: demoTransactions,
      budgets: demoRawBudgets,
      savingGoals,
      notifications: demoNotifications,
    });
  }, [
    isAuthenticated,
    user,
    preferences,
    selectedPeriod,
    categories,
    demoTransactions,
    demoRawBudgets,
    savingGoals,
    demoNotifications,
  ]);

  const resetAllPrivateState = useCallback(() => {
    sessionEpochRef.current += 1;
    setIsAuthenticated(false);
    setUser(EMPTY_USER);
    setPreferences({ ...DEFAULT_USER_PREFERENCES });
    setSelectedPeriod('THIS_MONTH');
    setCategories([]);
    setCategoriesError(null);
    setTransactionsPage(EMPTY_TX_PAGE);
    setTransactionsFilters({ page: 0, size: 6 });
    setTransactionsError(null);
    setApiBudgets([]);
    setBudgetAlerts([]);
    setBudgetsError(null);
    setSavingGoals([]);
    setGoalsError(null);
    setDashboardSummary(null);
    setDashboardEvolution([]);
    setDashboardExpensesByCategory([]);
    setDashboardError(null);
    setStatisticsSummary(null);
    setStatisticsExpensesByCategory([]);
    setStatisticsIncomesByCategory([]);
    setStatisticsEvolution([]);
    setStatisticsError(null);
    setReadNotificationIds(new Set());
  }, []);

  // Register 401 unauthorized handler on apiClient
  useEffect(() => {
    if (IS_DEMO_MODE) return;
    registerUnauthorizedHandler(() => {
      resetAllPrivateState();
      setAuthError('Tu sesión expiró o dejó de ser válida. Inicia sesión nuevamente.');
    });
    return () => registerUnauthorizedHandler(null);
  }, [resetAllPrivateState]);

  // --- API Loaders ---
  const refreshCategories = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    const epoch = sessionEpochRef.current;
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const list = await categoryApi.list();
      if (sessionEpochRef.current !== epoch) return;
      setCategories(list);
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setCategoriesError(getApiErrorMessage(err, 'No se pudieron cargar las categorías.'));
    } finally {
      if (sessionEpochRef.current === epoch) {
        setCategoriesLoading(false);
      }
    }
  }, []);

  const fetchTransactions = useCallback(async (nextFilters?: TransactionFilters) => {
    if (IS_DEMO_MODE) return;
    const epoch = sessionEpochRef.current;
    const effective = nextFilters ?? filtersRef.current;
    setTransactionsFilters(effective);
    filtersRef.current = effective;
    setTransactionsLoading(true);
    setTransactionsError(null);
    try {
      const result = await transactionApi.list(effective, userRef.current.id || undefined);
      if (sessionEpochRef.current !== epoch) return;
      setTransactionsPage(result);
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setTransactionsError(getApiErrorMessage(err, 'No se pudieron cargar los movimientos.'));
    } finally {
      if (sessionEpochRef.current === epoch) {
        setTransactionsLoading(false);
      }
    }
  }, []);

  const refreshBudgets = useCallback(async (month?: number, year?: number) => {
    if (IS_DEMO_MODE) return;
    const epoch = sessionEpochRef.current;
    setBudgetsLoading(true);
    setBudgetsError(null);
    try {
      const uid = userRef.current.id || undefined;
      const [budgetList, alertList] = await Promise.all([
        budgetApi.list(month, year, uid),
        budgetApi.getAlerts(month, year),
      ]);
      if (sessionEpochRef.current !== epoch) return;
      setApiBudgets(budgetList);
      setBudgetAlerts(alertList);
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setBudgetsError(getApiErrorMessage(err, 'No se pudieron cargar los presupuestos.'));
    } finally {
      if (sessionEpochRef.current === epoch) {
        setBudgetsLoading(false);
      }
    }
  }, []);

  const refreshGoals = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    const epoch = sessionEpochRef.current;
    setGoalsLoading(true);
    setGoalsError(null);
    try {
      const uid = userRef.current.id || undefined;
      const list = await goalApi.list(uid);
      if (sessionEpochRef.current !== epoch) return;
      setSavingGoals((prev) => {
        const contribById = new Map(prev.map((g) => [g.id, g.contributions]));
        return list.map((g) => ({
          ...g,
          contributions: contribById.get(g.id) ?? [],
        }));
      });
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setGoalsError(getApiErrorMessage(err, 'No se pudieron cargar las metas de ahorro.'));
    } finally {
      if (sessionEpochRef.current === epoch) {
        setGoalsLoading(false);
      }
    }
  }, []);

  const loadGoalContributions = useCallback(async (goalId: number): Promise<GoalContribution[]> => {
    if (IS_DEMO_MODE) {
      return savingGoals.find((g) => g.id === goalId)?.contributions ?? [];
    }
    const epoch = sessionEpochRef.current;
    const uid = userRef.current.id || undefined;
    const list = await goalApi.listContributions(goalId, uid);
    if (sessionEpochRef.current !== epoch) return [];
    setSavingGoals((prev) =>
      prev.map((g) => (g.id === goalId ? { ...g, contributions: list } : g))
    );
    return list;
  }, [savingGoals]);

  const refreshDashboard = useCallback(async (periodOverride?: PeriodFilterKey) => {
    if (IS_DEMO_MODE) return;
    const epoch = sessionEpochRef.current;
    const targetPeriod = periodOverride ?? periodRef.current;
    const { month, year, months } = mapPeriodToApiParams(targetPeriod);
    const uid = userRef.current.id || undefined;

    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const [summary, evolution, expensesByCat] = await Promise.all([
        dashboardApi.getSummary(month, year, uid),
        dashboardApi.getEvolution(month, year, months),
        dashboardApi.getExpensesByCategory(month, year),
      ]);
      if (sessionEpochRef.current !== epoch) return;
      setDashboardSummary(summary);
      setDashboardEvolution(evolution);
      setDashboardExpensesByCategory(expensesByCat);
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setDashboardError(getApiErrorMessage(err, 'No se pudo cargar el resumen del dashboard.'));
    } finally {
      if (sessionEpochRef.current === epoch) {
        setDashboardLoading(false);
      }
    }
  }, []);

  const refreshStatistics = useCallback(async (periodOverride?: PeriodFilterKey) => {
    if (IS_DEMO_MODE) return;
    const epoch = sessionEpochRef.current;
    const targetPeriod = periodOverride ?? periodRef.current;
    const { month, year, months } = mapPeriodToApiParams(targetPeriod);
    const uid = userRef.current.id || undefined;

    setStatisticsLoading(true);
    setStatisticsError(null);
    try {
      const [summary, categoriesData, evolution] = await Promise.all([
        statisticsApi.getSummary(month, year, uid),
        statisticsApi.getCategories(month, year, months),
        statisticsApi.getEvolution(month, year, Math.max(months, 2)),
      ]);
      if (sessionEpochRef.current !== epoch) return;
      setStatisticsSummary(summary);
      setStatisticsExpensesByCategory(categoriesData.expensesByCategory);
      setStatisticsIncomesByCategory(categoriesData.incomesByCategory);
      setStatisticsEvolution(evolution);
    } catch (err) {
      if (sessionEpochRef.current !== epoch) return;
      setStatisticsError(getApiErrorMessage(err, 'No se pudieron cargar las estadísticas.'));
    } finally {
      if (sessionEpochRef.current === epoch) {
        setStatisticsLoading(false);
      }
    }
  }, []);

  const hydrateAuthenticatedSession = useCallback(
    async (profile: UserProfile) => {
      const uiSettings = storageService.loadUiSettings(profile.id);
      const mergedProfile: UserProfile = {
        ...profile,
        university: uiSettings.university ?? '',
      };

      setUser(mergedProfile);
      userRef.current = mergedProfile;
      setPreferences(uiSettings.preferences);
      setSelectedPeriod(uiSettings.preferences.defaultPeriod);
      periodRef.current = uiSettings.preferences.defaultPeriod;
      setIsAuthenticated(true);
      setAuthError(null);

      await Promise.all([
        refreshCategories(),
        fetchTransactions({ page: 0, size: 6 }),
        refreshBudgets(),
        refreshGoals(),
        refreshDashboard(uiSettings.preferences.defaultPeriod),
        refreshStatistics(uiSettings.preferences.defaultPeriod),
      ]);
    },
    [
      fetchTransactions,
      refreshBudgets,
      refreshCategories,
      refreshDashboard,
      refreshGoals,
      refreshStatistics,
    ]
  );

  // Recover session on reload from sessionStorage token via GET /api/auth/me
  useEffect(() => {
    if (IS_DEMO_MODE) return;
    if (!authTokenStore.hasToken()) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setAuthLoading(true);
      try {
        const profile = await authApi.me();
        if (!cancelled) {
          await hydrateAuthenticatedSession(profile);
        }
      } catch {
        if (!cancelled) {
          authTokenStore.clearToken();
          resetAllPrivateState();
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrateAuthenticatedSession, resetAllPrivateState]);

  // Refresh Dashboard & Statistics when selectedPeriod changes in real mode
  const handleSetSelectedPeriod = useCallback(
    (period: PeriodFilterKey) => {
      setSelectedPeriod(period);
      periodRef.current = period;
      if (!IS_DEMO_MODE && isAuthenticated) {
        void refreshDashboard(period);
        void refreshStatistics(period);
      }
    },
    [isAuthenticated, refreshDashboard, refreshStatistics]
  );

  // --- Auth Actions ---
  const clearAuthError = useCallback(() => setAuthError(null), []);

  const login = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        if (email) {
          setUser((prev) => ({ ...prev, email: email.trim() }));
        }
        setIsAuthenticated(true);
        return { ok: true };
      }

      setAuthError(null);
      try {
        const session = await authApi.login({
          email: email.trim().toLowerCase(),
          password,
        });
        sessionEpochRef.current += 1;
        authTokenStore.setToken(session.token);
        await hydrateAuthenticatedSession(session.user);
        return { ok: true };
      } catch (err) {
        authTokenStore.clearToken();
        const message = getApiErrorMessage(err, 'Credenciales inválidas.');
        setAuthError(message);
        return { ok: false, error: message };
      }
    },
    [hydrateAuthenticatedSession]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        setUser((prev) => ({
          ...prev,
          fullName: fullName.trim(),
          email: email.trim(),
          avatarInitials: computeAvatarInitials(fullName),
        }));
        setIsAuthenticated(true);
        return { ok: true };
      }

      setAuthError(null);
      try {
        const session = await authApi.register({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        sessionEpochRef.current += 1;
        authTokenStore.setToken(session.token);
        await hydrateAuthenticatedSession(session.user);
        return { ok: true };
      } catch (err) {
        authTokenStore.clearToken();
        const message = getApiErrorMessage(err, 'No se pudo completar el registro.');
        setAuthError(message);
        return { ok: false, error: message };
      }
    },
    [hydrateAuthenticatedSession]
  );

  const logout = useCallback(async () => {
    if (IS_DEMO_MODE) {
      setIsAuthenticated(false);
      return;
    }

    let remoteRevocationWarning: string | null = null;
    try {
      if (authTokenStore.hasToken()) {
        await authApi.logout();
      }
    } catch (err) {
      if (!isApiClientError(err) || !err.isUnauthorized) {
        remoteRevocationWarning =
          'Tu sesión se cerró en este navegador, pero no se pudo confirmar la revocación en el servidor.';
      }
    } finally {
      authTokenStore.clearToken();
      resetAllPrivateState();
      setAuthError(remoteRevocationWarning);
    }
  }, [resetAllPrivateState]);

  const loginDemo = useCallback(
    (email?: string) => {
      if (!IS_DEMO_MODE) return;
      if (email) {
        setUser((prev) => ({ ...prev, email }));
      }
      setIsAuthenticated(true);
    },
    []
  );

  const registerDemo = useCallback((fullName: string, email: string) => {
    if (!IS_DEMO_MODE) return;
    setUser((prev) => ({
      ...prev,
      fullName: fullName.trim(),
      email: email.trim(),
      avatarInitials: computeAvatarInitials(fullName),
    }));
    setIsAuthenticated(true);
  }, []);

  const logoutDemo = useCallback(() => {
    void logout();
  }, [logout]);

  // --- Profile & Preferences ---
  const updateUser = useCallback(
    async (patch: UserUpdateInput): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        setUser((prev) => {
          const nextName = patch.fullName ?? prev.fullName;
          return {
            ...prev,
            ...patch,
            avatarInitials: computeAvatarInitials(nextName),
          };
        });
        return { ok: true };
      }

      const current = userRef.current;
      const nextFullName = (patch.fullName ?? current.fullName).trim();
      const requestedCurrency = patch.currency ?? current.currency;
      if (requestedCurrency !== 'COP') {
        return { ok: false, error: 'En FinanZ V1.0 únicamente se admite la moneda COP.' };
      }
      const nextCurrency: CurrencyCode = 'COP';
      const nextUniversity = patch.university !== undefined ? patch.university.trim() : current.university;

      try {
        let updatedProfile = current;
        if (patch.fullName !== undefined || patch.currency !== undefined) {
          updatedProfile = await userApi.updateProfile(
            { fullName: nextFullName, currency: nextCurrency },
            { ...current, university: nextUniversity }
          );
        } else {
          updatedProfile = { ...current, university: nextUniversity };
        }

        setUser(updatedProfile);
        userRef.current = updatedProfile;
        if (updatedProfile.id) {
          storageService.saveUiSettings(updatedProfile.id, {
            preferences,
            university: nextUniversity,
          });
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo actualizar el perfil.') };
      }
    },
    [preferences]
  );

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        if (!IS_DEMO_MODE && userRef.current.id) {
          storageService.saveUiSettings(userRef.current.id, {
            preferences: next,
            university: userRef.current.university,
          });
        }
        return next;
      });
      if (patch.defaultPeriod) {
        handleSetSelectedPeriod(patch.defaultPeriod);
      }
    },
    [handleSetSelectedPeriod]
  );

  const restoreDemoData = useCallback(() => {
    if (!IS_DEMO_MODE) return;
    const fresh = financeService.resetDemoState(isAuthenticated);
    setUser(fresh.user);
    setPreferences(fresh.preferences);
    setSelectedPeriod(fresh.selectedPeriod);
    setCategories(fresh.categories);
    setDemoTransactions(fresh.transactions);
    setDemoRawBudgets(fresh.budgets);
    setSavingGoals(fresh.savingGoals);
    setDemoNotifications(fresh.notifications);
  }, [isAuthenticated]);

  // --- Categories CRUD ---
  const addCategory = useCallback(
    async (input: CategoryInput): Promise<ActionResult> => {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        return { ok: false, error: 'El nombre debe tener al menos 2 caracteres.' };
      }

      if (IS_DEMO_MODE) {
        const exists = categories.some(
          (c) => c.type === input.type && c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (exists) {
          return { ok: false, error: 'Ya existe una categoría con ese nombre y tipo.' };
        }
        const nextId = Math.max(0, ...categories.map((c) => c.id)) + 1;
        setCategories((prev) => [
          ...prev,
          { id: nextId, name: trimmed, type: input.type, color: input.color, isDefault: false },
        ]);
        return { ok: true };
      }

      try {
        await categoryApi.create({
          name: trimmed,
          type: input.type,
          color: input.color,
          icon: input.icon || 'tag',
        });
        await refreshCategories();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo crear la categoría.') };
      }
    },
    [categories, refreshCategories]
  );

  const updateCategory = useCallback(
    async (id: number, input: CategoryInput): Promise<ActionResult> => {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        return { ok: false, error: 'El nombre debe tener al menos 2 caracteres.' };
      }

      if (IS_DEMO_MODE) {
        const target = categories.find((c) => c.id === id);
        if (!target) return { ok: false, error: 'Categoría no encontrada.' };
        const duplicate = categories.some(
          (c) => c.id !== id && c.type === input.type && c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (duplicate) {
          return { ok: false, error: 'Ya existe otra categoría con ese nombre y tipo.' };
        }
        if (target.type !== input.type && demoTransactions.some((t) => t.categoryId === id)) {
          return { ok: false, error: 'No puedes cambiar el tipo de una categoría con movimientos asociados.' };
        }

        setCategories((prev) =>
          prev.map((c) => (c.id === id ? { ...c, name: trimmed, type: input.type, color: input.color } : c))
        );
        setDemoTransactions((prev) =>
          prev.map((tx) =>
            tx.categoryId === id ? { ...tx, categoryName: trimmed, categoryColor: input.color } : tx
          )
        );
        setDemoRawBudgets((prev) =>
          prev.map((b) =>
            b.categoryId === id ? { ...b, categoryName: trimmed, categoryColor: input.color } : b
          )
        );
        return { ok: true };
      }

      try {
        await categoryApi.update(id, {
          name: trimmed,
          type: input.type,
          color: input.color,
          icon: input.icon || 'tag',
        });
        await Promise.all([
          refreshCategories(),
          fetchTransactions(),
          refreshBudgets(),
          refreshDashboard(),
          refreshStatistics(),
        ]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo actualizar la categoría.') };
      }
    },
    [
      categories,
      demoTransactions,
      fetchTransactions,
      refreshBudgets,
      refreshCategories,
      refreshDashboard,
      refreshStatistics,
    ]
  );

  const deleteCategory = useCallback(
    async (id: number): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        const target = categories.find((c) => c.id === id);
        if (!target) return { ok: false, error: 'Categoría no encontrada.' };
        if (target.isDefault) {
          return { ok: false, error: 'Las categorías predeterminadas no pueden eliminarse.' };
        }
        if (demoTransactions.some((tx) => tx.categoryId === id)) {
          return { ok: false, error: 'No puedes eliminar una categoría con movimientos asociados.' };
        }
        if (demoRawBudgets.some((b) => b.categoryId === id)) {
          return { ok: false, error: 'No puedes eliminar una categoría con presupuestos asociados.' };
        }
        setCategories((prev) => prev.filter((c) => c.id !== id));
        return { ok: true };
      }

      try {
        await categoryApi.remove(id);
        await refreshCategories();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo eliminar la categoría.') };
      }
    },
    [categories, demoRawBudgets, demoTransactions, refreshCategories]
  );

  // --- Transactions CRUD ---
  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<ActionResult> => {
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'El monto debe ser mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        const cat = categories.find((c) => c.id === input.categoryId);
        if (!cat) return { ok: false, error: 'La categoría seleccionada no existe.' };
        if (cat.type !== input.type) {
          return { ok: false, error: 'El tipo del movimiento debe coincidir con el tipo de la categoría.' };
        }
        const nextId = Math.max(0, ...demoTransactions.map((t) => t.id)) + 1;
        const created: Transaction = {
          id: nextId,
          userId: user.id,
          categoryId: input.categoryId,
          categoryName: cat.name,
          categoryColor: cat.color,
          type: input.type,
          amount: input.amount,
          description: input.description.trim(),
          transactionDate: input.transactionDate,
        };
        setDemoTransactions((prev) => [created, ...prev]);
        return { ok: true };
      }

      try {
        await transactionApi.create(
          {
            categoryId: input.categoryId,
            type: input.type,
            amount: input.amount,
            description: input.description.trim(),
            transactionDate: input.transactionDate,
          },
          userRef.current.id || undefined
        );
        await Promise.all([
          fetchTransactions(),
          refreshBudgets(),
          refreshDashboard(),
          refreshStatistics(),
        ]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo registrar el movimiento.') };
      }
    },
    [categories, demoTransactions, fetchTransactions, refreshBudgets, refreshDashboard, refreshStatistics, user.id]
  );

  const updateTransaction = useCallback(
    async (id: number, input: TransactionInput): Promise<ActionResult> => {
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'El monto debe ser mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        const cat = categories.find((c) => c.id === input.categoryId);
        if (!cat) return { ok: false, error: 'La categoría seleccionada no existe.' };
        if (cat.type !== input.type) {
          return { ok: false, error: 'El tipo del movimiento debe coincidir con el tipo de la categoría.' };
        }
        setDemoTransactions((prev) =>
          prev.map((tx) =>
            tx.id === id
              ? {
                  ...tx,
                  categoryId: input.categoryId,
                  categoryName: cat.name,
                  categoryColor: cat.color,
                  type: input.type,
                  amount: input.amount,
                  description: input.description.trim(),
                  transactionDate: input.transactionDate,
                }
              : tx
          )
        );
        return { ok: true };
      }

      try {
        await transactionApi.update(
          id,
          {
            categoryId: input.categoryId,
            type: input.type,
            amount: input.amount,
            description: input.description.trim(),
            transactionDate: input.transactionDate,
          },
          userRef.current.id || undefined
        );
        await Promise.all([
          fetchTransactions(),
          refreshBudgets(),
          refreshDashboard(),
          refreshStatistics(),
        ]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo actualizar el movimiento.') };
      }
    },
    [categories, fetchTransactions, refreshBudgets, refreshDashboard, refreshStatistics]
  );

  const deleteTransaction = useCallback(
    async (id: number): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        setDemoTransactions((prev) => prev.filter((tx) => tx.id !== id));
        return { ok: true };
      }

      try {
        await transactionApi.remove(id);
        await Promise.all([
          fetchTransactions(),
          refreshBudgets(),
          refreshDashboard(),
          refreshStatistics(),
        ]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo eliminar el movimiento.') };
      }
    },
    [fetchTransactions, refreshBudgets, refreshDashboard, refreshStatistics]
  );

  // --- Budgets ---
  const demoBudgetsWithUsage = useMemo<BudgetWithUsage[]>(() => {
    if (!IS_DEMO_MODE) return [];
    return demoRawBudgets.map((b) => {
      const monthPrefix = formatYearMonthKey(b.year, b.month);
      const matchingExpenses = demoTransactions
        .filter(
          (tx) =>
            tx.userId === user.id &&
            tx.type === 'EXPENSE' &&
            tx.transactionDate.startsWith(monthPrefix) &&
            (b.categoryId === null || tx.categoryId === b.categoryId)
        )
        .map((tx) => tx.amount);

      const spentAmount = sumMoney(matchingExpenses);
      const remainingAmount = subtractMoney(b.limitAmount, spentAmount);
      const percentageUsed = calculateMoneyPercentage(spentAmount, b.limitAmount);

      let alertStatus: BudgetAlertStatus = 'NORMAL';
      if (percentageUsed > BUDGET_THRESHOLDS.EXCEEDED_PCT) {
        alertStatus = 'EXCEEDED';
      } else if (percentageUsed >= BUDGET_THRESHOLDS.CRITICAL_PCT) {
        alertStatus = 'CRITICAL';
      } else if (percentageUsed >= b.alertThresholdPct) {
        alertStatus = 'WARNING';
      }

      return {
        ...b,
        spentAmount,
        remainingAmount,
        percentageUsed,
        alertStatus,
      };
    });
  }, [demoRawBudgets, demoTransactions, user.id]);

  const budgets = IS_DEMO_MODE ? demoBudgetsWithUsage : apiBudgets;

  const addBudget = useCallback(
    async (input: BudgetInput): Promise<ActionResult> => {
      if (!Number.isFinite(input.limitAmount) || input.limitAmount <= 0) {
        return { ok: false, error: 'El límite debe ser mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        const duplicate = demoRawBudgets.some(
          (b) => b.month === input.month && b.year === input.year && b.categoryId === input.categoryId
        );
        if (duplicate) {
          return { ok: false, error: 'Ya existe un presupuesto para ese alcance en este periodo.' };
        }
        const cat = input.categoryId ? categories.find((c) => c.id === input.categoryId) : null;
        const nextId = Math.max(0, ...demoRawBudgets.map((b) => b.id)) + 1;
        setDemoRawBudgets((prev) => [
          ...prev,
          {
            id: nextId,
            userId: user.id,
            categoryId: input.categoryId,
            categoryName: cat?.name ?? null,
            categoryColor: cat?.color ?? null,
            month: input.month,
            year: input.year,
            limitAmount: input.limitAmount,
            alertThresholdPct: input.alertThresholdPct,
          },
        ]);
        return { ok: true };
      }

      try {
        await budgetApi.create(input, userRef.current.id || undefined);
        await Promise.all([refreshBudgets(input.month, input.year), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo crear el presupuesto.') };
      }
    },
    [categories, demoRawBudgets, refreshBudgets, refreshDashboard, user.id]
  );

  const updateBudget = useCallback(
    async (id: number, input: BudgetInput): Promise<ActionResult> => {
      if (!Number.isFinite(input.limitAmount) || input.limitAmount <= 0) {
        return { ok: false, error: 'El límite debe ser mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        const duplicate = demoRawBudgets.some(
          (b) =>
            b.id !== id &&
            b.month === input.month &&
            b.year === input.year &&
            b.categoryId === input.categoryId
        );
        if (duplicate) {
          return { ok: false, error: 'Ya existe otro presupuesto para ese alcance en este periodo.' };
        }
        const cat = input.categoryId ? categories.find((c) => c.id === input.categoryId) : null;
        setDemoRawBudgets((prev) =>
          prev.map((b) =>
            b.id === id
              ? {
                  ...b,
                  categoryId: input.categoryId,
                  categoryName: cat?.name ?? null,
                  categoryColor: cat?.color ?? null,
                  month: input.month,
                  year: input.year,
                  limitAmount: input.limitAmount,
                  alertThresholdPct: input.alertThresholdPct,
                }
              : b
          )
        );
        return { ok: true };
      }

      try {
        await budgetApi.update(id, input, userRef.current.id || undefined);
        await Promise.all([refreshBudgets(input.month, input.year), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo actualizar el presupuesto.') };
      }
    },
    [categories, demoRawBudgets, refreshBudgets, refreshDashboard]
  );

  const deleteBudget = useCallback(
    async (id: number): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        setDemoRawBudgets((prev) => prev.filter((b) => b.id !== id));
        return { ok: true };
      }

      try {
        await budgetApi.remove(id);
        await Promise.all([refreshBudgets(), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo eliminar el presupuesto.') };
      }
    },
    [refreshBudgets, refreshDashboard]
  );

  // --- Saving Goals & Contributions ---
  const addSavingGoal = useCallback(
    async (input: SavingGoalInput): Promise<ActionResult> => {
      if (input.name.trim().length < 2) {
        return { ok: false, error: 'El nombre de la meta debe tener al menos 2 caracteres.' };
      }
      if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
        return { ok: false, error: 'El monto objetivo debe ser mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        const nextId = Math.max(0, ...savingGoals.map((g) => g.id)) + 1;
        const created: SavingGoal = {
          id: nextId,
          userId: user.id,
          name: input.name.trim(),
          targetAmount: input.targetAmount,
          currentAmount: 0,
          deadline: input.deadline,
          status: 'IN_PROGRESS',
          contributions: [],
        };
        setSavingGoals((prev) => [created, ...prev]);
        return { ok: true };
      }

      try {
        await goalApi.create(
          {
            name: input.name.trim(),
            targetAmount: input.targetAmount,
            deadline: input.deadline || null,
          },
          userRef.current.id || undefined
        );
        await Promise.all([refreshGoals(), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo crear la meta.') };
      }
    },
    [refreshDashboard, refreshGoals, savingGoals, user.id]
  );

  const updateSavingGoal = useCallback(
    async (id: number, input: SavingGoalInput): Promise<ActionResult> => {
      if (input.name.trim().length < 2) {
        return { ok: false, error: 'El nombre de la meta debe tener al menos 2 caracteres.' };
      }
      if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
        return { ok: false, error: 'El monto objetivo debe ser mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        setSavingGoals((prev) =>
          prev.map((g) => {
            if (g.id !== id) return g;
            return {
              ...g,
              name: input.name.trim(),
              targetAmount: input.targetAmount,
              deadline: input.deadline,
              status: g.currentAmount >= input.targetAmount ? 'COMPLETED' : 'IN_PROGRESS',
            };
          })
        );
        return { ok: true };
      }

      try {
        await goalApi.update(
          id,
          {
            name: input.name.trim(),
            targetAmount: input.targetAmount,
            deadline: input.deadline || null,
          },
          userRef.current.id || undefined
        );
        await Promise.all([refreshGoals(), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo actualizar la meta.') };
      }
    },
    [refreshDashboard, refreshGoals]
  );

  const deleteSavingGoal = useCallback(
    async (id: number): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        setSavingGoals((prev) => prev.filter((g) => g.id !== id));
        return { ok: true };
      }

      try {
        await goalApi.remove(id);
        await Promise.all([refreshGoals(), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo eliminar la meta.') };
      }
    },
    [refreshDashboard, refreshGoals]
  );

  const addGoalContribution = useCallback(
    async (goalId: number, input: ContributionInput): Promise<ActionResult> => {
      const goal = savingGoals.find((g) => g.id === goalId);
      if (goal && goal.status === 'COMPLETED') {
        return { ok: false, error: 'No se pueden registrar aportes en una meta ya completada.' };
      }
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'El aporte debe ser un monto mayor que cero.' };
      }

      if (IS_DEMO_MODE) {
        if (!goal) return { ok: false, error: 'Meta de ahorro no encontrada.' };
        setSavingGoals((prev) =>
          prev.map((g) => {
            if (g.id !== goalId) return g;
            const nextContribId = Math.max(0, ...g.contributions.map((c) => c.id)) + 1;
            const nextAmount = sumMoney([g.currentAmount, input.amount]);
            return {
              ...g,
              currentAmount: nextAmount,
              status: nextAmount >= g.targetAmount ? 'COMPLETED' : 'IN_PROGRESS',
              contributions: [
                {
                  id: nextContribId,
                  userId: user.id,
                  goalId,
                  amount: input.amount,
                  contributionDate: input.contributionDate,
                  note: input.note.trim() || 'Aporte a meta',
                },
                ...g.contributions,
              ],
            };
          })
        );
        return { ok: true };
      }

      try {
        await goalApi.addContribution(
          goalId,
          {
            amount: input.amount,
            contributionDate: input.contributionDate,
            note: input.note.trim() || 'Aporte a meta',
          },
          userRef.current.id || undefined
        );
        await Promise.all([refreshGoals(), loadGoalContributions(goalId), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo registrar el aporte.') };
      }
    },
    [loadGoalContributions, refreshDashboard, refreshGoals, savingGoals, user.id]
  );

  const deleteGoalContribution = useCallback(
    async (goalId: number, contributionId: number): Promise<ActionResult> => {
      if (IS_DEMO_MODE) {
        setSavingGoals((prev) =>
          prev.map((g) => {
            if (g.id !== goalId) return g;
            const nextContribs = g.contributions.filter((c) => c.id !== contributionId);
            const nextAmount = sumMoney(nextContribs.map((c) => c.amount));
            return {
              ...g,
              currentAmount: nextAmount,
              status: nextAmount >= g.targetAmount ? 'COMPLETED' : 'IN_PROGRESS',
              contributions: nextContribs,
            };
          })
        );
        return { ok: true };
      }

      try {
        await goalApi.removeContribution(goalId, contributionId);
        await Promise.all([refreshGoals(), loadGoalContributions(goalId), refreshDashboard()]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getApiErrorMessage(err, 'No se pudo eliminar el aporte.') };
      }
    },
    [loadGoalContributions, refreshDashboard, refreshGoals]
  );

  // --- Notifications ---
  const realNotifications = useMemo<AppNotification[]>(() => {
    if (IS_DEMO_MODE) return [];
    const list: AppNotification[] = [];

    for (const alert of budgetAlerts) {
      const id = `budget-${alert.budgetId}-${alert.alertStatus}`;
      list.push({
        id,
        title: alert.alertStatus === 'EXCEEDED' ? 'Presupuesto excedido' : 'Alerta de presupuesto',
        message: alert.message,
        severity: alert.alertStatus === 'EXCEEDED' || alert.alertStatus === 'CRITICAL' ? 'danger' : 'warning',
        read: readNotificationIds.has(id),
        timeLabel: 'Mes actual',
      });
    }

    for (const goal of savingGoals) {
      if (goal.status === 'COMPLETED') {
        const id = `goal-completed-${goal.id}`;
        list.push({
          id,
          title: 'Meta alcanzada',
          message: `Completaste tu meta "${goal.name}".`,
          severity: 'success',
          read: readNotificationIds.has(id),
          timeLabel: 'Ahorro',
        });
      }
    }

    return list;
  }, [budgetAlerts, readNotificationIds, savingGoals]);

  const notifications = IS_DEMO_MODE ? demoNotifications : realNotifications;

  const markAllNotificationsRead = useCallback(() => {
    if (IS_DEMO_MODE) {
      setDemoNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    setReadNotificationIds(new Set(realNotifications.map((n) => n.id)));
  }, [realNotifications]);

  const transactions = IS_DEMO_MODE ? demoTransactions : transactionsPage.content;

  return (
    <FinanzContext.Provider
      value={{
        isDemoMode: IS_DEMO_MODE,
        isAuthenticated,
        authLoading,
        authError,
        clearAuthError,
        login,
        register,
        logout,
        loginDemo,
        registerDemo,
        logoutDemo,
        user,
        updateUser,
        preferences,
        updatePreferences,
        selectedPeriod,
        setSelectedPeriod: handleSetSelectedPeriod,
        categories,
        categoriesLoading,
        categoriesError,
        refreshCategories,
        addCategory,
        updateCategory,
        deleteCategory,
        transactions,
        transactionsPage,
        transactionsFilters,
        transactionsLoading,
        transactionsError,
        fetchTransactions,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        budgets,
        budgetAlerts,
        budgetsLoading,
        budgetsError,
        refreshBudgets,
        addBudget,
        updateBudget,
        deleteBudget,
        savingGoals,
        goalsLoading,
        goalsError,
        refreshGoals,
        loadGoalContributions,
        addSavingGoal,
        updateSavingGoal,
        deleteSavingGoal,
        addGoalContribution,
        deleteGoalContribution,
        dashboardSummary,
        dashboardEvolution,
        dashboardExpensesByCategory,
        dashboardLoading,
        dashboardError,
        refreshDashboard,
        statisticsSummary,
        statisticsExpensesByCategory,
        statisticsIncomesByCategory,
        statisticsEvolution,
        statisticsLoading,
        statisticsError,
        refreshStatistics,
        notifications,
        markAllNotificationsRead,
        restoreDemoData,
      }}
    >
      {children}
    </FinanzContext.Provider>
  );
}

export function useFinanz() {
  const ctx = useContext(FinanzContext);
  if (!ctx) throw new Error('useFinanz debe usarse dentro de FinanzProvider');
  return ctx;
}
