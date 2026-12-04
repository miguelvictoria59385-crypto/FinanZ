# FINANZ — REPORTE FASE 06-C.1
## Transición Controlada PostgreSQL, Validación de Infraestructura y Cierre de Seguridad de Datos

- **Fecha:** 2026-12-03
- **Rama:** `feature/phase-06-c-data-security`
- **Estado:** Transición autorizada ejecutada, stack endurecido operativo y validación completa aprobada

---

## 1. Respaldo, Restauración Aislada e Inventario

- **Respaldo fuera del repositorio:**
  - Datos/esquema: `C:\Users\Miguel\.finanz-backups\finanz_db_pre_06c1_20261203_221301.dump` (`32.751` bytes, `DUMP_EXIT=0`, SHA-256 `87027F0AB6588767C97FF6D67511B32579C5915A9BE935DC4CD2C78B9363D612`, `89` líneas TOC en `pg_restore --list`).
  - Roles globales: `C:\Users\Miguel\.finanz-backups\finanz_roles_pre_06c1_20261203_221301.sql` (`ROLES_EXIT=0`).
- **Restauración aislada (`finanz-restore-check-06c1`):** `RESTORE_EXIT=0`, 8/8 tablas e historial Flyway preservados íntegramente.
- **Inventario anterior vs posterior (`finanz-db`):**
  - `users`: 37 -> 37 | `categories`: 12 -> 12 | `transactions`: 24 -> 24 | `budgets`: 9 -> 9 | `saving_goals`: 10 -> 10 | `goal_contributions`: 11 -> 11 | `flyway_schema_history`: 4 -> 4 (`378640238`, `102166458`, `-1825197474`, `-2021774448`) | `revoked_tokens`: 11 -> 6 (purga `@Scheduled` de 5 expirados al arrancar).
  - `tx_total_amount`: `40.797.000,00 COP` -> `40.797.000,00 COP`; `inconsistent_goals`: `0` -> `0`.

---

## 2. Transición Controlada y Privilegios Efectivos (`INF-06-002`)

- **Autorización:** Aprobación expresa del propietario recibida en Punto de Control Administrativo (`ETAPA 04`).
- **Ejecución (`02-transition-existing.sql`):** Creados `finanz_migration` y `finanz_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`), transferidas las 8 tablas y 7 secuencias a `finanz_migration`, revocado `flyway_schema_history` a `PUBLIC`/`finanz_app`, y rotadas las credenciales con CSPRNG en `.env` local (`DB_APP_USER=finanz_app`, `SPRING_FLYWAY_ENABLED=false`).
- **Verificación real:** `pg_stat_activity` confirmó **10/10 conexiones del pool de Spring Boot operando como `finanz_app`** (`finanz_user` solo usado por `psql` administrativo). `INF-06-002` queda **Resuelto**.

---

## 3. Proxy Confiable y Topología Endurecida (`SEC-06-004`, `INF-06-003`)

- **Confianza del proxy (`ClientIpResolver.java`):** Eliminado `172.16.0.0/12`; valor por defecto `127.0.0.1/32,::1/128,frontend` con resolución DNS dinámica de `frontend` (TTL 10 s). `nginx.conf` sobrescribe `X-Real-IP $remote_addr` y `X-Forwarded-For $remote_addr`.
- **Prueba de contenedor no autorizado:** Petición directa desde `curlimages/curl` en `finanz_finanz-edge` con `X-Real-IP: 198.51.100.200` registró la IP real `172.22.0.4` en `FINANZ_SECURITY_AUDIT`, ignorando la cabecera falsificada.
- **Redes y puertos (`docker-compose.yml` + `docker-compose.prod.yml`):** `finanz-edge` (`frontend` + `backend`) y `finanz-data` (`internal: true`, `backend` + `db`). Solo `frontend` publica `5173->80`; `backend` (`8080/tcp`) y `db` (`5432/tcp`) no están publicados al host. Requisito documentado: Docker Compose >= v2.20.0 por uso de `!reset []`.

---

## 4. Resultados Finales de Regresión

- **Frontend:** `npm run typecheck` (`0` errores), `vitest run` (**3 archivos, 22/22 aprobadas**), `vite build` exitoso.
- **Backend (H2 + Unitarias):** `mvn test`: **14/14 ejecutadas aprobadas** (`0` fallos, `0` errores; 7 `postgres-test` omitidas en esa corrida).
- **Backend (PostgreSQL 16.16 real como `finanz_app`, `SPRING_FLYWAY_ENABLED=false`):** **7/7 pruebas aprobadas** (`PostgresFinancialConcurrencyIntegrationTest` 2, `PostgresLeastPrivilegeIntegrationTest` 2, `PostgresTokenRevocationRegressionTest` 2, `PostgresTransactionSearchRegressionTest` 1).
- **E2E (`tests/e2e/e2e_verify.ps1`):** **ALL E2E ASSERTIONS PASSED** contra el stack endurecido (`5173/api`).

---

## 5. Pendientes Diferidos a Fase 06-D

- `SEC-06-007` (`react-router-dom`), `INF-06-004` (límites de recursos Docker + backups automatizados), `QA-06-001` (`JaCoCo` / `@vitest/coverage-v8`) y `FIN-05-007` (inspección visual real en navegador + compatibilidad CSP).
