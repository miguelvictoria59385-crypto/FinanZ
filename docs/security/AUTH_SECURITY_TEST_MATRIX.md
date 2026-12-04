# AUTH SECURITY TEST MATRIX — FinanZ Fase 06-B.1

- **Fecha:** 2026-12-03
- **Rama:** `feature/phase-06-b-auth-security`
- **Criterios cubiertos:** `AUTH-001..007`, `JWT-001..011`, `REV-001..010`, `RATE-001..007`, `WEB-001..006`, `FE-001..011`

## 1. Autenticación y Contraseñas (`AUTH-001` a `AUTH-007`)

| ID | Escenario | Archivo | Método de prueba / Script | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `AUTH-001` | Registro válido asigna `Role.USER`, `COP` y emite JWT | `SecurityAndIsolationIntegrationTest.java` / `e2e_verify.ps1` | Integración + E2E Docker | H2 + PostgreSQL 16 | **PASS** | `201 Created`, `role=USER`, `currency=COP` |
| `AUTH-002` | Rechazo de correo duplicado en registro | `SecurityAndIsolationIntegrationTest.java` | Integración | H2 (`test`) | **PASS** | `400 Bad Request` |
| `AUTH-003` | Contraseña >72 bytes UTF-8 rechazada en registro y `401` en login | `Phase06BAuthSecurityIntegrationTest.java` | `shouldEnforceRateLimitingWith429AndRejectOver72BytePassword` | H2 (`test`) | **PASS** | `400` en registro (`longPass` 73 bytes) |
| `AUTH-004` | Error uniforme `401` para credenciales inválidas sin enumeración | `e2e_verify.ps1` / `Phase06BAuthSecurityIntegrationTest.java` | E2E + Integración | Docker + H2 | **PASS** | `401 Unauthorized` uniforme (`Credenciales inválidas.`) |
| `AUTH-005` | Almacenamiento con BCrypt (`$2a$10$`) sin hashes en DTO/logs | `SecurityAndIsolationIntegrationTest.java` / `docker logs` | Integración + Auditoría logs | H2 + Docker | **PASS** | `UserProfileResponse` sin `passwordHash`; logs sin secretos |
| `AUTH-006` | Acceso a `/api/auth/me` requiere autenticación válida | `e2e_verify.ps1` | E2E Docker | Docker Compose | **PASS** | `200` con JWT válido, `401` sin token |
| `AUTH-007` | Recuperación de contraseña simulada excluida de modo real | `App.test.tsx` / `ForgotPasswordPage.tsx` | Vitest | Frontend JS | **PASS** | Sin simulación ficticia en modo real (heredado Fase 05-C) |

## 2. Validación Criptográfica JWT (`JWT-001` a `JWT-011`)

