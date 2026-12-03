package com.finanz.api.dto.category;

import com.finanz.api.entity.enums.TransactionType;

public record CategoryResponse(
        Long id,
        String name,
        TransactionType type,
        String color,
        String icon,
        boolean isDefault
) {
}

