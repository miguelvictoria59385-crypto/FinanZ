# FINANZ — REPORTE FASE 06-B
## Endurecimiento de Autenticación, Gestión de Sesiones y Seguridad Perimetral

- **Fecha:** 2026-12-03
- **Rama de trabajo:** `feature/phase-06-b-auth-security` (creada desde `audit/phase-06-a` `09ac632`)
- **Commit base:** `09ac632` (descendiente de `5389f6d`)
- **Estado:** Implementación y validación completadas localmente (sin `push` ni `merge` a `main`)

---

## 1. Resumen Ejecutivo

La Fase 06-B resolvió los hallazgos de autenticación, sesión, secretos, rate limiting, bitácora y cabeceras perimetrales autorizados por la Dirección Técnica (`SEC-06-001`, `SEC-06-002`, `SEC-06-003`, `SEC-06-004`, `SEC-06-006`, `INF-06-001`), manteniendo la arquitectura por capas, moneda exclusiva `COP` y diseño Premium Fintech Dark Mode sin introducir Redis ni refresh tokens.

---

## 2. Controles Implementados

| Hallazgo | Control implementado | Archivos clave |
| :--- | :--- | :--- |
| `SEC-06-001` / `SEC-06-002` | JWT corto (`1800000` ms = 30 min) con `jti` UUID, `iss=finanz-api`, `aud=finanz-web`, firma `HS512` verificada estrictamente, migración Flyway `V4__create_revoked_tokens.sql`, `POST /api/auth/logout` transaccional/idempotente, multi-sesión independiente, política **Fail-Closed (`503`)** en `JwtAuthenticationFilter` y purga `@Scheduled` | `JwtService.java`, `JwtAuthenticationFilter.java`, `RevokedToken.java`, `RevokedTokenRepository.java`, `TokenRevocationService.java`, `V4__create_revoked_tokens.sql`, `AuthController.java`, `AuthService.java`, `FinanzApplication.java` |
| `SEC-06-003` | Eliminación de fallbacks inseguros de `JWT_SECRET`, `SPRING_DATASOURCE_PASSWORD` y `ADMIN_PASSWORD`; validación en arranque de longitud (>=64 bytes) y entropía de `JWT_SECRET`; perfil `application-prod.yml` sin Swagger/stacktraces | `application.yml`, `application-prod.yml`, `docker-compose.yml`, `JwtService.java` |
| `SEC-06-004` | Rate limiting acotado en memoria (`AuthRateLimiter`: 5 fallos/cuenta/5m, 20/IP/5m en login; 5/IP/15m en register; HTTP `429` + `Retry-After`) con resolución confiable de IP de proxy (`ClientIpResolver`) | `AuthRateLimiter.java`, `ClientIpResolver.java`, `GlobalExceptionHandler.java`, `RateLimitExceededException.java` |
| BCrypt 72 bytes | Validación explícita de límite de 72 bytes UTF-8 en registro (`400`) y login (`401` uniforme) | `RegisterRequest.java`, `AuthService.java`, `RegisterPage.tsx` |
| `SEC-06-006` | Bitácora estructurada SLF4J (`FINANZ_SECURITY_AUDIT`) con timestamp UTC, `correlationId` en `MDC`, sanitización anti-log-injection y cero exposición de contraseñas/tokens completos | `SecurityAuditLogger.java`, `AuthService.java`, `JwtAuthenticationFilter.java` |
| `INF-06-001` | Cabeceras HTTP de seguridad en Nginx (`CSP` sin `unsafe-eval`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` en `/api/`, `server_tokens off`) | `frontend/nginx.conf` |
| Sesión Frontend | Normalización de `429` (`Retry-After`) y `503` en `apiClient.ts`, prevención de bucles en `/auth/logout` `401`, cierre local honesto si falla confirmación remota en `FinanzContext.tsx` | `apiClient.ts`, `FinanzContext.tsx`, `RegisterPage.tsx` |

---

## 3. Resultados de Pruebas Verificados

- **Frontend:**
  - `npm run typecheck` (`tsc --noEmit`): **0 errores**.
  - `npm test` (`vitest run`): **3 archivos, 20/20 pruebas aprobadas** (`money.test.ts` 4, `Phase06BSecurity.test.ts` 2, `App.test.tsx` 14).
  - `npm run build` (`tsc -b && vite build`): **exitoso**.
- **Backend (H2 + Unitarias):**
  - `mvn test` en contenedor `maven:3.9-eclipse-temurin-17`: **10/10 pruebas ejecutadas aprobadas** (2 pruebas de perfil `postgres-test` omitidas en esa corrida por ausencia de `PG_TEST_URL`, ejecutadas aparte en la corrida PostgreSQL).
- **Backend (PostgreSQL 16.16 real + Flyway v4):**
  - `mvn test "-Dtest=PostgresTransactionSearchRegressionTest,PostgresTokenRevocationRegressionTest"`: **2/2 pruebas aprobadas** contra `jdbc:postgresql://host.docker.internal:55432/finanz_db`.
- **Docker Compose + E2E (`tests/e2e/e2e_verify.ps1`):**
  - `docker compose up -d --build`: `finanz-db`, `finanz-backend` (Flyway v4 aplicado), `finanz-frontend` operativos.
  - `tests/e2e/e2e_verify.ps1`: **ALL E2E ASSERTIONS PASSED** (PF-001..008, revocación JWT post-logout `401`, multi-sesión activa `200`, rate limit `429`, cabeceras Nginx y `Cache-Control: no-store`).

---

## 4. Documentación Generada / Actualizada

- `docs/security/ADR-006_JWT_SESSION_REVOCATION.md`
- `docs/security/AUTH_HARDENING_REPORT.md`
- `docs/security/RATE_LIMITING_POLICY.md`
- `docs/security/SECURITY_LOGGING_SPEC.md`
- `docs/security/NGINX_SECURITY_HEADERS.md`
- `docs/security/SECRETS_MANAGEMENT.md`
- Actualizaciones en `SECURITY_FINDINGS.md`, `TEST_COVERAGE_MATRIX.md`, `SECURITY_BASELINE.md`, `SECURITY_ROADMAP.md`.

---

## 5. Pendientes Fuera de Alcance (Fases 06-C / 06-D)

- `INF-06-002` (mínimos privilegios PostgreSQL para runtime), `FIN-06-001` (concurrencia en `SavingGoal`), `INF-06-003` (hardening compose prod), `SEC-06-007`, `INF-06-004`, `QA-06-001` y `FIN-05-007`.
