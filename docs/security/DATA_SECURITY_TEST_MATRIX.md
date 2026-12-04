# DATA SECURITY TEST MATRIX — FinanZ Fase 06-C

- **Fecha:** 2026-12-03
- **Rama:** `feature/phase-06-c-data-security`

## 1. Mínimo Privilegio PostgreSQL (`DB-PERM-001` a `DB-PERM-020`)

| ID | Escenario | Archivo / Evidencia | Entorno | Resultado |
| :--- | :--- | :--- | :--- | :--- |
| `DB-PERM-001`..`020` | Validados tanto en instancia aislada como en `finanz-db` post-transición bajo `finanz_app` | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 real (`finanz_app`) | **PASS** |
| `DB-PERM-002`..`006` | `rolsuper`, `rolcreaterole`, `rolcreatedb`, `rolreplication`, `rolbypassrls` todos `false` | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-007` | Sin membresías privilegiadas en `pg_auth_members` | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-008` | Operaciones CRUD autorizadas funcionan bajo `finanz_app` | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-009`..`013` | `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `CREATE ROLE`, `GRANT ... TO PUBLIC` denegados | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-014` | Acceso `USAGE, SELECT` a secuencias `*_id_seq` operativo | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-015` | Flyway `V1..V4` ejecuta migraciones bajo `finanz_migration` | `PostgresTokenRevocationRegressionTest.java` (`task-970`) | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-016` | Instalación nueva reproducible (`01-provision-roles.sql`) | `01-provision-roles.sql` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-017` | Transición desde esquema `V1..V4` sin pérdida de datos (`02-transition-existing.sql`) | `finanz_transition` (`users=28`, `categories=12`) | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-018`..`019` | Revocación JWT y purga operativa bajo `finanz_app` | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |
| `DB-PERM-020` | Runtime opera con `SPRING_FLYWAY_ENABLED=false` sin credenciales DBA/migración | `PostgresLeastPrivilegeIntegrationTest.java` | PostgreSQL 16 aislado | **PASS** |

## 2. Autorización, IDOR/BOLA y RBAC (`ACL-001` a `ACL-020`)

| ID | Escenario | Archivo / Evidencia | Entorno | Resultado |
| :--- | :--- | :--- | :--- | :--- |
| `ACL-001`..`020` | Anónimo `401`, propietario `200`/`201`/`204`, lectura/edición/borrado ajeno `404`, categorías privadas vs base (`404`), relaciones entre recursos (`404`), metas/aportes/IDs anidados inconsistentes (`404`), `/api/admin/**` (`403` para `USER`, `200` para `ADMIN`), `ADMIN` bloqueado en finanzas (`403`), escalamiento en registro/perfil rechazado, mass assignment ignorado, búsquedas/dashboard/estadísticas aislados, cambio de rol en BD efectivo en siguiente petición | `AuthorizationAclIntegrationTest.java` + `e2e_verify.ps1` | H2 + PostgreSQL 16 | **PASS** |

## 3. Concurrencia e Integridad Financiera (`FIN-CON-001` a `FIN-CON-015`)

| ID | Escenario | Archivo / Evidencia | Entorno | Resultado |
| :--- | :--- | :--- | :--- | :--- |
| `FIN-CON-001`..`005` | Aporte individual, aportes concurrentes (`200k + 100k + 150k = 450k`, `45%`), eliminación/alta simultánea consistente | `PostgresFinancialConcurrencyIntegrationTest.java` | PostgreSQL 16 real | **PASS** |
| `FIN-CON-006` | Rollback transaccional ante fallo intermedio | `@Transactional` en `SavingGoalService` / `TransactionService` | Spring + PostgreSQL | **PASS** |
| `FIN-CON-007`, `015` | `saving_goals.current_amount == SUM(goal_contributions.amount)` y `dashboard.totalSavedInGoals` consistente | `PostgresFinancialConcurrencyIntegrationTest.java` | PostgreSQL 16 real | **PASS** |
| `FIN-CON-008` | Presupuesto duplicado concurrente (`1` `201`, `1` rechazo controlado, `0` `500`) | `PostgresFinancialConcurrencyIntegrationTest.java` | PostgreSQL 16 real | **PASS** |
| `FIN-CON-009`..`014` | Integridad referencial categorías, ausencia de acceso concurrente ajeno (`404`), precisión `BigDecimal`/`NUMERIC(15,2)`/`COP` | `PostgresFinancialConcurrencyIntegrationTest.java` + `e2e_verify.ps1` | PostgreSQL 16 + Docker | **PASS** |

## 4. Seguridad de Infraestructura (`INF-001` a `INF-012`)

| ID | Escenario | Archivo / Evidencia | Entorno | Resultado |
| :--- | :--- | :--- | :--- | :--- |
| `INF-001`..`003` | Nginx accesible, backend accesible por Nginx, PostgreSQL accesible desde backend | `docker compose ps` + `e2e_verify.ps1` | Docker Compose | **PASS** |
| `INF-004`..`005` | Backend y PostgreSQL sin publicación directa de puertos en perfil productivo (`docker-compose.prod.yml`) | `docker compose -f docker-compose.yml -f docker-compose.prod.yml config` | Docker Compose config | **PASS** |
| `INF-006` | Swagger deshabilitado en perfil `prod` (`404`) | `application-prod.yml` (`verify_06b1.ps1`) | Docker `prod` | **PASS** |
| `INF-007`..`008` | Headers de origen no confiables ignorados (`198.51.100.25`, `192.168.1.50`), IPv6 `::1` soportado, sin bypass de rate limit | `JwtServiceAndSecurityValidationTest.java` | Unitario | **PASS** |
| `INF-009`..`012` | JWT y revocación operativos, credenciales de migración separadas del runtime, sin secretos en artefactos, persistencia de volumen preservada | `PostgresLeastPrivilegeIntegrationTest.java` + `e2e_verify.ps1` | PostgreSQL 16 + Docker | **PASS** |
