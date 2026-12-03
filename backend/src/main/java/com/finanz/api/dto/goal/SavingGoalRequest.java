package com.finanz.api.dto.goal;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record SavingGoalRequest(
        @NotBlank(message = "El nombre de la meta es obligatorio.")
        @Size(min = 2, max = 120, message = "El nombre debe tener entre 2 y 120 caracteres.")
        String name,

        @NotNull(message = "El monto objetivo es obligatorio.")
        @DecimalMin(value = "0.01", message = "El monto objetivo debe ser mayor que cero.")
        @Digits(integer = 13, fraction = 2, message = "El monto puede tener hasta 13 dígitos enteros y 2 decimales.")
        BigDecimal targetAmount,

        LocalDate deadline
) {
}

