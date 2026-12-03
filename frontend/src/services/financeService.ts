import {
  buildMockBudgets,
  buildMockTransactions,
  MOCK_CATEGORIES,
  MOCK_NOTIFICATIONS,
  MOCK_PREFERENCES,
  MOCK_SAVING_GOALS,
  MOCK_USER,
} from '../mocks/financeMock';
import { PersistedFinanzState, STORAGE_VERSION, storageService } from './storageService';

/**
 * Capa de servicio desacoplada.
 * Gestiona la carga inicial desde persistencia local (o seed demo) y prepara
 * la futura sustitución por llamadas REST vía apiClient.
 */
export const financeService = {
  getDefaultDemoState(): PersistedFinanzState {
    return {
      version: STORAGE_VERSION,
      isAuthenticated: false,
      user: { ...MOCK_USER },
      preferences: { ...MOCK_PREFERENCES },
      selectedPeriod: MOCK_PREFERENCES.defaultPeriod,
      categories: MOCK_CATEGORIES.map((c) => ({ ...c })),
      transactions: buildMockTransactions(),
      budgets: buildMockBudgets(),
      savingGoals: MOCK_SAVING_GOALS.map((g) => ({
        ...g,
        contributions: g.contributions.map((c) => ({ ...c })),
      })),
      notifications: MOCK_NOTIFICATIONS.map((n) => ({ ...n })),
    };
  },

  loadState(): PersistedFinanzState {
    const stored = storageService.load();
    if (stored) {
      return stored;
    }
    const seeded = this.getDefaultDemoState();
    storageService.save(seeded);
    return seeded;
  },

  saveState(state: PersistedFinanzState): void {
    storageService.save(state);
  },

  resetDemoState(keepAuthenticated = true): PersistedFinanzState {
    const fresh = this.getDefaultDemoState();
    fresh.isAuthenticated = keepAuthenticated;
    storageService.save(fresh);
    return fresh;
  },
};
