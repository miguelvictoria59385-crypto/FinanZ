import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { financeService } from '../services/financeService';
import { STORAGE_VERSION } from '../services/storageService';
import {
  ActionResult,
  AppNotification,
  Budget,
  BudgetAlertStatus,
  BudgetWithUsage,
  Category,
  PeriodFilterKey,
  SavingGoal,
  Transaction,
  TransactionType,
  UserPreferences,
  UserProfile,
} from '../types/finance';
import { BUDGET_THRESHOLDS } from '../utils/budgetThresholds';
import { calculateMoneyPercentage, subtractMoney, sumMoney } from '../utils/money';
import { formatYearMonthKey } from '../utils/period';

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
  deadline: string;
}

interface ContributionInput {
  amount: number;
  contributionDate: string;
  note: string;
}

interface FinanzContextValue {
  isAuthenticated: boolean;
  loginDemo: (email?: string) => void;
  registerDemo: (fullName: string, email: string) => void;
  logoutDemo: () => void;

  user: UserProfile;
  updateUser: (patch: Partial<UserProfile>) => void;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;

  selectedPeriod: PeriodFilterKey;
  setSelectedPeriod: (period: PeriodFilterKey) => void;

  categories: Category[];
  addCategory: (input: CategoryInput) => ActionResult;
  updateCategory: (id: number, input: CategoryInput) => ActionResult;
  deleteCategory: (id: number) => ActionResult;

  transactions: Transaction[];
  addTransaction: (input: TransactionInput) => ActionResult;
  updateTransaction: (id: number, input: TransactionInput) => ActionResult;
  deleteTransaction: (id: number) => void;

  budgets: BudgetWithUsage[];
  addBudget: (input: BudgetInput) => ActionResult;
  updateBudget: (id: number, input: BudgetInput) => ActionResult;
  deleteBudget: (id: number) => void;

  savingGoals: SavingGoal[];
  addSavingGoal: (input: SavingGoalInput) => ActionResult;
  updateSavingGoal: (id: number, input: SavingGoalInput) => ActionResult;
  deleteSavingGoal: (id: number) => void;
  addGoalContribution: (goalId: number, input: ContributionInput) => ActionResult;

  notifications: AppNotification[];
  markAllNotificationsRead: () => void;
  restoreDemoData: () => void;
}

const FinanzContext = createContext<FinanzContextValue | null>(null);

