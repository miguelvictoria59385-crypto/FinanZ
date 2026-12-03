package com.finanz.api.dto.dashboard;

import java.math.BigDecimal;

public record CategoryStatResponse(
        Long categoryId,
        String categoryName,
        String color,
        BigDecimal totalAmount,
        BigDecimal percentage
) {
}

