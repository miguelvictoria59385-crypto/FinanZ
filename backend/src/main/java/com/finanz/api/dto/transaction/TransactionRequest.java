package com.finanz.api.dto.transaction;

import com.finanz.api.entity.enums.TransactionType;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record TransactionRequest(
        @NotNull(message = "La categoría es obligatoria.")
        Long categoryId,

        @NotNull(message = "El tipo de transacción es obligatorio.")
        TransactionType type,

        @NotNull(message = "El monto es obligatorio.")
        @DecimalMin(value = "0.01", message = "El monto debe ser mayor que cero.")
        @Digits(integer = 13, fraction = 2, message = "El monto puede tener hasta 13 dígitos enteros y 2 decimales.")
        BigDecimal amount,

        @Size(max = 255, message = "La descripción no puede superar los 255 caracteres.")
        String description,

        @NotNull(message = "La fecha de la transacción es obligatoria.")
        LocalDate transactionDate
) {
}

