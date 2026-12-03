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

/**
 * Servicio centralizado de persistencia local para demostración.
 * No sustituye la base de datos PostgreSQL ni el backend Spring Boot.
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
};

