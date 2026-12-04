package com.finanz.api.security;

import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceAndSecurityValidationTest {

    private static final String VALID_SECRET = "FinanZ-Phase06B-Strong-Test-Secret-Key-At-Least-64-Bytes-Long-12345";

    private CustomUserDetails sampleUser() {
        User user = new User();
        user.setId(42L);
        user.setFullName("Usuario Seguro");
        user.setEmail("seguro@finanz.app");
        user.setPasswordHash("$2a$10$dummyhash");
        user.setRole(Role.USER);
        user.setCurrency("COP");
        user.setActive(true);
        return new CustomUserDetails(user);
    }

    @Test
    void shouldEmitHardenedClaimsAndRejectTamperedOrWrongAlgTokens() {
        JwtService jwtService = new JwtService(VALID_SECRET, 1_800_000L);
        CustomUserDetails user = sampleUser();

        String token1 = jwtService.generateToken(user);
        String token2 = jwtService.generateToken(user);

        Claims claims1 = jwtService.parseAndValidateClaims(token1);
        Claims claims2 = jwtService.parseAndValidateClaims(token2);

        assertThat(claims1.getId()).isNotBlank();
        assertThat(claims1.getId()).isNotEqualTo(claims2.getId());
        assertThat(claims1.getIssuer()).isEqualTo(JwtService.EXPECTED_ISSUER);
        assertThat(claims1.getAudience()).contains(JwtService.EXPECTED_AUDIENCE);
        assertThat(claims1.getSubject()).isEqualTo("seguro@finanz.app");
        assertThat(((Number) claims1.get("userId")).longValue()).isEqualTo(42L);
        assertThat(claims1.get("role")).isEqualTo("USER");

        // Tampered token rejected
        String tampered = token1.substring(0, token1.length() - 4) + "AAAA";
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(tampered))
                .isInstanceOf(JwtException.class);

        // HS256 token signed with same key rejected (must be HS512)
        SecretKey key = Keys.hmacShaKeyFor(VALID_SECRET.getBytes(StandardCharsets.UTF_8));
        String hs256Token = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(JwtService.EXPECTED_ISSUER)
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key, Jwts.SIG.HS256)
                .compact();

        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(hs256Token))
                .isInstanceOf(JwtException.class);

        // Wrong issuer rejected
        String wrongIssuerToken = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer("other-issuer")
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key, Jwts.SIG.HS512)
                .compact();

        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(wrongIssuerToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void shouldRejectWeakOrShortJwtSecretsAtStartup() {
        assertThatThrownBy(() -> new JwtService("short-secret", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JwtService("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JwtService("changeme-finanz-placeholder-secret-key-with-64-bytes-minimum-12345", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void clientIpResolverShouldTrustProxyOnlyWhenRemoteAddrIsInternal() {
        ClientIpResolver resolver = new ClientIpResolver();

        MockHttpServletRequest fromNginx = new MockHttpServletRequest();
        fromNginx.setRemoteAddr("172.18.0.5");
        fromNginx.addHeader("X-Real-IP", "203.0.113.10");
        assertThat(resolver.resolveClientIp(fromNginx)).isEqualTo("203.0.113.10");

        MockHttpServletRequest spoofedExternal = new MockHttpServletRequest();
        spoofedExternal.setRemoteAddr("198.51.100.25");
        spoofedExternal.addHeader("X-Real-IP", "10.0.0.1");
        spoofedExternal.addHeader("X-Forwarded-For", "10.0.0.1");
        assertThat(resolver.resolveClientIp(spoofedExternal)).isEqualTo("198.51.100.25");
    }
}

