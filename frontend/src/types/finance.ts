export type TransactionType = 'INCOME' | 'EXPENSE';

export type BudgetAlertStatus = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'EXCEEDED';

export type GoalStatus = 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type CurrencyCode = 'COP' | 'USD' | 'EUR';

export type UserRole = 'USER' | 'ADMIN';

export type PeriodFilterKey =
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'LAST_3_MONTHS'
  | 'LAST_6_MONTHS'
  | 'THIS_YEAR';

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role?: UserRole;
  currency: CurrencyCode;
  university?: string;
  avatarInitials: string;
}

export interface UserPreferences {
  compactNumbers: boolean;
  showBudgetAlertsOnDashboard: boolean;
  defaultPeriod: PeriodFilterKey;
  notifyBudgetWarning: boolean;
  notifyBudgetExceeded: boolean;
  notifyGoalMilestone: boolean;
  weeklySummaryEmail: boolean;
}

export interface Category {
  id: number;
  name: string;
  type: TransactionType;
  color: string;
  icon?: string;
  isDefault: boolean;
}

export interface Transaction {
  id: number;
  userId?: number;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  type: TransactionType;
  amount: number;
  description: string;
  transactionDate: string; // YYYY-MM-DD
  createdAt?: string;
}

export interface Budget {
  id: number;
  userId?: number;
  categoryId: number | null; // null = presupuesto mensual global
  categoryName: string | null;
  categoryColor: string | null;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholdPct: number;
}

export interface BudgetWithUsage extends Budget {
  spentAmount: number;
  remainingAmount: number;
  percentageUsed: number;
  alertStatus: BudgetAlertStatus;
}

export interface BudgetAlertItem {
  budgetId: number;
  label: string;
  limitAmount: number;
  spentAmount: number;
  percentageUsed: number;
  alertThresholdPct: number;
  alertStatus: BudgetAlertStatus;
  message: string;
}

export interface GoalContribution {
  id: number;
  userId?: number;
  goalId: number;
  amount: number;
  contributionDate: string;
  note: string;
}

export interface SavingGoal {
  id: number;
  userId?: number;
  name: string;
  targetAmount: number;
  currentAmount: number;
  percentageCompleted?: number;
  deadline: string | null;
  status: GoalStatus;
  contributions: GoalContribution[];
}

export interface MonthlyTrendPoint {
  period: string;
  yearMonth: string;
  month?: number;
  year?: number;
  income: number;
  expense: number;
  balance: number;
}

export interface CategoryDistributionPoint {
  categoryId?: number;
  name: string;
  value: number;
  color: string;
  percentage: number;
}

export interface DashboardSummaryData {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  totalSavedInGoals: number;
  activeGoalsCount: number;
  activeAlerts: BudgetAlertItem[];
  recentTransactions: Transaction[];
}

export interface TransactionFilters {
  type?: TransactionType;
  categoryId?: number;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number; // 0-indexed for API
  size?: number;
}

export interface PaginatedTransactionsResult {
  content: Transaction[];
  page: number; // 0-indexed
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: 'warning' | 'danger' | 'success';
  read: boolean;
  timeLabel: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

// --- Backend REST DTO Contracts ---

export interface ApiErrorResponseDto {
  timestamp?: string;
  status: number;
  error: string;
  message: string;
  path?: string;
  validationErrors?: Record<string, string> | null;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface RegisterRequestDto {
  fullName: string;
  email: string;
  password: string;
}

export interface UpdateProfileRequestDto {
  fullName: string;
  currency: CurrencyCode;
}

export interface UserProfileResponseDto {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  currency: string;
}

export interface AuthResponseDto {
  token: string;
  user: UserProfileResponseDto;
}

export interface CategoryRequestDto {
  name: string;
  type: TransactionType;
  color?: string;
  icon?: string;
}

export interface CategoryResponseDto {
  id: number;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  isDefault: boolean;
}

export interface TransactionRequestDto {
  categoryId: number;
  type: TransactionType;
  amount: number;
  description?: string;
  transactionDate: string;
}

export interface TransactionResponseDto {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  type: TransactionType;
  amount: number | string;
  description: string | null;
  transactionDate: string;
  createdAt: string;
}

export interface PageResponseDto<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface BudgetRequestDto {
  categoryId: number | null;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholdPct: number;
}

export interface BudgetResponseDto {
  id: number;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  month: number;
  year: number;
  limitAmount: number | string;
  spentAmount: number | string;
  remainingAmount: number | string;
  percentageUsed: number | string;
  alertThresholdPct: number;
  alertStatus: BudgetAlertStatus;
}

export interface BudgetAlertResponseDto {
  budgetId: number;
  label: string;
  limitAmount: number | string;
  spentAmount: number | string;
  percentageUsed: number | string;
  alertThresholdPct: number;
  alertStatus: BudgetAlertStatus;
  message: string;
}

export interface SavingGoalRequestDto {
  name: string;
  targetAmount: number;
  deadline: string | null;
}

export interface SavingGoalResponseDto {
  id: number;
  name: string;
  targetAmount: number | string;
  currentAmount: number | string;
  percentageCompleted: number | string;
  deadline: string | null;
  status: GoalStatus;
}

export interface ContributionRequestDto {
  amount: number;
  contributionDate: string;
  note?: string;
}

export interface ContributionResponseDto {
  id: number;
  savingGoalId: number;
  amount: number | string;
  contributionDate: string;
  note: string | null;
}

export interface CategoryStatResponseDto {
  categoryId: number;
  categoryName: string;
  color: string;
  totalAmount: number | string;
  percentage: number | string;
}

export interface MonthlyTrendResponseDto {
  month: number;
  year: number;
  label: string;
  income: number | string;
  expense: number | string;
}

export interface DashboardSummaryResponseDto {
  totalBalance: number | string;
  monthlyIncome: number | string;
  monthlyExpense: number | string;
  monthlyNet: number | string;
  totalSavedInGoals: number | string;
  activeGoalsCount: number;
  activeAlerts: BudgetAlertResponseDto[];
  recentTransactions: TransactionResponseDto[];
}

export interface StatisticsResponseDto {
  expensesByCategory: CategoryStatResponseDto[];
  incomesByCategory: CategoryStatResponseDto[];
  monthlyTrend: MonthlyTrendResponseDto[];
}
