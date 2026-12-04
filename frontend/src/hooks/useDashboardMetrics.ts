import { useMemo } from 'react';
import { useFinanz } from '../context/FinanzContext';
import { mapPeriodToApiParams } from '../services/mappers';
import { CategoryDistributionPoint, MonthlyTrendPoint } from '../types/finance';
import { calculateMoneyPercentage, subtractMoney, sumMoney } from '../utils/money';
import {
  formatYearMonthKey,
  getDateRangeForPeriod,
  getReferenceYearMonth,
  isIsoDateInRange,
  listYearMonthsInPeriod,
  shiftYearMonth,
} from '../utils/period';

export function useDashboardMetrics() {
  const {
    isDemoMode,
    user,
    transactions,
    savingGoals,
    budgets,
    selectedPeriod,
    dashboardSummary,
    dashboardEvolution,
    dashboardExpensesByCategory,
    statisticsSummary,
    statisticsExpensesByCategory,
    statisticsIncomesByCategory,
    statisticsEvolution,
  } = useFinanz();

  return useMemo(() => {
    const range = getDateRangeForPeriod(selectedPeriod);

    if (!isDemoMode) {
      const { months } = mapPeriodToApiParams(selectedPeriod);
      const isSingleMonth = months === 1;

      const summary = dashboardSummary ?? statisticsSummary;
      const evolution = dashboardEvolution.length > 0 ? dashboardEvolution : statisticsEvolution.slice(-months);

      const totalIncome = isSingleMonth
        ? (summary?.monthlyIncome ?? 0)
        : sumMoney(evolution.map((m) => m.income));
      const totalExpense = isSingleMonth
        ? (summary?.monthlyExpense ?? 0)
        : sumMoney(evolution.map((m) => m.expense));
      const periodBalance = isSingleMonth
        ? (summary?.monthlyNet ?? 0)
        : subtractMoney(totalIncome, totalExpense);
      const availableBalance = summary?.totalBalance ?? periodBalance;
      const netSavings = Math.max(periodBalance, 0);
      const savingsRate = calculateMoneyPercentage(netSavings, totalIncome);

      const expenseByCategory: CategoryDistributionPoint[] =
        dashboardExpensesByCategory.length > 0
          ? dashboardExpensesByCategory
          : statisticsExpensesByCategory;

      const statEvolution = statisticsEvolution.slice(-months);
      const prevMonth = statisticsEvolution.length >= 2
        ? statisticsEvolution[statisticsEvolution.length - 2]
        : { income: 0, expense: 0 };
      const curMonth = statisticsEvolution.length >= 1
        ? statisticsEvolution[statisticsEvolution.length - 1]
        : { income: 0, expense: 0 };

      const recentTransactions = summary?.recentTransactions ?? [];
      const totalSavedInGoals =
        summary?.totalSavedInGoals ?? sumMoney(savingGoals.map((g) => g.currentAmount));
      const alertBudgets = budgets.filter((b) => b.alertStatus !== 'NORMAL');

      return {
        range,
        periodTxs: recentTransactions,
        transactionCount: recentTransactions.length,
        totalIncome,
        totalExpense,
        availableBalance,
        periodBalance,
        netSavings,
        savingsRate,
        expenseByCategory,
        incomeByCategory: statisticsIncomesByCategory,
        monthlyEvolution: evolution,
        statisticsMonthlyEvolution: statEvolution,
        periodComparison: [
          { name: 'Mes anterior', income: prevMonth.income, expense: prevMonth.expense },
          { name: 'Este mes', income: curMonth.income, expense: curMonth.expense },
        ],
        totalSavedInGoals,
        alertBudgets,
        activeAlerts: summary?.activeAlerts ?? [],
      };
    }

    // --- Explicit Demo Mode fallback ---
    const userTxs = transactions.filter((tx) => tx.userId === user.id);
    const periodTxs = userTxs
      .filter((tx) => isIsoDateInRange(tx.transactionDate, range))
      .sort((a, b) => (b.transactionDate > a.transactionDate ? 1 : -1));

    const totalIncome = sumMoney(periodTxs.filter((t) => t.type === 'INCOME').map((t) => t.amount));
    const totalExpense = sumMoney(periodTxs.filter((t) => t.type === 'EXPENSE').map((t) => t.amount));
    const availableBalance = subtractMoney(totalIncome, totalExpense);
    const netSavings = Math.max(availableBalance, 0);
    const savingsRate = calculateMoneyPercentage(netSavings, totalIncome);

    const categoryMap = new Map<string, CategoryDistributionPoint>();
    periodTxs
      .filter((t) => t.type === 'EXPENSE')
      .forEach((t) => {
        const cur = categoryMap.get(t.categoryName);
        if (cur) {
          cur.value = sumMoney([cur.value, t.amount]);
        } else {
          categoryMap.set(t.categoryName, {
            categoryId: t.categoryId,
            name: t.categoryName,
            value: t.amount,
            color: t.categoryColor,
            percentage: 0,
          });
        }
      });

    const expenseByCategory = Array.from(categoryMap.values())
      .map((item) => ({
        ...item,
        percentage: calculateMoneyPercentage(item.value, totalExpense),
      }))
      .sort((a, b) => b.value - a.value);

    const months = listYearMonthsInPeriod(selectedPeriod);
    const monthlyEvolution: MonthlyTrendPoint[] = months.map((m) => {
      const mTxs = userTxs.filter((t) => t.transactionDate.startsWith(m.key));
      const inc = sumMoney(mTxs.filter((t) => t.type === 'INCOME').map((t) => t.amount));
      const exp = sumMoney(mTxs.filter((t) => t.type === 'EXPENSE').map((t) => t.amount));
      return {
        period: m.label,
        yearMonth: m.key,
        income: inc,
        expense: exp,
        balance: subtractMoney(inc, exp),
      };
    });

    const { year, month } = getReferenceYearMonth();
    const curKey = formatYearMonthKey(year, month);
    const prevYm = shiftYearMonth(year, month, -1);
    const prevKey = formatYearMonthKey(prevYm.year, prevYm.month);

    const curMonthIncome = sumMoney(
      userTxs.filter((t) => t.type === 'INCOME' && t.transactionDate.startsWith(curKey)).map((t) => t.amount)
    );
    const curMonthExpense = sumMoney(
      userTxs.filter((t) => t.type === 'EXPENSE' && t.transactionDate.startsWith(curKey)).map((t) => t.amount)
    );
    const prevMonthIncome = sumMoney(
      userTxs.filter((t) => t.type === 'INCOME' && t.transactionDate.startsWith(prevKey)).map((t) => t.amount)
    );
    const prevMonthExpense = sumMoney(
      userTxs.filter((t) => t.type === 'EXPENSE' && t.transactionDate.startsWith(prevKey)).map((t) => t.amount)
    );

    const totalSavedInGoals = sumMoney(savingGoals.map((g) => g.currentAmount));
    const alertBudgets = budgets.filter((b) => b.alertStatus !== 'NORMAL');

    return {
      range,
      periodTxs,
      transactionCount: periodTxs.length,
      totalIncome,
      totalExpense,
      availableBalance,
      periodBalance: availableBalance,
      netSavings,
      savingsRate,
      expenseByCategory,
      incomeByCategory: [],
      monthlyEvolution,
      statisticsMonthlyEvolution: monthlyEvolution,
      periodComparison: [
        { name: 'Mes anterior', income: prevMonthIncome, expense: prevMonthExpense },
        { name: 'Este mes', income: curMonthIncome, expense: curMonthExpense },
      ],
      totalSavedInGoals,
      alertBudgets,
      activeAlerts: [],
    };
  }, [
    isDemoMode,
    user.id,
    transactions,
    savingGoals,
    budgets,
    selectedPeriod,
    dashboardSummary,
    dashboardEvolution,
    dashboardExpensesByCategory,
    statisticsSummary,
    statisticsExpensesByCategory,
    statisticsIncomesByCategory,
    statisticsEvolution,
  ]);
}
