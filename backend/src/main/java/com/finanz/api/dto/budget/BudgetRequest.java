package com.finanz.api.dto.budget;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record BudgetRequest(
        Long categoryId,

        @NotNull(message = "El mes es obligatorio.")
        @Min(value = 1, message = "El mes debe estar entre 1 y 12.")
        @Max(value = 12, message = "El mes debe estar entre 1 y 12.")
        Integer month,

        @NotNull(message = "El año es obligatorio.")
        @Min(value = 2000, message = "El año debe ser mayor o igual a 2000.")
        @Max(value = 2100, message = "El año debe ser menor o igual a 2100.")
        Integer year,

        @NotNull(message = "El monto límite es obligatorio.")
        @DecimalMin(value = "0.01", message = "El monto límite debe ser mayor que cero.")
        @Digits(integer = 13, fraction = 2, message = "El monto puede tener hasta 13 dígitos enteros y 2 decimales.")
        BigDecimal limitAmount,

        @Min(value = 1, message = "El umbral de alerta debe estar entre 1 y 100.")
        @Max(value = 100, message = "El umbral de alerta debe estar entre 1 y 100.")
        Integer alertThresholdPct
) {
}

