package com.finanz.api.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "El nombre completo es obligatorio.")
        @Size(min = 2, max = 120, message = "El nombre debe tener entre 2 y 120 caracteres.")
        String fullName,

        @NotBlank(message = "La moneda es obligatoria.")
        @Pattern(regexp = "COP", message = "En FinanZ V1.0 únicamente se admite la moneda COP.")
        String currency
) {
}
