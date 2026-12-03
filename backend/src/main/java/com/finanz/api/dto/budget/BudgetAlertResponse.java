package com.finanz.api.dto.budget;

import java.math.BigDecimal;

public record BudgetAlertResponse(
        Long budgetId,
        String label,
        BigDecimal limitAmount,
        BigDecimal spentAmount,
        BigDecimal percentageUsed,
        Integer alertThresholdPct,
        String alertStatus,
        String message
) {
}

