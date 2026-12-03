import { useMemo } from 'react';
import { useFinanz } from '../context/FinanzContext';
import { MonthlyTrendPoint } from '../types/finance';
import { calculateMoneyPercentage, subtractMoney, sumMoney } from '../utils/money';
import {
  getDateRangeForPeriod,
  getReferenceYearMonth,
  isIsoDateInRange,
  listYearMonthsInPeriod,
  shiftYearMonth,
  formatYearMonthKey,
} from '../utils/period';

export function useDashboardMetrics() {
  const { user, transactions, savingGoals, budgets, selectedPeriod } = useFinanz();

  return useMemo(() => {
    const userTxs = transactions.filter((tx) => tx.userId === user.id);
    const range = getDateRangeForPeriod(selectedPeriod);
    const periodTxs = userTxs
      .filter((tx) => isIsoDateInRange(tx.transactionDate, range))
      .sort((a, b) => (b.transactionDate > a.transactionDate ? 1 : -1));

    const totalIncome = sumMoney(
      periodTxs.filter((t) => t.type === 'INCOME').map((t) => t.amount)
    );
    const totalExpense = sumMoney(
      periodTxs.filter((t) => t.type === 'EXPENSE').map((t) => t.amount)
    );
    const availableBalance = subtractMoney(totalIncome, totalExpense);
    const netSavings = Math.max(availableBalance, 0);
    const savingsRate = calculateMoneyPercentage(netSavings, totalIncome);

    // Gastos por categoría dentro del periodo seleccionado
    const categoryMap = new Map<string, { name: string; value: number; color: string; percentage: number }>();
    periodTxs
      .filter((t) => t.type === 'EXPENSE')
      .forEach((t) => {
        const cur = categoryMap.get(t.categoryName);
        if (cur) {
          cur.value = sumMoney([cur.value, t.amount]);
        } else {
          categoryMap.set(t.categoryName, {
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

    // Serie mensual dinámica calculada desde los movimientos reales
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

    // Comparación mes actual vs mes anterior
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
      netSavings,
      savingsRate,
      expenseByCategory,
      monthlyEvolution,
      periodComparison: [
        { name: 'Mes anterior', income: prevMonthIncome, expense: prevMonthExpense },
        { name: 'Este mes', income: curMonthIncome, expense: curMonthExpense },
      ],
      totalSavedInGoals,
      alertBudgets,
    };
  }, [user.id, transactions, savingGoals, budgets, selectedPeriod]);
}

