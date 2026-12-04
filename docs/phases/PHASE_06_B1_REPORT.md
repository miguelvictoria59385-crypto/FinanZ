# FINANZ — REPORTE FASE 06-B.1
## Validación Final de Autenticación, Seguridad y Consolidación Git

- **Fecha:** 2026-12-03
- **Rama:** `feature/phase-06-b-auth-security` (base: `audit/phase-06-a` `09ac632`, descendiente de `5389f6d`)
- **Estado:** Validación final completada; listo para dictamen de Dirección Técnica y Pull Requests dependientes

---

## 1. Hallazgos Detectados y Correcciones Puntuales Aplicadas en 06-B.1

Durante la ejecución de las pruebas individuales de Fase 06-B.1 se detectaron y corrigieron 6 defectos/brechas reales:

1. **Concurrencia en `POST /api/auth/logout` (`REV-003`):** Dos solicitudes simultáneas sobre la misma sesión provocaban `UnexpectedRollbackException` (`HTTP 500`) al capturar `DataIntegrityViolationException` dentro de la misma transacción `@Transactional`. Se aisló la escritura en `TransactionTemplate` (`PROPAGATION_REQUIRES_NEW`) dentro de `TokenRevocationService.java` y se retiró `@Transactional` de `AuthService.logout(...)`.
2. **Identidad inexistente en JWT válido (`JWT-009`):** `JwtAuthenticationFilter.java` no capturaba `UsernameNotFoundException` cuando el `sub` de un JWT criptográficamente válido no existía en BD. Se agregó `try/catch (UsernameNotFoundException)` limpiando `SecurityContextHolder`, registrando `JWT_IDENTITY_NOT_FOUND` y devolviendo `401`.
3. **Contador independiente por cuenta normalizada (`RATE-001`):** `AuthRateLimiter.java` solo mantenía contador compuesto `email:ip`. Se agregó contador independiente `login:account:<normalizedEmail>` (5 fallos / 5 min) para bloquear fuerza bruta distribuida contra la misma cuenta sin bloqueos permanentes, limpiado al login exitoso.
4. **Aislamiento determinista entre sesiones concurrentes en Frontend (`FE-008`, `FE-009`):** Se agregó `sessionEpochRef` en `FinanzContext.tsx` para descartar respuestas financieras en vuelo de una sesión anterior tras `logout` + nuevo `login`, y vinculación `_requestAuthToken` en `apiClient.ts` para que un `401` tardío de la sesión A no cierre la nueva sesión B.
5. **TTL efectivo `1800000` ms y `.env.example` (`ETAPA 05`):** `.env` local y `.env.example` conservaban `JWT_EXPIRATION_MS=86400000`, y `.env.example` contenía `Admin12345!`. Se actualizaron ambos a `1800000` ms (30 min) y placeholders no utilizables.
6. **Cabeceras duplicadas en Nginx y `404` de Swagger en `prod` (`ETAPA 07`):** Se añadió `proxy_hide_header` en `frontend/nginx.conf` (`location /api/`) eliminando cabeceras duplicadas (`nosniff,nosniff`, `DENY,DENY`) y se manejó `NoResourceFoundException` con `404` en `GlobalExceptionHandler.java` (evitando `500` al consultar `/v3/api-docs` deshabilitado en `prod`).

---

## 2. Evidencias Verificadas

- **Trazabilidad individual:** Ver [AUTH_SECURITY_TEST_MATRIX.md](file:///C:/Users/Miguel/Downloads/FinanZ/docs/security/AUTH_SECURITY_TEST_MATRIX.md) (`AUTH-001..007`, `JWT-001..011`, `REV-001..010`, `RATE-001..007`, `WEB-001..006`, `FE-001..011`).
- **Persistencia tras reinicios (`REV-002`):** Confirmado en Docker Compose (`revoked_tokens` count = `1`, `HTTP 401` tras `docker compose restart backend` y tras `docker compose restart db` sin eliminar volúmenes).
- **Configuración efectiva en contenedor `finanz-backend`:** `SPRING_PROFILES_ACTIVE=prod`, `JWT_EXPIRATION_MS=1800000`, Swagger `/v3/api-docs` devuelve `404`, JWT real emitido con `alg=HS512`, `iss=finanz-api`, `aud=finanz-web`, `exp - iat == 1800` segundos y `jti` UUID único.
- **Seguridad HTTP vía Nginx:** Verificado `200`, `400`, `401`, `403`, `404` y `429` (`Retry-After: 300`) sin cabeceras duplicadas, `Cache-Control: no-store, no-cache, must-revalidate, private` en `/api/` y CORS estricto (`200` para `http://localhost:5173`, `403` sin `ACAO` para `https://evil.example`).
- **Auditoría de logs (`FINANZ_SECURITY_AUDIT`):** Verificados eventos reales en `docker logs finanz-backend` con timestamp UTC, `correlationId` UUID, IP cliente detrás de Nginx, `subject` enmascarado y prefijo `jti` (sin contraseñas, hashes, secretos ni JWT completos). Limitación vigente: logs emitidos a stdout de contenedor (sin agregador/retención externa dedicada).

---

## 3. Resultados Finales de Pruebas

- **Frontend:** `npm run typecheck` (0 errores), `vitest run` (**3 archivos, 21/21 pruebas aprobadas**), `vite build` (exitoso).
- **Backend (H2 + Unitarias):** `mvn test` (**13/13 pruebas ejecutadas aprobadas**; las 2 `postgres-test` omitidas en esa corrida y ejecutadas aparte).
- **Backend (PostgreSQL 16.16 real + Flyway v4):** `PostgresTokenRevocationRegressionTest` y `PostgresTransactionSearchRegressionTest` (**2/2 pruebas aprobadas**).
- **E2E Docker (`tests/e2e/e2e_verify.ps1`):** **ALL E2E ASSERTIONS PASSED** (PF-001..008, ingresos `3.000.000 COP`, gastos `750.000 COP`, balance `2.250.000 COP`, meta `1.000.000 COP`, aporte `200.000 COP`, progreso `20%`, revocación JWT, multi-sesión, `429` y headers Nginx).

---

## 4. Pendientes y Estrategia de Pull Requests

- **Pendientes fuera de alcance (Fases 06-C / 06-D):** `INF-06-002` (mínimos privilegios PostgreSQL para runtime), `FIN-06-001` (concurrencia en `SavingGoal`), `INF-06-003` (restringir puertos `8080`/`55432` en compose prod), `SEC-06-007`, `INF-06-004`, `QA-06-001` y `FIN-05-007` (inspección visual real en navegador + compatibilidad visual CSP).
- **Estrategia de PRs dependientes:** `origin/main` permanece en `612933d`; por lo tanto: (1) integrar `feature/phase-05-integration` (`5389f6d`) hacia `main`, y (2) integrar `feature/phase-06-b-auth-security` hacia `main`.
