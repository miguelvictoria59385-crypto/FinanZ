import {
  BudgetAlertItem,
  BudgetAlertResponseDto,
  BudgetResponseDto,
  BudgetWithUsage,
  Category,
  CategoryDistributionPoint,
  CategoryResponseDto,
  CategoryStatResponseDto,
  ContributionResponseDto,
  CurrencyCode,
  DashboardSummaryData,
  DashboardSummaryResponseDto,
  GoalContribution,
  MonthlyTrendPoint,
  MonthlyTrendResponseDto,
  PageResponseDto,
  PaginatedTransactionsResult,
  PeriodFilterKey,
  SavingGoal,
  SavingGoalResponseDto,
  Transaction,
  TransactionResponseDto,
  UserProfile,
  UserProfileResponseDto,
} from '../types/finance';
import { parseBigDecimalValue, subtractMoney } from '../utils/money';
import { getReferenceYearMonth, shiftYearMonth } from '../utils/period';

export function computeAvatarInitials(fullName: string): string {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  return initials || 'FZ';
}

export function normalizeCurrency(currency?: string | null): CurrencyCode {
  const upper = (currency || 'COP').toUpperCase();
  if (upper === 'USD' || upper === 'EUR' || upper === 'COP') {
    return upper;
  }
  return 'COP';
}

export function normalizeIsoDate(value: string | null | undefined): string {
  if (!value) return '';
  // LocalDate from Spring Boot is YYYY-MM-DD; strip any time part if ever present
  return value.slice(0, 10);
}

export function mapUserProfile(dto: UserProfileResponseDto, previous?: Partial<UserProfile>): UserProfile {
  return {
    id: dto.id,
    fullName: dto.fullName,
    email: dto.email,
    role: dto.role,
    currency: normalizeCurrency(dto.currency),
    university: previous?.university ?? '',
    avatarInitials: computeAvatarInitials(dto.fullName),
  };
}

export function mapCategory(dto: CategoryResponseDto): Category {
  return {
    id: dto.id,
    name: dto.name,
    type: dto.type,
    color: dto.color || '#6366F1',
    icon: dto.icon || 'tag',
    isDefault: Boolean(dto.isDefault),
  };
}

export function mapTransaction(dto: TransactionResponseDto, userId?: number): Transaction {
  return {
    id: dto.id,
    userId,
    categoryId: dto.categoryId,
    categoryName: dto.categoryName,
    categoryColor: dto.categoryColor || '#64748B',
    type: dto.type,
    amount: parseBigDecimalValue(dto.amount),
    description: dto.description ?? '',
    transactionDate: normalizeIsoDate(dto.transactionDate),
    createdAt: dto.createdAt,
  };
}

export function mapTransactionPage(
  dto: PageResponseDto<TransactionResponseDto>,
  userId?: number
): PaginatedTransactionsResult {
  return {
    content: (dto.content || []).map((item) => mapTransaction(item, userId)),
    page: dto.page ?? 0,
    size: dto.size ?? 10,
    totalElements: dto.totalElements ?? 0,
    totalPages: Math.max(dto.totalPages ?? 0, 1),
  };
}

export function mapBudget(dto: BudgetResponseDto, userId?: number): BudgetWithUsage {
  return {
    id: dto.id,
    userId,
    categoryId: dto.categoryId ?? null,
    categoryName: dto.categoryName ?? null,
    categoryColor: dto.categoryColor ?? null,
    month: dto.month,
    year: dto.year,
    limitAmount: parseBigDecimalValue(dto.limitAmount),
    spentAmount: parseBigDecimalValue(dto.spentAmount),
    remainingAmount: parseBigDecimalValue(dto.remainingAmount),
    percentageUsed: parseBigDecimalValue(dto.percentageUsed),
    alertThresholdPct: dto.alertThresholdPct,
    alertStatus: dto.alertStatus,
  };
}

