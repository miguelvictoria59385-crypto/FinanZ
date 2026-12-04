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
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceAndSecurityValidationTest {

    private static final String VALID_SECRET = "FinanZ-Phase06B-Strong-Test-Secret-Key-At-Least-64-Bytes-Long-12345";
    private static final String OTHER_SECRET = "Other-Phase06B-Different-Secret-Key-At-Least-64-Bytes-Long-987654";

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
    void shouldEmitHardenedClaimsWith1800sTtlAndUniqueJtiPerSession() {
        JwtService jwtService = new JwtService(VALID_SECRET, 1_800_000L);
        CustomUserDetails user = sampleUser();

        String token1 = jwtService.generateToken(user);
        String token2 = jwtService.generateToken(user);

        Claims claims1 = jwtService.parseAndValidateClaims(token1);
        Claims claims2 = jwtService.parseAndValidateClaims(token2);

        assertThat(claims1.getId()).isNotBlank();
        assertThat(claims2.getId()).isNotBlank();
        assertThat(claims1.getId()).isNotEqualTo(claims2.getId());
        assertThat(claims1.getIssuer()).isEqualTo(JwtService.EXPECTED_ISSUER);
        assertThat(claims1.getAudience()).contains(JwtService.EXPECTED_AUDIENCE);
        assertThat(claims1.getSubject()).isEqualTo("seguro@finanz.app");
        assertThat(((Number) claims1.get("userId")).longValue()).isEqualTo(42L);
        assertThat(claims1.get("role")).isEqualTo("USER");

        long ttlMs = claims1.getExpiration().getTime() - claims1.getIssuedAt().getTime();
        assertThat(ttlMs).isEqualTo(1_800_000L);
    }

    @Test
    void shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens() {
        JwtService jwtService = new JwtService(VALID_SECRET, 1_800_000L);
        CustomUserDetails user = sampleUser();
        SecretKey key = Keys.hmacShaKeyFor(VALID_SECRET.getBytes(StandardCharsets.UTF_8));
        SecretKey otherKey = Keys.hmacShaKeyFor(OTHER_SECRET.getBytes(StandardCharsets.UTF_8));

        String validToken = jwtService.generateToken(user);

        // 1. Tampered signature/payload
        String tampered = validToken.substring(0, validToken.length() - 4) + "AAAA";
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(tampered))
                .isInstanceOf(JwtException.class);

        // 2. Signed with different key
        String wrongSigToken = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(JwtService.EXPECTED_ISSUER)
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(otherKey, Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(wrongSigToken))
                .isInstanceOf(JwtException.class);

        // 3. Expired token
        String expiredToken = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(JwtService.EXPECTED_ISSUER)
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(key, Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(expiredToken))
                .isInstanceOf(JwtException.class);

        // 4. Legacy pre-ADR-006 missing jti
        String missingJti = Jwts.builder()
                .issuer(JwtService.EXPECTED_ISSUER)
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key, Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(missingJti))
                .isInstanceOf(JwtException.class);

        // 5. Missing issuer
        String missingIssuer = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .audience().add(JwtService.EXPECTED_AUDIENCE).and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key, Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(missingIssuer))
                .isInstanceOf(JwtException.class);

        // 6. Missing audience
        String missingAudience = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(JwtService.EXPECTED_ISSUER)
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key, Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(missingAudience))
                .isInstanceOf(JwtException.class);

        // 7. Wrong issuer
        String wrongIssuer = Jwts.builder()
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
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(wrongIssuer))
                .isInstanceOf(JwtException.class);

        // 8. Wrong audience
        String wrongAudience = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(JwtService.EXPECTED_ISSUER)
                .audience().add("other-web").and()
                .subject("seguro@finanz.app")
                .claim("userId", 42L)
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key, Jwts.SIG.HS512)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(wrongAudience))
                .isInstanceOf(JwtException.class);

        // 9. Unexpected algorithm HS256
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

        // 10. Unsigned alg=none token
        String headerNone = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"alg\":\"none\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
        String payloadNone = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"sub\":\"seguro@finanz.app\",\"iss\":\"finanz-api\",\"aud\":\"finanz-web\"}".getBytes(StandardCharsets.UTF_8));
        String algNoneToken = headerNone + "." + payloadNone + ".";
        assertThatThrownBy(() -> jwtService.parseAndValidateClaims(algNoneToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void shouldRejectWeakSecretsAndInvalidExpirationAtStartup() {
        assertThatThrownBy(() -> new JwtService("short-secret", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JwtService("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JwtService("changeme-finanz-placeholder-secret-key-with-64-bytes-minimum-12345", 1_800_000L))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JwtService(VALID_SECRET, 0L))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JwtService(VALID_SECRET, 86_400_001L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void clientIpResolverShouldTrustOnlyExplicitProxiesAndRejectBroadDockerSubnets() {
        ClientIpResolver resolver = new ClientIpResolver("127.0.0.1/32,::1/128,localhost");

        MockHttpServletRequest fromLocalhost = new MockHttpServletRequest();
        fromLocalhost.setRemoteAddr("127.0.0.1");
        fromLocalhost.addHeader("X-Real-IP", "203.0.113.10");
        assertThat(resolver.resolveClientIp(fromLocalhost)).isEqualTo("203.0.113.10");

        // Another Docker container in 172.16.0.0/12 is NOT trusted by default
        MockHttpServletRequest rogueContainer = new MockHttpServletRequest();
        rogueContainer.setRemoteAddr("172.18.0.5");
        rogueContainer.addHeader("X-Real-IP", "203.0.113.10");
        rogueContainer.addHeader("X-Forwarded-For", "203.0.113.10");
        assertThat(resolver.resolveClientIp(rogueContainer)).isEqualTo("172.18.0.5");

        MockHttpServletRequest spoofedExternal = new MockHttpServletRequest();
        spoofedExternal.setRemoteAddr("198.51.100.25");
        spoofedExternal.addHeader("X-Real-IP", "10.0.0.1");
        spoofedExternal.addHeader("X-Forwarded-For", "10.0.0.1");
        assertThat(resolver.resolveClientIp(spoofedExternal)).isEqualTo("198.51.100.25");

        // Untrusted private network must not spoof origin
        MockHttpServletRequest untrustedPrivate = new MockHttpServletRequest();
        untrustedPrivate.setRemoteAddr("192.168.1.50");
        untrustedPrivate.addHeader("X-Real-IP", "8.8.8.8");
        assertThat(resolver.resolveClientIp(untrustedPrivate)).isEqualTo("192.168.1.50");

        // IPv6 loopback proxy is trusted
        MockHttpServletRequest ipv6Loopback = new MockHttpServletRequest();
        ipv6Loopback.setRemoteAddr("0:0:0:0:0:0:0:1");
        ipv6Loopback.addHeader("X-Real-IP", "2001:db8::1");
        assertThat(resolver.resolveClientIp(ipv6Loopback)).isEqualTo("2001:db8::1");
    }
}