| ID | Escenario | Archivo | Método de prueba / Script | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `JWT-001` | Algoritmo `HS512` obligatorio y TTL `1800000` ms (`exp - iat == 1800` s) | `JwtServiceAndSecurityValidationTest.java` / `verify_06b1.ps1` | `shouldEmitHardenedClaimsWith1800sTtlAndUniqueJtiPerSession` | Unitario + Docker | **PASS** | `alg=HS512`, `ttl_seconds=1800` |
| `JWT-002` | Rechazo de firma inválida (clave distinta) | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`wrongSigToken`) |
| `JWT-003` | Rechazo de token manipulado | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`tampered`) |
| `JWT-004` | Rechazo de token expirado | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`expiredToken`) |
| `JWT-005` | Rechazo de JWT sin `jti` (legacy pre-ADR-006) | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`missingJti`) |
| `JWT-006` | Rechazo de JWT sin `iss` o `aud` (legacy pre-ADR-006) | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`missingIssuer`, `missingAudience`) |
| `JWT-007` | Rechazo de `iss` o `aud` incorrectos | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`wrongIssuer`, `wrongAudience`) |
| `JWT-008` | Rechazo de algoritmos inesperados (`HS256`, `alg=none`) | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectInvalidSignatureTamperedExpiredLegacyAndWrongAlgTokens` | Unitario | **PASS** | Lanza `JwtException` (`hs256Token`, `algNoneToken`) |
| `JWT-009` | Rechazo de JWT válido para identidad inexistente en BD (`401`) | `Phase06BAuthSecurityIntegrationTest.java` | `shouldHandleConcurrentLogoutIdempotentlyAndRejectNonExistentSubjectToken` | H2 (`test`) | **PASS** | `ghostToken` -> `401 Unauthorized` + evento `JWT_IDENTITY_NOT_FOUND` |
| `JWT-010` | `jti` UUID único entre sesiones de un mismo usuario | `JwtServiceAndSecurityValidationTest.java` | `shouldEmitHardenedClaimsWith1800sTtlAndUniqueJtiPerSession` | Unitario | **PASS** | `claims1.getId() != claims2.getId()` |
| `JWT-011` | Rechazo en arranque de secretos débiles/cortos/placeholder o TTL inválido | `JwtServiceAndSecurityValidationTest.java` | `shouldRejectWeakSecretsAndInvalidExpirationAtStartup` | Unitario | **PASS** | Lanza `IllegalStateException` |

## 3. Revocación Persistente (`REV-001` a `REV-010`)

| ID | Escenario | Archivo | Método de prueba / Script | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `REV-001` | Flujo normal: login -> `/me` 200 -> logout 200 -> `/me` 401 | `PostgresTokenRevocationRegressionTest.java` / `e2e_verify.ps1` | Integración + E2E | PostgreSQL 16 + Docker | **PASS** | `200` -> `200` -> `401` |
| `REV-002` | Persistencia tras reinicios de `backend` y `db` sin borrar volumen | `verify_06b1.ps1` | Docker Compose real | PostgreSQL 16 + Nginx | **PASS** | `revoked_tokens` count=1; `401` tras `restart backend` y `restart db` |
| `REV-003` | Concurrencia en doble `logout` simultáneo sin `500` ni duplicados | `Phase06BAuthSecurityIntegrationTest.java` | `shouldHandleConcurrentLogoutIdempotentlyAndRejectNonExistentSubjectToken` | H2 (`test`) | **PASS** | Estados en `{200, 401}`, 0 `500`, 1 fila en `revoked_tokens` |
| `REV-004` | Fail-Closed `503` ante caída del almacén de revocación sin fuga interna | `Phase06BAuthSecurityIntegrationTest.java` | `shouldRevokeTokenOnLogoutKeepOtherSessionActiveAndFailClosedOnStoreOutage` | H2 (`@SpyBean`) | **PASS** | `503`, sin SQL/stacktrace, `SecurityContext` nulo |
| `REV-005` | Purga de revocaciones expiradas conserva revocaciones vigentes en UTC | `PostgresTokenRevocationRegressionTest.java` | `shouldPersistRevokedTokenInPostgresRejectReplayAndPurgeExpired` | PostgreSQL 16 real | **PASS** | Expirado eliminado, vigente conservado |
| `REV-006` | Sesiones independientes (revocar JWT A mantiene activo JWT B) | `Phase06BAuthSecurityIntegrationTest.java` / `e2e_verify.ps1` | Integración + E2E | H2 + Docker | **PASS** | JWT A `401`, JWT B `200` |
| `REV-007` | Soporte multi-sesión independiente (revocar JWT A mantiene activo JWT B) | `Phase06BAuthSecurityIntegrationTest.java` / `e2e_verify.ps1` | Integración + E2E | H2 + Docker | **PASS** | JWT A `401`, JWT B `200` |
| `REV-008` | Logout requiere autenticación (sin token devuelve `401`) | `SecurityConfig.java` / `Phase06BAuthSecurityIntegrationTest.java` | Seguridad HTTP | Spring Security | **PASS** | `.anyRequest().authenticated()` cubre `/api/auth/logout` |
| `REV-009` | Limpieza periódica de revocaciones expiradas | `PostgresTokenRevocationRegressionTest.java` | `shouldPersistRevokedTokenInPostgresRejectReplayAndPurgeExpired` | PostgreSQL 16 real | **PASS** | `purgeExpiredRevocations()` elimina registros con `expires_at < now()` en UTC |
| `REV-010` | Limpieza no reactiva JWT todavía aceptables (respeta tolerancia temporal `clockSkew = 0`) | `PostgresTokenRevocationRegressionTest.java` / `JwtService.java` | `shouldPersistRevokedTokenInPostgresRejectReplayAndPurgeExpired` | PostgreSQL 16 real | **PASS** | Token revocado vigente permanece en `revoked_tokens` y sigue dando `401` |

## 4. Rate Limiting y Proxy (`RATE-001` a `RATE-007`)

| ID | Escenario | Archivo | Método de prueba / Script | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RATE-001` | Contador independiente por cuenta normalizada (5 fallos incluso desde IPs distintas) | `AuthRateLimiterTest.java` | `shouldEnforceIndependentNormalizedAccountLimitAcrossMultipleIpsAndResetOnSuccess` | Unitario | **PASS** | Bloqueo `429` al 6to intento; reset al login exitoso |
| `RATE-002` | Límite por IP en `/api/auth/login` (20 solicitudes / 5 min) | `AuthRateLimiterTest.java` | `shouldEnforceLoginIpLimitAndRegisterIpLimit` | Unitario | **PASS** | 21va solicitud bloqueada |
| `RATE-003` | Límite por IP en `/api/auth/register` (5 solicitudes / 15 min) | `AuthRateLimiterTest.java` | `shouldEnforceLoginIpLimitAndRegisterIpLimit` | Unitario | **PASS** | 6ta solicitud bloqueada; otra IP permitida |
| `RATE-004` | Respuesta `429` con cabecera `Retry-After` y mensaje genérico | `Phase06BAuthSecurityIntegrationTest.java` / `verify_06b1.ps1` | Integración + Docker | H2 + Docker Nginx | **PASS** | `status=429`, `Retry-After=300` |
| `RATE-005` | Seguridad bajo concurrencia (`ExecutorService`) y capacidad acotada (`10.000`) | `AuthRateLimiterTest.java` | `shouldBeThreadSafeUnderConcurrentRequests` | Unitario | **PASS** | 10 permitidas / 10 bloqueadas exactamente |
| `RATE-006` | `ClientIpResolver` ignora `X-Forwarded-For`/`X-Real-IP` de origen público no confiable | `JwtServiceAndSecurityValidationTest.java` | `clientIpResolverShouldTrustProxyOnlyWhenRemoteAddrIsInternal` | Unitario | **PASS** | Usa `remoteAddr` real cuando origen no es proxy interno |
| `RATE-007` | Nginx reenvía `X-Real-IP` y `X-Forwarded-For` hacia backend | `nginx.conf` / `docker logs` | Inspección + Logs reales | Docker Nginx | **PASS** | Logs registran IP real del cliente detrás de Nginx |

