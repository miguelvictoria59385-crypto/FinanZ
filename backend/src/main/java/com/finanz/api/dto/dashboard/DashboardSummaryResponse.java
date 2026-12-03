package com.finanz.api.dto.dashboard;

import com.finanz.api.dto.budget.BudgetAlertResponse;
import com.finanz.api.dto.transaction.TransactionResponse;

import java.math.BigDecimal;
import java.util.List;

public record DashboardSummaryResponse(
        BigDecimal totalBalance,
        BigDecimal monthlyIncome,
        BigDecimal monthlyExpense,
        BigDecimal monthlyNet,
        BigDecimal totalSavedInGoals,
        long activeGoalsCount,
        List<BudgetAlertResponse> activeAlerts,
        List<TransactionResponse> recentTransactions
) {
}

