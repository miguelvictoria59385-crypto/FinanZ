import {
  AppNotification,
  Budget,
  Category,
  PeriodFilterKey,
  SavingGoal,
  Transaction,
  UserPreferences,
  UserProfile,
} from '../types/finance';

export const STORAGE_KEY = 'finanz_demo_state';
export const STORAGE_VERSION = 3;
const UI_PREFS_PREFIX = 'finanz_ui_prefs_v1_';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  compactNumbers: false,
  showBudgetAlertsOnDashboard: true,
  defaultPeriod: 'THIS_MONTH',
  notifyBudgetWarning: true,
  notifyBudgetExceeded: true,
  notifyGoalMilestone: true,
  weeklySummaryEmail: false,
};

export interface PersistedFinanzState {
  version: number;
  isAuthenticated: boolean;
  user: UserProfile;
  preferences: UserPreferences;
  selectedPeriod: PeriodFilterKey;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  savingGoals: SavingGoal[];
  notifications: AppNotification[];
}

export interface StoredUserUiSettings {
  preferences: UserPreferences;
  university?: string;
}

/**
 * Servicio de persistencia local.
 * - `load/save/clear` se usan exclusivamente en modo demostración explícito (`VITE_DEMO_MODE=true`).
 * - `loadUiPreferences/saveUiPreferences` guardan únicamente preferencias visuales por usuario
 *   (nunca datos financieros reales ni credenciales).
 */
export const storageService = {
  load(): PersistedFinanzState | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedFinanzState>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.version !== STORAGE_VERSION ||
        !parsed.user ||
        !Array.isArray(parsed.categories) ||
        !Array.isArray(parsed.transactions) ||
        !Array.isArray(parsed.budgets) ||
        !Array.isArray(parsed.savingGoals)
      ) {
        return null;
      }
      return parsed as PersistedFinanzState;
    } catch {
      return null;
    }
  },

  save(state: PersistedFinanzState): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorar errores de acceso a storage
    }
  },

  loadUiSettings(userId: number): StoredUserUiSettings {
    try {
      const raw = localStorage.getItem(`${UI_PREFS_PREFIX}${userId}`);
      if (!raw) {
        return { preferences: { ...DEFAULT_USER_PREFERENCES } };
      }
      const parsed = JSON.parse(raw) as Partial<StoredUserUiSettings>;
      return {
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          ...(parsed.preferences || {}),
        },
        university: typeof parsed.university === 'string' ? parsed.university : undefined,
      };
    } catch {
      return { preferences: { ...DEFAULT_USER_PREFERENCES } };
    }
  },

  saveUiSettings(userId: number, settings: StoredUserUiSettings): void {
    try {
      localStorage.setItem(`${UI_PREFS_PREFIX}${userId}`, JSON.stringify(settings));
    } catch {
      // Ignorar errores de acceso a storage
    }
  },
};
