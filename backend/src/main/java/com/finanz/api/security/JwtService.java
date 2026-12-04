package com.finanz.api.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class JwtService {

    public static final String EXPECTED_ISSUER = "finanz-api";
    public static final String EXPECTED_AUDIENCE = "finanz-web";
    public static final String EXPECTED_ALGORITHM = Jwts.SIG.HS512.getId();
    private static final int MIN_SECRET_BYTES = 64;
    private static final int MIN_DISTINCT_CHARS = 12;

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:1800000}") long expirationMs
    ) {
        validateSecret(secret);
        if (expirationMs <= 0 || expirationMs > 86_400_000L) {
            throw new IllegalStateException("app.jwt.expiration-ms debe estar entre 1 y 86400000 ms.");
        }
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    public String generateToken(CustomUserDetails userDetails) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        String jti = UUID.randomUUID().toString();

        return Jwts.builder()
                .id(jti)
                .issuer(EXPECTED_ISSUER)
                .audience().add(EXPECTED_AUDIENCE).and()
                .subject(userDetails.getUsername())
                .claims(Map.of(
                        "userId", userDetails.getId(),
                        "role", userDetails.getRole().name()
                ))
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey, Jwts.SIG.HS512)
                .compact();
    }

    public Claims parseAndValidateClaims(String token) {
        Jws<Claims> jws = Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(EXPECTED_ISSUER)
                .requireAudience(EXPECTED_AUDIENCE)
                .build()
                .parseSignedClaims(token);

        String alg = jws.getHeader().getAlgorithm();
        if (!EXPECTED_ALGORITHM.equals(alg)) {
            throw new JwtException("Algoritmo JWT no permitido: " + alg);
        }

        Claims claims = jws.getPayload();
        if (claims.getId() == null || claims.getId().isBlank()) {
            throw new JwtException("JWT sin identificador jti.");
        }
        if (claims.getSubject() == null || claims.getSubject().isBlank()) {
            throw new JwtException("JWT sin subject.");
        }
        if (claims.get("userId") == null || claims.get("role") == null) {
            throw new JwtException("JWT sin claims de autorización.");
        }
        if (claims.getExpiration() == null || claims.getExpiration().before(new Date())) {
            throw new JwtException("JWT expirado.");
        }
        return claims;
    }

    public String extractUsername(String token) {
        return parseAndValidateClaims(token).getSubject();
    }

    public String extractJti(String token) {
        return parseAndValidateClaims(token).getId();
    }

    public Long extractUserId(String token) {
        Object userIdClaim = parseAndValidateClaims(token).get("userId");
        if (userIdClaim instanceof Number number) {
            return number.longValue();
        }
        throw new JwtException("Claim userId inválido.");
    }

    public Instant extractExpirationInstant(String token) {
        return parseAndValidateClaims(token).getExpiration().toInstant();
    }

    public boolean isTokenValid(String token, UserDetails userDetails) {
        Claims claims = parseAndValidateClaims(token);
        return claims.getSubject().equals(userDetails.getUsername())
                && userDetails.isEnabled()
                && claims.getExpiration().after(new Date());
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    private void validateSecret(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT_SECRET no puede estar vacío.");
        }
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("JWT_SECRET debe tener al menos 64 bytes para HS512.");
        }
        String lower = secret.toLowerCase(Locale.ROOT);
        if (lower.contains("changeme") || lower.contains("default-secret") || lower.equals("secret")) {
            throw new IllegalStateException("JWT_SECRET utiliza un valor inseguro o de marcador.");
        }
        Set<Character> distinctChars = new HashSet<>();
        for (int i = 0; i < secret.length(); i++) {
            distinctChars.add(secret.charAt(i));
        }
        if (distinctChars.size() < MIN_DISTINCT_CHARS) {
            throw new IllegalStateException("JWT_SECRET no cumple la entropía mínima requerida.");
        }
    }
}
