package com.finanz.api.security;

import com.finanz.api.exception.RateLimitExceededException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthRateLimiterTest {

    @Test
    void shouldBlockLoginAfterMaxFailedAttemptsAndResetOnSuccess() {
        AuthRateLimiter limiter = new AuthRateLimiter(true, 5, 20, 5);
        String email = "victim@finanz.app";
        String ip = "203.0.113.50";

        for (int i = 0; i < 5; i++) {
            limiter.checkLoginAllowed(email, ip);
            limiter.recordLoginFailure(email, ip);
        }

        assertThatThrownBy(() -> limiter.checkLoginAllowed(email, ip))
                .isInstanceOf(RateLimitExceededException.class)
                .satisfies(ex -> assertThat(((RateLimitExceededException) ex).getRetryAfterSeconds()).isGreaterThan(0));

        // Successful login clears failed counter
        limiter.recordLoginSuccess(email, ip);
        limiter.checkLoginAllowed(email, ip);
    }

    @Test
    void shouldBlockRegisterAfterMaxAttemptsPerIp() {
        AuthRateLimiter limiter = new AuthRateLimiter(true, 5, 20, 5);
        String ip = "203.0.113.99";

        for (int i = 0; i < 5; i++) {
            limiter.checkRegisterAllowed(ip);
        }

        assertThatThrownBy(() -> limiter.checkRegisterAllowed(ip))
                .isInstanceOf(RateLimitExceededException.class);

        // Different IP is still allowed
        limiter.checkRegisterAllowed("203.0.113.100");
    }
}

