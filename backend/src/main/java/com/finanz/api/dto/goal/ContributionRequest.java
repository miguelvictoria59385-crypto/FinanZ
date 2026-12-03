package com.finanz.api.dto.goal;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ContributionRequest(
        @NotNull(message = "El monto del aporte es obligatorio.")
        @DecimalMin(value = "0.01", message = "El monto del aporte debe ser mayor que cero.")
        @Digits(integer = 13, fraction = 2, message = "El monto puede tener hasta 13 dígitos enteros y 2 decimales.")
        BigDecimal amount,

        @NotNull(message = "La fecha del aporte es obligatoria.")
        LocalDate contributionDate,

        @Size(max = 255, message = "La nota no puede superar los 255 caracteres.")
        String note
) {
}