export function mapBudgetAlert(dto: BudgetAlertResponseDto): BudgetAlertItem {
  return {
    budgetId: dto.budgetId,
    label: dto.label,
    limitAmount: parseBigDecimalValue(dto.limitAmount),
    spentAmount: parseBigDecimalValue(dto.spentAmount),
    percentageUsed: parseBigDecimalValue(dto.percentageUsed),
    alertThresholdPct: dto.alertThresholdPct,
    alertStatus: dto.alertStatus,
    message: dto.message,
  };
}

export function mapContribution(dto: ContributionResponseDto, userId?: number): GoalContribution {
  return {
    id: dto.id,
    userId,
    goalId: dto.savingGoalId,
    amount: parseBigDecimalValue(dto.amount),
    contributionDate: normalizeIsoDate(dto.contributionDate),
    note: dto.note?.trim() || 'Aporte a meta',
  };
}

export function mapSavingGoal(
  dto: SavingGoalResponseDto,
  existingContributions: GoalContribution[] = [],
  userId?: number
): SavingGoal {
  return {
    id: dto.id,
    userId,
    name: dto.name,
    targetAmount: parseBigDecimalValue(dto.targetAmount),
    currentAmount: parseBigDecimalValue(dto.currentAmount),
    percentageCompleted: parseBigDecimalValue(dto.percentageCompleted),
    deadline: dto.deadline ? normalizeIsoDate(dto.deadline) : null,
    status: dto.status,
    contributions: existingContributions,
  };
}

export function mapMonthlyTrend(dto: MonthlyTrendResponseDto): MonthlyTrendPoint {
  const income = parseBigDecimalValue(dto.income);
  const expense = parseBigDecimalValue(dto.expense);
  return {
    period: dto.label,
    yearMonth: `${dto.year}-${String(dto.month).padStart(2, '0')}`,
    month: dto.month,
    year: dto.year,
    income,
    expense,
    balance: subtractMoney(income, expense),
  };
}

export function mapCategoryStat(dto: CategoryStatResponseDto): CategoryDistributionPoint {
  return {
    categoryId: dto.categoryId,
    name: dto.categoryName,
    value: parseBigDecimalValue(dto.totalAmount),
    color: dto.color || '#64748B',
    percentage: parseBigDecimalValue(dto.percentage),
  };
}

export function mapDashboardSummary(
  dto: DashboardSummaryResponseDto,
  userId?: number
): DashboardSummaryData {
  return {
    totalBalance: parseBigDecimalValue(dto.totalBalance),
    monthlyIncome: parseBigDecimalValue(dto.monthlyIncome),
    monthlyExpense: parseBigDecimalValue(dto.monthlyExpense),
    monthlyNet: parseBigDecimalValue(dto.monthlyNet),
    totalSavedInGoals: parseBigDecimalValue(dto.totalSavedInGoals),
    activeGoalsCount: dto.activeGoalsCount ?? 0,
    activeAlerts: (dto.activeAlerts || []).map(mapBudgetAlert),
    recentTransactions: (dto.recentTransactions || []).map((tx) => mapTransaction(tx, userId)),
  };
}

export function mapPeriodToApiParams(
  period: PeriodFilterKey,
  ref = getReferenceYearMonth()
): { month: number; year: number; months: number } {
  if (period === 'THIS_MONTH') {
    return { month: ref.month, year: ref.year, months: 1 };
  }
  if (period === 'LAST_MONTH') {
    const prev = shiftYearMonth(ref.year, ref.month, -1);
    return { month: prev.month, year: prev.year, months: 1 };
  }
  if (period === 'LAST_3_MONTHS') {
    return { month: ref.month, year: ref.year, months: 3 };
  }
  if (period === 'LAST_6_MONTHS') {
    return { month: ref.month, year: ref.year, months: 6 };
  }
  // THIS_YEAR
  return { month: ref.month, year: ref.year, months: ref.month };
}
