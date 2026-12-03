package com.finanz.api.dto.category;

import com.finanz.api.entity.enums.TransactionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank(message = "El nombre de la categoría es obligatorio.")
        @Size(min = 2, max = 80, message = "El nombre debe tener entre 2 y 80 caracteres.")
        String name,

        @NotNull(message = "El tipo de categoría es obligatorio.")
        TransactionType type,

        @Size(max = 20, message = "El color no puede superar los 20 caracteres.")
        String color,

        @Size(max = 50, message = "El ícono no puede superar los 50 caracteres.")
        String icon
) {
}

