# ADR-007 — Modelo de Mínimo Privilegio en PostgreSQL 16

- **Estado:** Aprobado para implementación y validación aislada (Fase 06-C — Dirección Técnica FinanZ)
- **Fecha:** 2026-12-03
- **Hallazgo atendido:** `INF-06-002` (Runtime Spring Boot conectando como `Superuser`)

## 1. Contexto y Diagnóstico

La auditoría física sobre `finanz_db` (PostgreSQL 16.16) confirmó que existe un único rol `finanz_user` con atributos `Superuser, Create role, Create DB, Replication, Bypass RLS`, propietario de las 8 tablas (`users`, `categories`, `transactions`, `budgets`, `saving_goals`, `goal_contributions`, `revoked_tokens`, `flyway_schema_history`) y 7 secuencias `*_id_seq`.

## 2. Decisión Arquitectónica: Separación en 3 Roles

| Rol | Atributos | Responsabilidad | Uso en Runtime Spring Boot |
| :--- | :--- | :--- | :--- |
| **`finanz_dba`** (o `POSTGRES_USER` existente) | `SUPERUSER` (administración excepcional) | Respaldos, aprovisionamiento inicial, creación/rotación de roles y recuperación | **Prohibido** |
| **`finanz_migration`** | `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS` | Propietario de tablas/secuencias de la aplicación; ejecuta Flyway (`V1..Vn`) | **Prohibido** (solo job/paso de migración) |
| **`finanz_app`** | `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS` | Runtime exclusivo de Spring Boot (DML estrictamente necesario + `USAGE` en secuencias) | **Obligatorio** |

- **Rol `readonly`:** No se crea en V1.0 por ausencia de herramienta BI/reporting separada; puede añadirse en fases futuras sin cambiar el modelo base.

## 3. Permisos Exactos de `finanz_app`

- **Esquema `public`:** `USAGE` únicamente (sin `CREATE`, `REVOKE CREATE ON SCHEMA public FROM PUBLIC` ya vigente en PostgreSQL 15+/16).
- **Tablas de negocio (`users`, `categories`, `transactions`, `budgets`, `saving_goals`, `goal_contributions`, `revoked_tokens`):** `SELECT, INSERT, UPDATE, DELETE` (sin `TRUNCATE`, `TRIGGER`, `REFERENCES`, `ALTER`, `DROP`).
- **Tabla `flyway_schema_history`:** **Ningún permiso** para `finanz_app` cuando las migraciones corren fuera del runtime; en caso de arranque unificado dev/staging donde Flyway valida sin migrar, como máximo `SELECT` si fuese estrictamente necesario, y en producción `spring.flyway.enabled=false` en el contenedor runtime (migraciones ejecutadas por servicio/job separado con `finanz_migration`).
- **Secuencias (`*_id_seq`):** `USAGE, SELECT` únicamente (sin `UPDATE` directo arbitrario si no es vía `nextval`/`currval` de `USAGE`).
- **`ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public`:** otorga automáticamente `SELECT, INSERT, UPDATE, DELETE` en nuevas tablas y `USAGE, SELECT` en nuevas secuencias a `finanz_app`.

## 4. Consecuencias y Riesgo Residual

- Un compromiso SQLi o de aplicación bajo `finanz_app` no puede crear/eliminar tablas, crear roles, leer `flyway_schema_history`, ni evadir RLS/límites administrativos.
- **Transición controlada:** El volumen `postgres_data` existente requiere ejecución explícita del runbook por el DBA/propietario (ver `POSTGRESQL_MIGRATION_RUNBOOK.md`).

