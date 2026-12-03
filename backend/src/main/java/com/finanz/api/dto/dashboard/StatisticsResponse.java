package com.finanz.api.dto.dashboard;

import java.util.List;

public record StatisticsResponse(
        List<CategoryStatResponse> expensesByCategory,
        List<CategoryStatResponse> incomesByCategory,
        List<MonthlyTrendResponse> monthlyTrend
) {
}

