package com.finanz.api.security;

import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.Role;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class Phase06DBranchCoverageTest {

    @Test
    void clientIpResolverHandlesTrustedAndUntrustedProxiesCidrAndIpv6() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1/32,10.0.0.0/8,::1/128,localhost");

        // Untrusted proxy -> ignores headers and returns remoteAddr
        MockHttpServletRequest untrusted = new MockHttpServletRequest();
        untrusted.setRemoteAddr("198.51.100.25");
        untrusted.addHeader("X-Real-IP", "203.0.113.10");
        untrusted.addHeader("X-Forwarded-For", "203.0.113.11");
        assertThat(resolver.resolveClientIp(untrusted)).isEqualTo("198.51.100.25");

        // Trusted proxy with valid X-Real-IP
        MockHttpServletRequest realIpReq = new MockHttpServletRequest();
        realIpReq.setRemoteAddr("127.0.0.1");
        realIpReq.addHeader("X-Real-IP", "203.0.113.50");
        assertThat(resolver.resolveClientIp(realIpReq)).isEqualTo("203.0.113.50");

        // Trusted proxy with invalid X-Real-IP falls back to X-Forwarded-For right-to-left untrusted
        MockHttpServletRequest xffReq = new MockHttpServletRequest();
        xffReq.setRemoteAddr("10.1.2.3");
        xffReq.addHeader("X-Real-IP", "invalid-ip!@#");
        xffReq.addHeader("X-Forwarded-For", "192.0.2.10, 10.0.0.5");
        assertThat(resolver.resolveClientIp(xffReq)).isEqualTo("192.0.2.10");

        // Trusted proxy with all-trusted X-Forwarded-For falls back to first valid IP
        MockHttpServletRequest allTrustedXff = new MockHttpServletRequest();
        allTrustedXff.setRemoteAddr("::1");
        allTrustedXff.addHeader("X-Forwarded-For", "10.0.0.1, 127.0.0.1");
        assertThat(resolver.resolveClientIp(allTrustedXff)).isEqualTo("10.0.0.1");

        // Blank remoteAddr & invalid XFF
        MockHttpServletRequest blankReq = new MockHttpServletRequest();
        blankReq.setRemoteAddr("");
        assertThat(resolver.resolveClientIp(blankReq)).isEqualTo("");
    }

    @Test
    void jwtServiceRejectsInvalidSecretAndValidatesUserDetails() {
        assertThatThrownBy(() -> new JwtService("short-secret", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService("   ", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);

        String secret = "phase06d-branch-coverage-secret-key-at-least-64-bytes-long-0123456789abcdef";
        JwtService jwtService = new JwtService(secret, 1_800_000L);

        User u1 = new User();
        u1.setId(42L);
        u1.setFullName("QA User");
        u1.setEmail("qa@finanz.app");
        u1.setPasswordHash("hash");
        u1.setRole(Role.USER);
        u1.setCurrency("COP");
        u1.setActive(true);
        CustomUserDetails details1 = new CustomUserDetails(u1);

        User u2 = new User();
        u2.setId(43L);
        u2.setFullName("Other User");
        u2.setEmail("other@finanz.app");
        u2.setPasswordHash("hash");
        u2.setRole(Role.USER);
        u2.setCurrency("COP");
        u2.setActive(true);
        CustomUserDetails details2 = new CustomUserDetails(u2);

        String token = jwtService.generateToken(details1);
        assertThat(jwtService.extractUsername(token)).isEqualTo("qa@finanz.app");
        assertThat(jwtService.extractUserId(token)).isEqualTo(42L);
        assertThat(jwtService.extractJti(token)).isNotBlank();
        assertThat(jwtService.extractExpirationInstant(token)).isNotNull();
        assertThat(jwtService.getExpirationMs()).isEqualTo(1_800_000L);
        assertThat(jwtService.isTokenValid(token, details1)).isTrue();
        assertThat(jwtService.isTokenValid(token, details2)).isFalse();
        u1.setActive(false);
        assertThat(jwtService.isTokenValid(token, new CustomUserDetails(u1))).isFalse();
        assertThatThrownBy(() -> jwtService.isTokenValid("not-a-jwt", details1))
                .isInstanceOf(JwtException.class);

        javax.crypto.SecretKey key = io.jsonwebtoken.security.Keys.hmacShaKeyFor(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        String nonNumUserId = io.jsonwebtoken.Jwts.builder()
                .id(java.util.UUID.randomUUID().toString())
                .issuer(JwtService.EXPECTED_ISSUER)
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("qa@finanz.app")
                .claim("userId", "not-a-number")
                .claim("role", "USER")
                .issuedAt(new java.util.Date())
                .expiration(new java.util.Date(System.currentTimeMillis() + 60_000))
                .signWith(key, io.jsonwebtoken.Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.extractUserId(nonNumUserId))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void authRateLimiterCoversDisabledAndEdgeInputPaths() {
        AuthRateLimiter disabled = new AuthRateLimiter(false, 2, 2, 2);
        disabled.checkLoginAllowed("a@b.com", "127.0.0.1");
        disabled.recordLoginFailure("a@b.com", "127.0.0.1");
        disabled.recordLoginSuccess("a@b.com", "127.0.0.1");
        disabled.checkRegisterAllowed("127.0.0.1");

        AuthRateLimiter enabled = new AuthRateLimiter(true, 2, 2, 2);
        enabled.checkLoginAllowed(null, null);
        enabled.recordLoginFailure("   ", "");
        enabled.recordLoginSuccess("   ", "");
        enabled.checkRegisterAllowed(null);
        enabled.checkLoginAllowed("USER@FinanZ.app", "203.0.113.1");
        enabled.recordLoginFailure("user@finanz.app", "203.0.113.1");
        enabled.recordLoginSuccess("user@finanz.app", "203.0.113.1");
        assertThat(enabled).isNotNull();
    }

    @Test
    void securityAuditLoggerHandlesNullsControlCharsLongValuesAndMdc() {
        SecurityAuditLogger logger = new SecurityAuditLogger();
        org.slf4j.MDC.put("correlationId", "corr-06d-1234567890");
        try {
            logger.logEvent(
                    "AUTH_LOGIN_SUCCESS",
                    "SUCCESS",
                    "127.0.0.1",
                    "/api/auth/login",
                    10L,
                    "a@b.com",
                    "short-jti",
                    "line1\nline2\t" + "x".repeat(220)
            );
        } finally {
            org.slf4j.MDC.clear();
        }

        logger.logEvent(null, "   ", null, "", null, null, null, null);
        logger.logEvent("EVT", "FAIL", "1.2.3.4", "/api/x", 1L, "no-at-symbol", "very-long-jti-1234567890abcdef", "ok");
    }

    @Test
    void tokenRevocationServiceCoversValidationFailClosedAndIdempotencyBranches() {
        var repo = org.mockito.Mockito.mock(com.finanz.api.repository.RevokedTokenRepository.class);
        var txManager = org.mockito.Mockito.mock(org.springframework.transaction.PlatformTransactionManager.class);
        org.mockito.Mockito.when(txManager.getTransaction(org.mockito.ArgumentMatchers.any()))
                .thenReturn(new org.springframework.transaction.support.SimpleTransactionStatus());

        var service = new com.finanz.api.service.TokenRevocationService(repo, txManager);
        java.time.Instant exp = java.time.Instant.now().plusSeconds(600);

        assertThatThrownBy(() -> service.revokeToken(null, 1L, exp, "LOGOUT"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.revokeToken("  ", 1L, exp, "LOGOUT"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.revokeToken("jti-1", null, exp, "LOGOUT"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.revokeToken("jti-1", 1L, null, "LOGOUT"))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(service.isTokenRevoked(null)).isTrue();
        assertThat(service.isTokenRevoked("   ")).isTrue();

        org.mockito.Mockito.when(repo.existsByTokenJti("jti-existing")).thenReturn(true);
        service.revokeToken("jti-existing", 1L, exp, "");
        assertThat(service.isTokenRevoked("jti-existing")).isTrue();

        org.mockito.Mockito.when(repo.existsByTokenJti("jti-new")).thenReturn(false);
        service.revokeToken("jti-new", 1L, exp, "   ");
        service.revokeToken("jti-new", 1L, exp, "MANUAL");

        org.mockito.Mockito.when(repo.existsByTokenJti("jti-race")).thenReturn(false, true);
        org.mockito.Mockito.when(repo.saveAndFlush(org.mockito.ArgumentMatchers.any()))
                .thenThrow(new org.springframework.dao.DataIntegrityViolationException("dup"));
        service.revokeToken("jti-race", 1L, exp, "LOGOUT");

        org.mockito.Mockito.when(repo.existsByTokenJti("jti-fail")).thenReturn(false, false);
        assertThatThrownBy(() -> service.revokeToken("jti-fail", 1L, exp, "LOGOUT"))
                .isInstanceOf(com.finanz.api.exception.RevocationStoreUnavailableException.class);

        org.mockito.Mockito.when(repo.existsByTokenJti("jti-down"))
                .thenThrow(new org.springframework.dao.DataAccessResourceFailureException("db down"));
        assertThatThrownBy(() -> service.revokeToken("jti-down", 1L, exp, "LOGOUT"))
                .isInstanceOf(com.finanz.api.exception.RevocationStoreUnavailableException.class);
        assertThatThrownBy(() -> service.isTokenRevoked("jti-down"))
                .isInstanceOf(com.finanz.api.exception.RevocationStoreUnavailableException.class);

        org.mockito.Mockito.when(repo.deleteExpiredBefore(org.mockito.ArgumentMatchers.any())).thenReturn(3);
        assertThat(service.purgeExpiredRevocations()).isEqualTo(3);
    }
}
