import {
  AuthResponseDto,
  BudgetAlertItem,
  BudgetAlertResponseDto,
  BudgetRequestDto,
  BudgetResponseDto,
  BudgetWithUsage,
  Category,
  CategoryDistributionPoint,
  CategoryRequestDto,
  CategoryResponseDto,
  CategoryStatResponseDto,
  ContributionRequestDto,
  ContributionResponseDto,
  DashboardSummaryData,
  DashboardSummaryResponseDto,
  GoalContribution,
  LoginRequestDto,
  MonthlyTrendPoint,
  MonthlyTrendResponseDto,
  PageResponseDto,
  PaginatedTransactionsResult,
  RegisterRequestDto,
  SavingGoal,
  SavingGoalRequestDto,
  SavingGoalResponseDto,
  StatisticsResponseDto,
  Transaction,
  TransactionFilters,
  TransactionRequestDto,
  TransactionResponseDto,
  TransactionType,
  UpdateProfileRequestDto,
  UserProfile,
  UserProfileResponseDto,
} from '../types/finance';
import { apiClient } from './apiClient';
import {
  mapBudget,
  mapBudgetAlert,
  mapCategory,
  mapCategoryStat,
  mapContribution,
  mapDashboardSummary,
  mapMonthlyTrend,
  mapSavingGoal,
  mapTransaction,
  mapTransactionPage,
  mapUserProfile,
} from './mappers';

export interface AuthSessionResult {
  token: string;
  user: UserProfile;
}

export interface StatisticsCategoriesData {
  expensesByCategory: CategoryDistributionPoint[];
  incomesByCategory: CategoryDistributionPoint[];
  monthlyTrend: MonthlyTrendPoint[];
}

export const authApi = {
  async register(payload: RegisterRequestDto): Promise<AuthSessionResult> {
    const { data } = await apiClient.post<AuthResponseDto>('/auth/register', payload);
    return {
      token: data.token,
      user: mapUserProfile(data.user),
    };
  },

  async login(payload: LoginRequestDto): Promise<AuthSessionResult> {
    const { data } = await apiClient.post<AuthResponseDto>('/auth/login', payload);
    return {
      token: data.token,
      user: mapUserProfile(data.user),
    };
  },

  async me(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfileResponseDto>('/auth/me');
    return mapUserProfile(data);
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },
};

export const userApi = {
  async getProfile(previous?: Partial<UserProfile>): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfileResponseDto>('/users/me');
    return mapUserProfile(data, previous);
  },

  async updateProfile(payload: UpdateProfileRequestDto, previous?: Partial<UserProfile>): Promise<UserProfile> {
    const { data } = await apiClient.put<UserProfileResponseDto>('/users/me', payload);
    return mapUserProfile(data, previous);
  },
};

export const categoryApi = {
  async list(type?: TransactionType): Promise<Category[]> {
    const { data } = await apiClient.get<CategoryResponseDto[]>('/categories', {
      params: type ? { type } : undefined,
    });
    return data.map(mapCategory);
  },

  async create(payload: CategoryRequestDto): Promise<Category> {
    const { data } = await apiClient.post<CategoryResponseDto>('/categories', payload);
    return mapCategory(data);
  },

  async update(id: number, payload: CategoryRequestDto): Promise<Category> {
    const { data } = await apiClient.put<CategoryResponseDto>(`/categories/${id}`, payload);
    return mapCategory(data);
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/categories/${id}`);
  },
};

export const transactionApi = {
  async list(filters: TransactionFilters = {}, userId?: number): Promise<PaginatedTransactionsResult> {
    const params: Record<string, string | number> = {
      page: filters.page ?? 0,
      size: filters.size ?? 10,
    };
    if (filters.type) params.type = filters.type;
    if (filters.categoryId !== undefined) params.categoryId = filters.categoryId;
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;
    if (filters.search && filters.search.trim()) params.search = filters.search.trim();

    const { data } = await apiClient.get<PageResponseDto<TransactionResponseDto>>('/transactions', { params });
    return mapTransactionPage(data, userId);
  },

  async getById(id: number, userId?: number): Promise<Transaction> {
    const { data } = await apiClient.get<TransactionResponseDto>(`/transactions/${id}`);
    return mapTransaction(data, userId);
  },

  async create(payload: TransactionRequestDto, userId?: number): Promise<Transaction> {
    const { data } = await apiClient.post<TransactionResponseDto>('/transactions', payload);
    return mapTransaction(data, userId);
  },

  async update(id: number, payload: TransactionRequestDto, userId?: number): Promise<Transaction> {
    const { data } = await apiClient.put<TransactionResponseDto>(`/transactions/${id}`, payload);
    return mapTransaction(data, userId);
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/transactions/${id}`);
  },
};

