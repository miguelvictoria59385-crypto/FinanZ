package com.finanz.api.service;

import com.finanz.api.dto.budget.BudgetAlertResponse;
import com.finanz.api.dto.dashboard.CategoryStatResponse;
import com.finanz.api.dto.dashboard.DashboardSummaryResponse;
import com.finanz.api.dto.dashboard.MonthlyTrendResponse;
import com.finanz.api.dto.dashboard.StatisticsResponse;
import com.finanz.api.dto.transaction.TransactionResponse;
import com.finanz.api.entity.enums.GoalStatus;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.repository.SavingGoalRepository;
import com.finanz.api.repository.TransactionRepository;
import com.finanz.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class DashboardService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final Locale ES_LOCALE = new Locale("es", "ES");

    private final TransactionRepository transactionRepository;
    private final SavingGoalRepository savingGoalRepository;
    private final BudgetService budgetService;
    private final TransactionService transactionService;

    public DashboardService(
            TransactionRepository transactionRepository,
            SavingGoalRepository savingGoalRepository,
            BudgetService budgetService,
            TransactionService transactionService
    ) {
        this.transactionRepository = transactionRepository;
        this.savingGoalRepository = savingGoalRepository;
        this.budgetService = budgetService;
        this.transactionService = transactionService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(Integer month, Integer year) {
        Long userId = SecurityUtils.getCurrentUserId();
        LocalDate now = LocalDate.now();
        int targetMonth = month != null ? month : now.getMonthValue();
        int targetYear = year != null ? year : now.getYear();

        YearMonth ym = YearMonth.of(targetYear, targetMonth);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        BigDecimal allIncome = transactionRepository.sumAmountByUserAndType(userId, TransactionType.INCOME);
        BigDecimal allExpense = transactionRepository.sumAmountByUserAndType(userId, TransactionType.EXPENSE);
        BigDecimal totalBalance = allIncome.subtract(allExpense).setScale(2, RoundingMode.HALF_UP);

        BigDecimal monthlyIncome = transactionRepository
                .sumAmountByUserAndTypeAndDateBetween(userId, TransactionType.INCOME, start, end)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal monthlyExpense = transactionRepository
                .sumAmountByUserAndTypeAndDateBetween(userId, TransactionType.EXPENSE, start, end)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal monthlyNet = monthlyIncome.subtract(monthlyExpense).setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalSaved = savingGoalRepository.sumCurrentAmountByUserId(userId)
                .setScale(2, RoundingMode.HALF_UP);
        long activeGoals = savingGoalRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(g -> g.getStatus() == GoalStatus.IN_PROGRESS)
                .count();

        List<BudgetAlertResponse> alerts = budgetService.getActiveAlerts(targetMonth, targetYear);
        List<TransactionResponse> recent = transactionService.getTransactions(null, null, null, null, null, 0, 5).content();

        return new DashboardSummaryResponse(
                totalBalance,
                monthlyIncome,
                monthlyExpense,
                monthlyNet,
                totalSaved,
                activeGoals,
                alerts,
                recent
        );
    }

    @Transactional(readOnly = true)
    public StatisticsResponse getStatistics(Integer month, Integer year, int monthsBack) {
        Long userId = SecurityUtils.getCurrentUserId();
        LocalDate now = LocalDate.now();
        int targetMonth = month != null ? month : now.getMonthValue();
        int targetYear = year != null ? year : now.getYear();
        int safeMonthsBack = Math.min(Math.max(monthsBack, 1), 12);

        YearMonth ym = YearMonth.of(targetYear, targetMonth);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<CategoryStatResponse> expensesByCategory = buildCategoryStats(userId, TransactionType.EXPENSE, start, end);
        List<CategoryStatResponse> incomesByCategory = buildCategoryStats(userId, TransactionType.INCOME, start, end);

        List<MonthlyTrendResponse> trend = new ArrayList<>();
        for (int i = safeMonthsBack - 1; i >= 0; i--) {
            YearMonth currentYm = ym.minusMonths(i);
            LocalDate mStart = currentYm.atDay(1);
            LocalDate mEnd = currentYm.atEndOfMonth();

            BigDecimal income = transactionRepository
                    .sumAmountByUserAndTypeAndDateBetween(userId, TransactionType.INCOME, mStart, mEnd)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal expense = transactionRepository
                    .sumAmountByUserAndTypeAndDateBetween(userId, TransactionType.EXPENSE, mStart, mEnd)
                    .setScale(2, RoundingMode.HALF_UP);

            String monthName = currentYm.getMonth().getDisplayName(TextStyle.SHORT, ES_LOCALE);
            String label = monthName.substring(0, 1).toUpperCase() + monthName.substring(1) + " " + currentYm.getYear();

            trend.add(new MonthlyTrendResponse(currentYm.getMonthValue(), currentYm.getYear(), label, income, expense));
        }

        return new StatisticsResponse(expensesByCategory, incomesByCategory, trend);
    }

    private List<CategoryStatResponse> buildCategoryStats(Long userId, TransactionType type, LocalDate start, LocalDate end) {
        List<Object[]> rows = transactionRepository.sumByCategoryForUser(userId, type, start, end);
        BigDecimal total = rows.stream()
                .map(r -> (BigDecimal) r[3])
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return rows.stream()
                .map(r -> {
                    Long catId = (Long) r[0];
                    String catName = (String) r[1];
                    String color = (String) r[2];
                    BigDecimal amount = ((BigDecimal) r[3]).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal pct = total.compareTo(BigDecimal.ZERO) > 0
                            ? amount.multiply(HUNDRED).divide(total, 2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
                    return new CategoryStatResponse(catId, catName, color, amount, pct);
                })
                .toList();
    }
}

