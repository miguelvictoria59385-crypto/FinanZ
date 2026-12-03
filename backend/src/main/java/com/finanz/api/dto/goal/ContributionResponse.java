package com.finanz.api.dto.goal;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ContributionResponse(
        Long id,
        Long savingGoalId,
        BigDecimal amount,
        LocalDate contributionDate,
        String note
) {
}