## 5. Seguridad Web y Cabeceras (`WEB-001` a `WEB-006`)

| ID | Escenario | Archivo | Método de prueba / Script | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `WEB-001` | Cabeceras `X-Content-Type-Options: nosniff` y `X-Frame-Options: DENY` sin duplicados | `verify_06b1.ps1` | HTTP real vía Nginx | Docker Nginx | **PASS** | Verificado en `200`, `400`, `401`, `403`, `404`, `429` |
| `WEB-002` | `Content-Security-Policy`, `Referrer-Policy`, `Permissions-Policy` en `/` | `e2e_verify.ps1` / `nginx.conf` | HTTP real vía Nginx | Docker Nginx | **PASS** | Presentes sin `'unsafe-eval'` |
| `WEB-003` | `Cache-Control: no-store, no-cache, must-revalidate, private` en `/api/` | `verify_06b1.ps1` / `e2e_verify.ps1` | HTTP real vía Nginx | Docker Nginx | **PASS** | Presente en todas las respuestas `/api/` |
| `WEB-004` | CORS estricto: permite `http://localhost:5173`, rechaza `https://evil.example` | `verify_06b1.ps1` | `OPTIONS` preflight | Docker Nginx + Spring | **PASS** | `200` + `ACAO` vs `403` sin `ACAO` |
| `WEB-005` | Swagger/OpenAPI deshabilitado en perfil `prod` (`404`) | `verify_06b1.ps1` / `application-prod.yml` | HTTP real a backend | Docker `prod` | **PASS** | `/v3/api-docs` devuelve `404` |
| `WEB-006` | Ausencia de secretos en artefactos frontend (`frontend/dist` y `src`) | `Select-String frontend/dist/assets/*.js` | Escaneo de artefactos build | Frontend dist | **PASS** | 0 coincidencias de `JWT_SECRET`, `POSTGRES_PASSWORD`, `ADMIN_PASSWORD` |