export function FinanzProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => financeService.loadState(), []);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initial.isAuthenticated);
  const [user, setUser] = useState<UserProfile>(initial.user);
  const [preferences, setPreferences] = useState<UserPreferences>(initial.preferences);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodFilterKey>(initial.selectedPeriod);
  const [categories, setCategories] = useState<Category[]>(initial.categories);
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [rawBudgets, setRawBudgets] = useState<Budget[]>(initial.budgets);
  const [savingGoals, setSavingGoals] = useState<SavingGoal[]>(initial.savingGoals);
  const [notifications, setNotifications] = useState<AppNotification[]>(initial.notifications);

  useEffect(() => {
    financeService.saveState({
      version: STORAGE_VERSION,
      isAuthenticated,
      user,
      preferences,
      selectedPeriod,
      categories,
      transactions,
      budgets: rawBudgets,
      savingGoals,
      notifications,
    });
  }, [
    isAuthenticated,
    user,
    preferences,
    selectedPeriod,
    categories,
    transactions,
    rawBudgets,
    savingGoals,
    notifications,
  ]);

  const loginDemo = (email?: string) => {
    if (email) {
      setUser((prev) => ({ ...prev, email }));
    }
    setIsAuthenticated(true);
  };

  const registerDemo = (fullName: string, email: string) => {
    const initials = fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    setUser((prev) => ({
      ...prev,
      fullName: fullName.trim(),
      email: email.trim(),
      avatarInitials: initials || 'FZ',
    }));
    setIsAuthenticated(true);
  };

  const logoutDemo = () => {
    setIsAuthenticated(false);
  };

  const updateUser = (patch: Partial<UserProfile>) => {
    setUser((prev) => ({ ...prev, ...patch }));
  };

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    if (patch.defaultPeriod) {
      setSelectedPeriod(patch.defaultPeriod);
    }
  };

    const restoreDemoData = () => {
      const fresh = financeService.resetDemoState(isAuthenticated);
      setUser(fresh.user);
      setPreferences(fresh.preferences);
      setSelectedPeriod(fresh.selectedPeriod);
      setCategories(fresh.categories);
      setTransactions(fresh.transactions);
      setRawBudgets(fresh.budgets);
      setSavingGoals(fresh.savingGoals);
      setNotifications(fresh.notifications);
    };

    // --- Categories CRUD ---
    const addCategory = (input: CategoryInput): ActionResult => {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        return { ok: false, error: 'El nombre debe tener al menos 2 caracteres.' };
      }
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
    };

    const updateCategory = (id: number, input: CategoryInput): ActionResult => {
      const target = categories.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Categoría no encontrada.' };

      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        return { ok: false, error: 'El nombre debe tener al menos 2 caracteres.' };
      }

      const duplicate = categories.some(
        (c) => c.id !== id && c.type === input.type && c.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: 'Ya existe otra categoría con ese nombre y tipo.' };
      }

      if (target.type !== input.type && transactions.some((t) => t.categoryId === id)) {
        return { ok: false, error: 'No puedes cambiar el tipo de una categoría con movimientos asociados.' };
      }

      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name: trimmed, type: input.type, color: input.color } : c))
      );
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.categoryId === id ? { ...tx, categoryName: trimmed, categoryColor: input.color } : tx
        )
      );
      setRawBudgets((prev) =>
        prev.map((b) =>
          b.categoryId === id ? { ...b, categoryName: trimmed, categoryColor: input.color } : b
        )
      );
      return { ok: true };
    };

    const deleteCategory = (id: number): ActionResult => {
      const target = categories.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Categoría no encontrada.' };
      if (target.isDefault) {
        return { ok: false, error: 'Las categorías predeterminadas no pueden eliminarse.' };
      }
      if (transactions.some((tx) => tx.categoryId === id)) {
        return { ok: false, error: 'No puedes eliminar una categoría con movimientos asociados.' };
      }
      if (rawBudgets.some((b) => b.categoryId === id)) {
        return { ok: false, error: 'No puedes eliminar una categoría con presupuestos asociados.' };
      }
      setCategories((prev) => prev.filter((c) => c.id !== id));
      return { ok: true };
    };

    // --- Transactions CRUD ---
    const addTransaction = (input: TransactionInput): ActionResult => {
      if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'El monto debe ser un entero positivo válido.' };
      }
      const cat = categories.find((c) => c.id === input.categoryId);
      if (!cat) {
        return { ok: false, error: 'La categoría seleccionada no existe.' };
      }
      if (cat.type !== input.type) {
        return { ok: false, error: 'El tipo del movimiento debe coincidir con el tipo de la categoría.' };
      }

      const nextId = Math.max(0, ...transactions.map((t) => t.id)) + 1;
      const created: Transaction = {
        id: nextId,
        userId: user.id,
        categoryId: input.categoryId,
        categoryName: cat.name,
        categoryColor: cat.color,
        type: input.type,
        amount: Math.trunc(input.amount),
        description: input.description.trim(),
        transactionDate: input.transactionDate,
      };
      setTransactions((prev) => [created, ...prev]);
      return { ok: true };
    };

      const updateTransaction = (id: number, input: TransactionInput): ActionResult => {
        if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
          return { ok: false, error: 'El monto debe ser un entero positivo válido.' };
        }
        const cat = categories.find((c) => c.id === input.categoryId);
        if (!cat) {
          return { ok: false, error: 'La categoría seleccionada no existe.' };
        }
        if (cat.type !== input.type) {
          return { ok: false, error: 'El tipo del movimiento debe coincidir con el tipo de la categoría.' };
        }

        setTransactions((prev) =>
          prev.map((tx) =>
            tx.id === id
              ? {
                ...tx,
                categoryId: input.categoryId,
                categoryName: cat.name,
                categoryColor: cat.color,
                type: input.type,
                amount: Math.trunc(input.amount),
                description: input.description.trim(),
                transactionDate: input.transactionDate,
              }
              : tx
          )
        );
        return { ok: true };
      };

      const deleteTransaction = (id: number) => {
        setTransactions((prev) => prev.filter((tx) => tx.id !== id));
      };

      // --- Budgets with dynamic usage ---
      const budgets = useMemo<BudgetWithUsage[]>(() => {
        return rawBudgets.map((b) => {
          const monthPrefix = formatYearMonthKey(b.year, b.month);
          const matchingExpenses = transactions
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
        } else if (percentageUsed >= BUDGET_THRESHOLDS.WARNING_PCT) {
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
  }, [rawBudgets, transactions, user.id]);

    const addBudget = (input: BudgetInput): ActionResult => {
      if (!Number.isSafeInteger(input.limitAmount) || input.limitAmount <= 0) {
        return { ok: false, error: 'El límite debe ser un entero positivo.' };
      }
      const duplicate = rawBudgets.some(
        (b) => b.month === input.month && b.year === input.year && b.categoryId === input.categoryId
      );
      if (duplicate) {
        return { ok: false, error: 'Ya existe un presupuesto para ese alcance en este periodo.' };
      }

      const cat = input.categoryId ? categories.find((c) => c.id === input.categoryId) : null;
      const nextId = Math.max(0, ...rawBudgets.map((b) => b.id)) + 1;
      setRawBudgets((prev) => [
        ...prev,
        {
          id: nextId,
          userId: user.id,
          categoryId: input.categoryId,
          categoryName: cat?.name ?? null,
          categoryColor: cat?.color ?? null,
          month: input.month,
          year: input.year,
          limitAmount: Math.trunc(input.limitAmount),
          alertThresholdPct: input.alertThresholdPct,
        },
      ]);
      return { ok: true };
    };

      const updateBudget = (id: number, input: BudgetInput): ActionResult => {
        if (!Number.isSafeInteger(input.limitAmount) || input.limitAmount <= 0) {
          return { ok: false, error: 'El límite debe ser un entero positivo.' };
        }
        const duplicate = rawBudgets.some(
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
        setRawBudgets((prev) =>
          prev.map((b) =>
            b.id === id
              ? {
                ...b,
                categoryId: input.categoryId,
                categoryName: cat?.name ?? null,
                categoryColor: cat?.color ?? null,
                month: input.month,
                year: input.year,
                limitAmount: Math.trunc(input.limitAmount),
                alertThresholdPct: input.alertThresholdPct,
              }
              : b
          )
        );
        return { ok: true };
      };

      const deleteBudget = (id: number) => {
        setRawBudgets((prev) => prev.filter((b) => b.id !== id));
      };

        // --- Saving Goals & Contributions ---
        const addSavingGoal = (input: SavingGoalInput): ActionResult => {
          if (input.name.trim().length < 2) {
            return { ok: false, error: 'El nombre de la meta debe tener al menos 2 caracteres.' };
          }
          if (!Number.isSafeInteger(input.targetAmount) || input.targetAmount <= 0) {
            return { ok: false, error: 'El monto objetivo debe ser mayor que cero.' };
          }
          const nextId = Math.max(0, ...savingGoals.map((g) => g.id)) + 1;
          const created: SavingGoal = {
            id: nextId,
            userId: user.id,
            name: input.name.trim(),
            targetAmount: Math.trunc(input.targetAmount),
            currentAmount: 0,
            deadline: input.deadline,
            status: 'IN_PROGRESS',
            contributions: [],
          };
          setSavingGoals((prev) => [created, ...prev]);
          return { ok: true };
        };

          const updateSavingGoal = (id: number, input: SavingGoalInput): ActionResult => {
            if (input.name.trim().length < 2) {
              return { ok: false, error: 'El nombre de la meta debe tener al menos 2 caracteres.' };
            }
            if (!Number.isSafeInteger(input.targetAmount) || input.targetAmount <= 0) {
              return { ok: false, error: 'El monto objetivo debe ser mayor que cero.' };
            }
            setSavingGoals((prev) =>
              prev.map((g) => {
                if (g.id !== id) return g;
                const target = Math.trunc(input.targetAmount);
                return {
                  ...g,
                  name: input.name.trim(),
                  targetAmount: target,
                  deadline: input.deadline,
                  status: g.currentAmount >= target ? 'COMPLETED' : 'IN_PROGRESS',
                };
              })
            );
            return { ok: true };
          };

          const deleteSavingGoal = (id: number) => {
            setSavingGoals((prev) => prev.filter((g) => g.id !== id));
          };

          const addGoalContribution = (goalId: number, input: ContributionInput): ActionResult => {
            const goal = savingGoals.find((g) => g.id === goalId);
            if (!goal) {
              return { ok: false, error: 'Meta de ahorro no encontrada.' };
            }
            if (goal.status === 'COMPLETED') {
              return { ok: false, error: 'No se pueden registrar aportes en una meta ya completada.' };
            }
            if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
              return { ok: false, error: 'El aporte debe ser un monto entero mayor que cero.' };
            }

            setSavingGoals((prev) =>
              prev.map((g) => {
                if (g.id !== goalId) return g;
                const nextContribId = Math.max(0, ...g.contributions.map((c) => c.id)) + 1;
                const added = Math.trunc(input.amount);
                const nextAmount = sumMoney([g.currentAmount, added]);
                return {
                  ...g,
                  currentAmount: nextAmount,
                  status: nextAmount >= g.targetAmount ? 'COMPLETED' : 'IN_PROGRESS',
                  contributions: [
                    {
                      id: nextContribId,
                      userId: user.id,
                      goalId,
                      amount: added,
                      contributionDate: input.contributionDate,
                      note: input.note.trim() || 'Aporte a meta',
                    },
                    ...g.contributions,
                  ],
                };
              })
            );
            return { ok: true };
          };

          const markAllNotificationsRead = () => {
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          };

          return (
            <FinanzContext.Provider
              value={{
                isAuthenticated,
                loginDemo,
                registerDemo,
                logoutDemo,
                user,
                updateUser,
                preferences,
                updatePreferences,
                selectedPeriod,
                setSelectedPeriod,
                categories,
                addCategory,
                updateCategory,
                deleteCategory,
                transactions,
                addTransaction,
                updateTransaction,
                deleteTransaction,
                budgets,
                addBudget,
                updateBudget,
                deleteBudget,
                savingGoals,
                addSavingGoal,
                updateSavingGoal,
                deleteSavingGoal,
                addGoalContribution,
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
