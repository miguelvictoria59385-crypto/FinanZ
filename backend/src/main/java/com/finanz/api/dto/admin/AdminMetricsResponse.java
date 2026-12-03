package com.finanz.api.dto.admin;

import java.util.List;

public record AdminMetricsResponse(
        long totalUsers,
        long activeUsers,
        long totalBaseCategories,
        long totalTransactions,
        long totalSavingGoals,
        List<TopCategoryMetric> topCategories
) {
}

