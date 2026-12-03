package com.finanz.api.dto.goal;

import com.finanz.api.entity.enums.GoalStatus;
import java.math.BigDecimal;
import java.time.LocalDate;

public record SavingGoalResponse(
        Long id,
        String name,
        BigDecimal targetAmount,
        BigDecimal currentAmount,
        BigDecimal percentageCompleted,
        LocalDate deadline,
        GoalStatus status
) {
}

