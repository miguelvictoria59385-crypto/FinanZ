# FINANZ — REPORTE FASE 06-C
## Autorización, Mínimo Privilegio PostgreSQL, Integridad Financiera y Concurrencia

- **Fecha:** 2026-12-03
- **Rama:** `feature/phase-06-c-data-security` (creada desde `e878a14`)
- **Estado:** Implementación y validación completadas localmente (sin `push` ni `merge`); transición de roles sobre el volumen existente de PostgreSQL pendiente de aprobación expresa del propietario

---

## 1. Resumen Ejecutivo

En la Fase 06-C se reconcilió la trazabilidad de Fase 06-B (`REV-009`, `REV-010`, `WEB-006`, `FE-011` + pruebas independientes `EXT-06B-*`) y se ejecutaron los cuatro bloques autorizados:
1. **Bloque A (PostgreSQL Mínimo Privilegio — `INF-06-002`):** Diseño de `ADR-007` (separación `finanz_dba` / `finanz_migration` / `finanz_app`), scripts parametrizados (`infra/postgres/01-provision-roles.sql` y `02-transition-existing.sql`), separación de credenciales Flyway/runtime en `application.yml`, `application-prod.yml` y `.env.example`, y validación integral `DB-PERM-001..020` en PostgreSQL 16 aislado (Escenario A y Escenario B sin pérdida de datos).
2. **Bloque B (Autorización, IDOR/BOLA y RBAC):** Matriz completa en `AUTHORIZATION_MATRIX.md` y suite `AuthorizationAclIntegrationTest.java` (`ACL-001..020`).
3. **Bloque C (Integridad Financiera y Concurrencia — `FIN-06-001`):** `ADR-008` y `@Lock(LockModeType.PESSIMISTIC_WRITE)` selectivo por `(id, userId)` en `SavingGoalRepository` / `SavingGoalService`, validado en PostgreSQL 16 real mediante `PostgresFinancialConcurrencyIntegrationTest.java` (`FIN-CON-001..015`).
4. **Bloque D (Infraestructura y Proxy Confiable — `INF-06-003`):** `docker-compose.prod.yml` sin publicación de puertos `8080`/`5432` y con `finanz_app`, binding loopback en `docker-compose.yml` de desarrollo, y lista CIDR explícita (`127.0.0.1/32,::1/128,172.16.0.0/12`) en `ClientIpResolver.java`.

---

## 2. Resultados de Verificación Observados

- **Frontend:** `npm run typecheck` (0 errores), `vitest run` (**3 archivos, 22/22 pruebas aprobadas**), `vite build` (exitoso; escaneo de artefactos `dist/assets/*.js` con 0 secretos).
- **Backend (H2 + Unitarias):** `mvn test`: **14/14 pruebas ejecutadas aprobadas** (`AuthorizationAclIntegrationTest` 1, `Phase06BAuthSecurityIntegrationTest` 3, `SecurityAndIsolationIntegrationTest` 1, `AuthRateLimiterTest` 3, `JwtServiceAndSecurityValidationTest` 4, `BudgetAndGoalCalculationTest` 2; 7 pruebas `postgres-test` omitidas en esa corrida y ejecutadas en las corridas dedicadas de PostgreSQL).
- **Backend (PostgreSQL 16.16 real — `finanz-db`):** `PostgresFinancialConcurrencyIntegrationTest` (2/2), `PostgresTokenRevocationRegressionTest` (2/2) y `PostgresTransactionSearchRegressionTest` (1/1): **5/5 aprobadas**.
- **Backend (PostgreSQL 16.16 aislado — `finanz_app`):** `PostgresLeastPrivilegeIntegrationTest`: **2/2 aprobadas** (`DB-PERM-001..020`).
- **Docker Compose + E2E (`tests/e2e/e2e_verify.ps1`):** **ALL E2E ASSERTIONS PASSED** (PF-001..008, ingresos `3.000.000 COP`, gastos `750.000 COP`, balance `2.250.000 COP`, meta `1.000.000 COP`, aporte `200.000 COP`, progreso `20%`, revocación JWT, multi-sesión, `429` y headers Nginx).

---

## 3. Intervenciones Administrativas Pendientes (Requieren Aprobación)

- Aplicar `infra/postgres/02-transition-existing.sql` sobre el volumen persistente `postgres_data` de `finanz-db` previa toma de respaldo `pg_dump -Fc` y actualizar `.env` con `DB_APP_USER=finanz_app` / `DB_APP_PASSWORD` y `SPRING_FLYWAY_ENABLED=false` (ver `docs/security/POSTGRESQL_MIGRATION_RUNBOOK.md`).
- Permanecen para Fase 06-D: `SEC-06-007`, `INF-06-004`, `QA-06-001` y `FIN-05-007`.
