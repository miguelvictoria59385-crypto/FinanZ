package com.finanz.api.dto.auth;

import com.finanz.api.entity.enums.Role;

public record UserProfileResponse(
        Long id,
        String fullName,
        String email,
        Role role,
        String currency
) {
}
