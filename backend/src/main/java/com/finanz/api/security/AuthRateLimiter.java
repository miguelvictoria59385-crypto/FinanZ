package com.finanz.api.security;

import com.finanz.api.exception.RateLimitExceededException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuthRateLimiter {

    private static final int MAX_ENTRIES = 10_000;
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(5);
    private static final Duration REGISTER_WINDOW = Duration.ofMinutes(15);

    private final boolean enabled;
    private final int maxFailedLoginsPerAccount;
    private final int maxLoginsPerIp;
    private final int maxRegistrationsPerIp;

    private final ConcurrentHashMap<String, WindowCounter> counters = new ConcurrentHashMap<>();

    public AuthRateLimiter(
            @Value("${app.security.rate-limit.enabled:true}") boolean enabled,
            @Value("${app.security.rate-limit.login-max-failed-per-account:5}") int maxFailedLoginsPerAccount,
            @Value("${app.security.rate-limit.login-max-per-ip:20}") int maxLoginsPerIp,
            @Value("${app.security.rate-limit.register-max-per-ip:5}") int maxRegistrationsPerIp
    ) {
        this.enabled = enabled;
        this.maxFailedLoginsPerAccount = maxFailedLoginsPerAccount;
        this.maxLoginsPerIp = maxLoginsPerIp;
        this.maxRegistrationsPerIp = maxRegistrationsPerIp;
    }

    public void checkLoginAllowed(String normalizedEmail, String clientIp) {
        if (!enabled) {
            return;
        }
        long now = System.currentTimeMillis();
        evictIfNeeded(now);

        String ipKey = "login:ip:" + clientIp;
        checkAndIncrement(ipKey, maxLoginsPerIp, LOGIN_WINDOW.toMillis(), now);

        String accountOnlyKey = "login:account:" + normalizedEmail;
        WindowCounter accountCounter = counters.get(accountOnlyKey);
        if (accountCounter != null) {
            long retryAfter = accountCounter.remainingSecondsIfBlocked(maxFailedLoginsPerAccount, now);
            if (retryAfter > 0) {
                throw new RateLimitExceededException(
                        "Demasiados intentos fallidos de inicio de sesión. Intenta nuevamente más tarde.",
                        retryAfter
                );
            }
        }

        String accountIpKey = "login:fail:" + normalizedEmail + ":" + clientIp;
        WindowCounter failCounter = counters.get(accountIpKey);
        if (failCounter != null) {
            long retryAfter = failCounter.remainingSecondsIfBlocked(maxFailedLoginsPerAccount, now);
            if (retryAfter > 0) {
                throw new RateLimitExceededException(
                        "Demasiados intentos fallidos de inicio de sesión. Intenta nuevamente más tarde.",
                        retryAfter
                );
            }
        }
    }

    public void recordLoginFailure(String normalizedEmail, String clientIp) {
        if (!enabled) {
            return;
        }
        long now = System.currentTimeMillis();
        evictIfNeeded(now);
        incrementFailureCounter("login:account:" + normalizedEmail, now);
        incrementFailureCounter("login:fail:" + normalizedEmail + ":" + clientIp, now);
    }

    private void incrementFailureCounter(String key, long now) {
        counters.compute(key, (k, existing) -> {
            if (existing == null || existing.isExpired(now)) {
                return new WindowCounter(1, now + LOGIN_WINDOW.toMillis());
            }
            existing.increment();
            return existing;
        });
    }

    public void recordLoginSuccess(String normalizedEmail, String clientIp) {
        if (!enabled) {
            return;
        }
        counters.remove("login:account:" + normalizedEmail);
        counters.remove("login:fail:" + normalizedEmail + ":" + clientIp);
    }

    public void checkRegisterAllowed(String clientIp) {
        if (!enabled) {
            return;
        }
        long now = System.currentTimeMillis();
        evictIfNeeded(now);
        String ipKey = "register:ip:" + clientIp;
        checkAndIncrement(ipKey, maxRegistrationsPerIp, REGISTER_WINDOW.toMillis(), now);
    }

    public void resetAll() {
        counters.clear();
    }

    private void checkAndIncrement(String key, int maxAttempts, long windowMs, long now) {
        final long[] retryAfterHolder = {0L};
        counters.compute(key, (k, existing) -> {
            if (existing == null || existing.isExpired(now)) {
                return new WindowCounter(1, now + windowMs);
            }
            if (existing.count >= maxAttempts) {
                retryAfterHolder[0] = Math.max(1L, (existing.expiresAtMs - now + 999L) / 1000L);
                return existing;
            }
            existing.increment();
            return existing;
        });
        if (retryAfterHolder[0] > 0) {
            throw new RateLimitExceededException(
                    "Demasiadas solicitudes de autenticación. Espera unos minutos antes de reintentar.",
                    retryAfterHolder[0]
            );
        }
    }

    private void evictIfNeeded(long now) {
        if (counters.size() < MAX_ENTRIES) {
            return;
        }
        Iterator<Map.Entry<String, WindowCounter>> it = counters.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, WindowCounter> entry = it.next();
            if (entry.getValue().isExpired(now)) {
                it.remove();
            }
        }
        if (counters.size() >= MAX_ENTRIES) {
            counters.clear();
        }
    }

    private static final class WindowCounter {
        private int count;
        private final long expiresAtMs;

        private WindowCounter(int count, long expiresAtMs) {
            this.count = count;
            this.expiresAtMs = expiresAtMs;
        }

        private boolean isExpired(long now) {
            return now >= expiresAtMs;
        }

        private void increment() {
            this.count++;
        }

        private long remainingSecondsIfBlocked(int limit, long now) {
            if (isExpired(now) || count < limit) {
                return 0L;
            }
            return Math.max(1L, (expiresAtMs - now + 999L) / 1000L);
        }
    }
}

