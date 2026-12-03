export type TransactionType = 'INCOME' | 'EXPENSE';

export type BudgetAlertStatus = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'EXCEEDED';

export type GoalStatus = 'IN_PROGRESS' | 'COMPLETED';

export type CurrencyCode = 'COP' | 'USD' | 'EUR';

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
  isDefault: boolean;
}

export interface Transaction {
  id: number;
  userId: number;
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  type: TransactionType;
  amount: number; // Entero seguro en pesos COP
  description: string;
  transactionDate: string; // YYYY-MM-DD
}

export interface Budget {
  id: number;
  userId: number;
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

export interface GoalContribution {
  id: number;
  userId: number;
  goalId: number;
  amount: number;
  contributionDate: string;
  note: string;
}

export interface SavingGoal {
  id: number;
  userId: number;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  status: GoalStatus;
  contributions: GoalContribution[];
}

export interface MonthlyTrendPoint {
  period: string;
  yearMonth: string;
  income: number;
  expense: number;
  balance: number;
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
