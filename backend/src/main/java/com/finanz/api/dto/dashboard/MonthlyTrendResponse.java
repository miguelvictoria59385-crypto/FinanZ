package com.finanz.api.dto.dashboard;

import java.math.BigDecimal;

public record MonthlyTrendResponse(
        int month,
        int year,
        String label,
        BigDecimal income,
        BigDecimal expense
) {
}

