# AUTH & SESSION OPTIONS — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Diagnóstico de autenticación y diseño de alternativas para `SEC-06-001` y `SEC-06-002`

## 1. Diagnóstico Actual (Evidencia Verificada)

- **Contraseñas:** `BCryptPasswordEncoder` (costo por defecto `10`, verificado `$2a$10$` en PostgreSQL). `RegisterRequest` exige `8..100` caracteres (sin truncamiento por debajo de 72 bytes, aunque BCrypt trunca >72 bytes). `BadCredentialsException` devuelve `401` uniforme en login.
- **JWT (`JwtService.java`):**
  - Firma HMAC (`Keys.hmacShaKeyFor(secret.getBytes(UTF_8))`, HS512 con secreto de 64 bytes en `.env`).
  - Claims: `sub` (email), `userId`, `role`, `iat`, `exp` (`JWT_EXPIRATION_MS = 86400000` = 24h). **Sin `jti`, `iss` ni `aud`.**
  - `JwtAuthenticationFilter` captura toda `Exception` y limpia `SecurityContextHolder` (tokens manipulados/expirados resultan en `401`).
- **Sesiones:** `authTokenStore.ts` guarda el JWT en memoria + `sessionStorage`. `POST /api/auth/logout` devuelve `200`, pero **el JWT sigue siendo aceptado por `/api/auth/me` hasta su expiración** (confirmado en PF-002). No existe rate limiting ni registro de eventos de seguridad.

## 2. Comparativa de Alternativas para `SEC-06-001` y `SEC-06-002`

| Criterio | Alternativa A: JWT corto + Revocación persistente (`jti` / hash) | Alternativa B: Access Token corto + Refresh Token rotativo (HttpOnly) | Alternativa C: Sesiones stateful en servidor + Cookie |
| :--- | :--- | :--- | :--- |
| Seguridad y revocación inmediata | Alta (blacklist/allowlist por `jti` en PostgreSQL) | Muy alta (revocación por refresh + rotación) | Muy alta |
| Compatibilidad Spring Security + React | Muy alta (mantiene `Bearer` actual en `apiClient.ts`) | Media (requiere manejo de cookies/CORS + refresh interceptor) | Media (cambia contrato `AuthResponse`) |
| Impacto en contratos y BD | Mínimo (1 tabla `revoked_tokens` o `user_sessions`) | Alto (endpoint `/refresh`, `Set-Cookie`, CSRF) | Alto (reemplaza JWT) |
| Riesgo XSS / CSRF | Sin CSRF (`Authorization` header); XSS mitigado con `sessionStorage` + CSP | Protege refresh contra XSS, pero introduce superficie CSRF | Introduce superficie CSRF obligatoria |
| Necesidad de Redis | No (PostgreSQL con índice en `expires_at` y limpieza periódica es suficiente para V1.0) | No | No |

## 3. Recomendación Principal para FinanZ V1.0

Se recomienda la **Alternativa A (JWT de corta duración —ej. 15–30 min o configurable— + `jti` único + tabla persistente de revocación en PostgreSQL)** como paso óptimo para FinanZ V1.0, o una evolución controlada hacia **Alternativa B** si Dirección Técnica exige sesiones multi-día sin re-login:
- **Por qué:** Resuelve `SEC-06-001` (invalidación inmediata en `/api/auth/logout`) con mínimo riesgo de regresión sobre el frontend React + Axios ya validado.
- **Archivos a modificar (en Fase 06-B):** `JwtService.java`, `JwtAuthenticationFilter.java`, `AuthController.java`, `AuthService.java`, nueva migración `V4__token_revocation.sql`, nueva entidad/repositorio `RevokedToken`.
- **Riesgos que permanecen:** Si el navegador sufre XSS, un token en `sessionStorage` puede ser leído mientras esté vigente (mitigado con CSP estricta en Nginx).
