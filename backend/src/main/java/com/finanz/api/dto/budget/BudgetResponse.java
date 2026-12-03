package com.finanz.api.dto.budget;

import java.math.BigDecimal;

public record BudgetResponse(
        Long id,
        Long categoryId,
        String categoryName,
        String categoryColor,
        Integer month,
        Integer year,
        BigDecimal limitAmount,
        BigDecimal spentAmount,
        BigDecimal remainingAmount,
        BigDecimal percentageUsed,
        Integer alertThresholdPct,
        String alertStatus
) {
}

