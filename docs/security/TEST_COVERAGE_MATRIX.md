# TEST COVERAGE MATRIX — FinanZ

- **Fecha de actualización:** 2026-12-03
- **Rama:** `feature/phase-06-b-auth-security`
- **Herramientas de cobertura:** Pendiente incorporar `JaCoCo` y `@vitest/coverage-v8` en Fase 06-D.

## 1. Inventario de Suites Ejecutadas y Resultados Verificados

| Suite | Tipo | BD / Mocks | Alcance | Último resultado |
| :--- | :--- | :--- | :--- | :--- |
| `frontend/src/utils/money.test.ts` | Unitaria | Sin mocks | Aritmética entera, `toCents`, `COP` | **4/4 aprobadas** |
| `frontend/src/Phase06BSecurity.test.ts` | Unitaria / Cliente | Adaptador Axios controlado | Normalización `429`/`503`, no-bucle en `/auth/logout` `401` | **2/2 aprobadas** |
| `frontend/src/App.test.tsx` | Integración UI | Adaptador Axios mockeado | Flujos M1–M7, `ForgotPassword`, `COP` | **14/14 aprobadas** (simuladas) |
| `BudgetAndGoalCalculationTest.java` | Unitaria | Mockito | Alertas presupuesto, metas completadas | **2/2 aprobadas** |
| `JwtServiceAndSecurityValidationTest.java` | Unitaria | Sin mocks | Claims `jti`/`iss`/`aud`, rechazo `HS256`/tampering, entropía `JWT_SECRET`, `ClientIpResolver` | **3/3 aprobadas** |
| `AuthRateLimiterTest.java` | Unitaria | Sin mocks | Bloqueo `login` (5 fallos), reset en éxito, bloqueo `register` por IP | **2/2 aprobadas** |
| `SecurityAndIsolationIntegrationTest.java` | Integración API | H2 (`MODE=PostgreSQL`) | Auth, aislamiento, `DEC-05-001`, `search` | **1/1 aprobada** |
| `Phase06BAuthSecurityIntegrationTest.java` | Integración API | H2 + `@SpyBean` | Revocación logout, multi-sesión, Fail-Closed `503`, `429` + `Retry-After`, límite >72 bytes | **2/2 aprobadas** |
| `PostgresTransactionSearchRegressionTest.java` | Integración API | PostgreSQL 16 real + Flyway | Regresión `lower(bytea)` y aislamiento | **1/1 aprobada** |
| `PostgresTokenRevocationRegressionTest.java` | Integración API | PostgreSQL 16 real + Flyway v4 | Persistencia en `revoked_tokens`, rechazo `401`, purga de expirados | **1/1 aprobada** |
| `tests/e2e/e2e_verify.ps1` | E2E HTTP | Docker Compose real | PF-001..008, revocación JWT, multi-sesión, `429`, cabeceras Nginx | **Aprobado** |

## 2. Brechas Pendientes para Fases 06-C y 06-D

- Pruebas de concurrencia en aportes a metas (`FIN-06-001`, Fase 06-C).
- Métricas formales de cobertura de líneas/ramas (`JaCoCo` / `@vitest/coverage-v8`, Fase 06-D).
- Pruebas E2E automatizadas en navegador real (`FIN-05-007`, Fase 06-D).