export const budgetApi = {
  async list(month?: number, year?: number, userId?: number): Promise<BudgetWithUsage[]> {
    const params: Record<string, number> = {};
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<BudgetResponseDto[]>('/budgets', { params });
    return data.map((b) => mapBudget(b, userId));
  },

  async getAlerts(month?: number, year?: number): Promise<BudgetAlertItem[]> {
    const params: Record<string, number> = {};
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<BudgetAlertResponseDto[]>('/budgets/alerts', { params });
    return data.map(mapBudgetAlert);
  },

  async create(payload: BudgetRequestDto, userId?: number): Promise<BudgetWithUsage> {
    const { data } = await apiClient.post<BudgetResponseDto>('/budgets', payload);
    return mapBudget(data, userId);
  },

  async update(id: number, payload: BudgetRequestDto, userId?: number): Promise<BudgetWithUsage> {
    const { data } = await apiClient.put<BudgetResponseDto>(`/budgets/${id}`, payload);
    return mapBudget(data, userId);
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/budgets/${id}`);
  },
};

export const goalApi = {
  async list(userId?: number): Promise<SavingGoal[]> {
    const { data } = await apiClient.get<SavingGoalResponseDto[]>('/goals');
    return data.map((g) => mapSavingGoal(g, [], userId));
  },

  async getById(id: number, userId?: number): Promise<SavingGoal> {
    const { data } = await apiClient.get<SavingGoalResponseDto>(`/goals/${id}`);
    return mapSavingGoal(data, [], userId);
  },

  async create(payload: SavingGoalRequestDto, userId?: number): Promise<SavingGoal> {
    const { data } = await apiClient.post<SavingGoalResponseDto>('/goals', payload);
    return mapSavingGoal(data, [], userId);
  },

  async update(id: number, payload: SavingGoalRequestDto, userId?: number): Promise<SavingGoal> {
    const { data } = await apiClient.put<SavingGoalResponseDto>(`/goals/${id}`, payload);
    return mapSavingGoal(data, [], userId);
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/goals/${id}`);
  },

  async listContributions(goalId: number, userId?: number): Promise<GoalContribution[]> {
    const { data } = await apiClient.get<ContributionResponseDto[]>(`/goals/${goalId}/contributions`);
    return data.map((c) => mapContribution(c, userId));
  },

  async addContribution(goalId: number, payload: ContributionRequestDto, userId?: number): Promise<GoalContribution> {
    const { data } = await apiClient.post<ContributionResponseDto>(`/goals/${goalId}/contributions`, payload);
    return mapContribution(data, userId);
  },

  async removeContribution(goalId: number, contributionId: number): Promise<void> {
    await apiClient.delete(`/goals/${goalId}/contributions/${contributionId}`);
  },
};

export const dashboardApi = {
  async getSummary(month?: number, year?: number, userId?: number): Promise<DashboardSummaryData> {
    const params: Record<string, number> = {};
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<DashboardSummaryResponseDto>('/dashboard/summary', { params });
    return mapDashboardSummary(data, userId);
  },

  async getEvolution(month?: number, year?: number, months = 6): Promise<MonthlyTrendPoint[]> {
    const params: Record<string, number> = { months };
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<MonthlyTrendResponseDto[]>('/dashboard/evolution', { params });
    return data.map(mapMonthlyTrend);
  },

  async getExpensesByCategory(month?: number, year?: number): Promise<CategoryDistributionPoint[]> {
    const params: Record<string, number> = {};
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<CategoryStatResponseDto[]>('/dashboard/expenses-by-category', { params });
    return data.map(mapCategoryStat);
  },
};

export const statisticsApi = {
  async getSummary(month?: number, year?: number, userId?: number): Promise<DashboardSummaryData> {
    const params: Record<string, number> = {};
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<DashboardSummaryResponseDto>('/statistics/summary', { params });
    return mapDashboardSummary(data, userId);
  },

  async getCategories(month?: number, year?: number, months = 6): Promise<StatisticsCategoriesData> {
    const params: Record<string, number> = { months };
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<StatisticsResponseDto>('/statistics/categories', { params });
    return {
      expensesByCategory: (data.expensesByCategory || []).map(mapCategoryStat),
      incomesByCategory: (data.incomesByCategory || []).map(mapCategoryStat),
      monthlyTrend: (data.monthlyTrend || []).map(mapMonthlyTrend),
    };
  },

  async getEvolution(month?: number, year?: number, months = 6): Promise<MonthlyTrendPoint[]> {
    const params: Record<string, number> = { months };
    if (month !== undefined) params.month = month;
    if (year !== undefined) params.year = year;
    const { data } = await apiClient.get<MonthlyTrendResponseDto[]>('/statistics/evolution', { params });
    return data.map(mapMonthlyTrend);
  },
};