## 6. Frontend Sesión y Errores (`FE-001` a `FE-011`)

| ID | Escenario | Archivo | Método de prueba / Script | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `FE-001` | Normalización de `401` con limpieza de token en ruta protegida | `Phase06BSecurity.test.tsx` / `App.test.tsx` | Vitest | JS DOM | **PASS** | Limpia `authTokenStore` y dispara `unauthorizedHandler` |
| `FE-002` | `403` no cierra sesión vigente ni entra en bucle | `Phase06BSecurity.test.tsx` | Vitest | JS DOM | **PASS** | `isForbidden=true`, `isUnauthorized=false` |
| `FE-003` | `429` extrae `Retry-After` y muestra mensaje claro | `Phase06BSecurity.test.tsx` | Vitest | JS DOM | **PASS** | `isRateLimited=true`, `retryAfterSeconds=120` |
| `FE-004` | `503` no se interpreta como credenciales inválidas | `Phase06BSecurity.test.tsx` | Vitest | JS DOM | **PASS** | `isServiceUnavailable=true`, `isUnauthorized=false` |
| `FE-005` | Logout exitoso llama `/api/auth/logout`, limpia estado y redirige | `App.test.tsx` | Vitest (`test 3`) | JS DOM | **PASS** | `POST /auth/logout` + redirección `/login` |
| `FE-006` | Fallo remoto en logout limpia estado local y muestra aviso honesto | `FinanzContext.tsx` | Revisión + `logout()` | JS DOM | **PASS** | `finally` limpia token/estado y conserva advertencia |
| `FE-007` | Recuperación de sesión al recargar vía `GET /api/auth/me` | `App.test.tsx` | Vitest (`test 4`) | JS DOM | **PASS** | Hidratación verificada |
| `FE-008` | Respuesta financiera en vuelo de Usuario A ignorada tras logout y login de Usuario B | `Phase06BSecurity.test.tsx` | `ignores in-flight financial response from User A after logout and User B login` | JS DOM | **PASS** | Estado de Usuario B (`SALARIO_USER_B`) permanece intacto |
| `FE-009` | Error `401` tardío de sesión A no cierra la nueva sesión B ni `/auth/logout` 401 | `Phase06BSecurity.test.tsx` | `does not trigger unauthorizedHandler for stale session token 401 or /auth/logout 401` | JS DOM | **PASS** | `token-user-b` intacto, `handler` no invocado |
| `FE-010` | Límite 72 bytes UTF-8 en registro validado en cliente | `RegisterPage.tsx` | Validación formulario | Frontend React | **PASS** | `TextEncoder().encode(password).length > 72` |
| `FE-011` | Fallo remoto de logout limpia sesión local y muestra aviso honesto sin confirmación ficticia | `Phase06BSecurity.test.tsx` / `FinanzContext.tsx` | `shows honest warning and clears local session when remote logout fails with 503` | JS DOM | **PASS** | Token borrado en `finally`, aviso de revocación remota no confirmada |

## 7. Pruebas Adicionales Independientes (`EXT-06B-*`)

| ID | Escenario | Archivo | Método / Verificación | Entorno | Resultado | Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `EXT-06B-01` | Migración Flyway `V4__create_revoked_tokens.sql` validada en PostgreSQL 16 | `PostgresTokenRevocationRegressionTest.java` | Flyway `DbValidate` + JPA `validate` | PostgreSQL 16 real | **PASS** | Esquema v4 validado sin errores |
| `EXT-06B-02` | Concurrencia de logout verificada también sobre PostgreSQL 16 real | `PostgresTokenRevocationRegressionTest.java` | `shouldHandleConcurrentLogoutOnRealPostgres` | PostgreSQL 16 real | **PASS** | Sin errores 500, 1 fila en `revoked_tokens`, `401` posterior |
| `EXT-06B-03` | Compatibilidad visual completa de CSP en navegador real | — | — | — | **NO EJECUTADO** | Sin Chrome DevTools en entorno; diferido a `FIN-05-007` (Fase 06-D) |
| `EXT-06B-04` | Exclusión de `Strict-Transport-Security` (HSTS) en HTTP local | `nginx.conf` | Inspección de cabeceras | Docker Nginx | **NO APLICA** | Entorno local HTTP sin TLS |
