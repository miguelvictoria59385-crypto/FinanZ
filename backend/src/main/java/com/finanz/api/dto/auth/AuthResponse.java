package com.finanz.api.dto.auth;

public record AuthResponse(
        String token,
        UserProfileResponse user
) {
}

