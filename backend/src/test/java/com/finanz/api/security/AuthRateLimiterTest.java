package com.finanz.api.security;

import com.finanz.api.exception.RateLimitExceededException;
import org.junit.jupiter.api.Test;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthRateLimiterTest {

    @Test
    void shouldEnforceIndependentNormalizedAccountLimitAcrossMultipleIpsAndResetOnSuccess() {
        AuthRateLimiter limiter = new AuthRateLimiter(true, 5, 20, 5);
        String email = "victim@finanz.app";

        // 5 failed attempts from 5 different IPs still block the normalized account
        for (int i = 0; i < 5; i++) {
            String ip = "203.0.113." + (10 + i);
            limiter.checkLoginAllowed(email, ip);
            limiter.recordLoginFailure(email, ip);
        }

        assertThatThrownBy(() -> limiter.checkLoginAllowed(email, "203.0.113.99"))
                .isInstanceOf(RateLimitExceededException.class)
                .satisfies(ex -> assertThat(((RateLimitExceededException) ex).getRetryAfterSeconds()).isGreaterThan(0));

        // Successful login clears account counter
        limiter.recordLoginSuccess(email, "203.0.113.10");
        limiter.checkLoginAllowed(email, "203.0.113.99");
    }

    @Test
    void shouldEnforceLoginIpLimitAndRegisterIpLimit() {
        AuthRateLimiter limiter = new AuthRateLimiter(true, 5, 20, 5);
        String ip = "203.0.113.99";

        for (int i = 0; i < 20; i++) {
            limiter.checkLoginAllowed("user" + i + "@finanz.app", ip);
        }
        assertThatThrownBy(() -> limiter.checkLoginAllowed("user21@finanz.app", ip))
                .isInstanceOf(RateLimitExceededException.class);

        for (int i = 0; i < 5; i++) {
            limiter.checkRegisterAllowed(ip);
        }
        assertThatThrownBy(() -> limiter.checkRegisterAllowed(ip))
                .isInstanceOf(RateLimitExceededException.class);

        limiter.checkRegisterAllowed("203.0.113.100");
    }

    @Test
    void shouldBeThreadSafeUnderConcurrentRequests() throws InterruptedException {
        AuthRateLimiter limiter = new AuthRateLimiter(true, 5, 10, 5);
        String ip = "198.51.100.44";
        int threads = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(threads);
        AtomicInteger allowed = new AtomicInteger();
        AtomicInteger blocked = new AtomicInteger();

        for (int i = 0; i < threads; i++) {
            final int idx = i;
            pool.submit(() -> {
                try {
                    startLatch.await();
                    limiter.checkLoginAllowed("concurrent" + idx + "@finanz.app", ip);
                    allowed.incrementAndGet();
                } catch (RateLimitExceededException ex) {
                    blocked.incrementAndGet();
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        startLatch.countDown();
        doneLatch.await();
        pool.shutdown();

        assertThat(allowed.get()).isEqualTo(10);
        assertThat(blocked.get()).isEqualTo(10);
    }
}
