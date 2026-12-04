# AUTH HARDENING REPORT — FinanZ Fase 06-B

- **Fecha:** 2026-12-03
- **Rama:** `feature/phase-06-b-auth-security`
- **Hallazgos atendidos:** `SEC-06-001`, `SEC-06-002`

## 1. Endurecimiento de JWT (`JwtService.java`)

- **Algoritmo obligatorio:** `HS512` (`Jwts.SIG.HS512`), verificado explícitamente en `parseAndValidateClaims(String)`. Se rechazan `alg=none` y cualquier algoritmo distinto de `HS512`.
- **Claims emitidos:** `jti` (UUID criptográfico único por login/registro), `iss` (`finanz-api`), `aud` (`finanz-web`), `sub` (email normalizado), `userId`, `role`, `iat`, `exp`.
- **TTL por defecto:** `1800000` ms (30 minutos), validado en arranque (`1..86400000` ms).
- **Validación de clave en arranque:** Se exige `JWT_SECRET` de al menos 64 bytes UTF-8, sin marcadores inseguros (`changeme`, `default-secret`, `secret`) y con mínimo 12 caracteres distintos.

## 2. Revocación Persistente y Política Fail-Closed

- **Esquema PostgreSQL:** Migración Flyway `V4__create_revoked_tokens.sql` crea la tabla `revoked_tokens` con índice único `ux_revoked_tokens_jti` e índices `ix_revoked_tokens_expires_at`, `ix_revoked_tokens_user_id`.
- **Logout transaccional e idempotente:** `POST /api/auth/logout` exige autenticación, verifica que `userId` del token coincida con el usuario autenticado y persiste el `jti` en `revoked_tokens`.
- **Multi-sesión independiente:** Cada login genera un `jti` propio; revocar un token no invalida sesiones activas en otros dispositivos.
- **Política Fail-Closed:** Si `TokenRevocationService.isTokenRevoked(jti)` falla por indisponibilidad de PostgreSQL, `JwtAuthenticationFilter` limpia el `SecurityContextHolder` y responde `503 Service Unavailable`.
- **Limpieza periódica:** `@Scheduled` en `TokenRevocationService.purgeExpiredRevocations()` elimina registros expirados (`expires_at < now()`).

## 3. Política de Contraseñas BCrypt

- `RegisterRequest` limita la contraseña a `8..72` caracteres y `AuthService` valida explícitamente que no supere `72` bytes UTF-8 para evitar truncamiento silencioso de BCrypt.
- `AuthService.login` rechaza contraseñas >72 bytes con `401 Credenciales inválidas.` uniforme.
- El registro siempre asigna `Role.USER` y moneda `COP`.

