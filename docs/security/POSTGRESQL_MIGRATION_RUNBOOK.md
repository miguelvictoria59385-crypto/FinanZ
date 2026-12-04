# POSTGRESQL MIGRATION RUNBOOK — FinanZ Fase 06-C

- **Objetivo:** Aprovisionar roles de mínimo privilegio (`finanz_migration`, `finanz_app`) sin pérdida de datos ni modificación de migraciones `V1..V4`.

## 1. Escenario A — Instalación Nueva (Base Vacía)

1. Crear roles mediante script idempotente (`infra/postgres/init-roles.sql` / bloque `DO $$ ... $$`) ejecutado por `finanz_dba` (`POSTGRES_USER`):
   - Crear `finanz_migration` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`).
   - Crear `finanz_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`).
   - `REVOKE CREATE ON SCHEMA public FROM PUBLIC;`
   - `GRANT USAGE, CREATE ON SCHEMA public TO finanz_migration;`
   - `GRANT USAGE ON SCHEMA public TO finanz_app;`
   - `ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO finanz_app;`
   - `ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO finanz_app;`
2. Ejecutar Flyway (`V1..Vn`) conectado como `finanz_migration`.
3. Iniciar `finanz-backend` conectado como `finanz_app` con `SPRING_FLYWAY_ENABLED=false` (en `prod`) y `hibernate.ddl-auto=validate`.

## 2. Escenario B — Transición de Instalación Existente (`finanz_db` con `V1..V4`)

> **Importante:** No ejecutar sobre el volumen existente sin aprobación expresa del propietario y respaldo previo verificado.

1. **Respaldo previo obligatorio:**
   ```bash
   docker exec finanz-db pg_dump -U <POSTGRES_USER> -Fc -d finanz_db > backup_pre_06c.dump
   ```
2. **Crear roles y transferir propiedad de objetos de negocio y `flyway_schema_history` a `finanz_migration`:**
   - Ejecutar script idempotente `infra/postgres/transition-existing-db.sql` (validado previamente en instancia PostgreSQL 16 aislada).
   - Transferir propiedad (`ALTER TABLE ... OWNER TO finanz_migration; ALTER SEQUENCE ... OWNER TO finanz_migration;`) sobre las 8 tablas y 7 secuencias.
   - Otorgar `SELECT, INSERT, UPDATE, DELETE` a `finanz_app` sobre las 7 tablas de negocio y `USAGE, SELECT` sobre las 7 secuencias.
   - Configurar `ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public ... TO finanz_app`.
3. **Verificación:**
   - Comprobar `\du` (`finanz_app` y `finanz_migration` sin atributos privilegiados).
   - Comprobar conteo de filas de `users`, `transactions`, `budgets`, `saving_goals`, `goal_contributions`, `revoked_tokens`.
   - Levantar `backend` con `finanz_app` y verificar `GET /api/auth/me` y `e2e_verify.ps1`.

## 3. Procedimiento de Rollback

1. Restaurar temporalmente `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` al usuario administrativo previo si el runtime `finanz_app` presenta algún fallo de permisos, **o**
2. Devolver propiedad de tablas/secuencias a `<POSTGRES_USER>`:
   ```sql
   REASSIGN OWNED BY finanz_migration TO <POSTGRES_USER>;
   ```
## 4. Registro de Ejecución Autorizada (Fase 06-C.1)

- **Respaldo previo:** `C:\Users\Miguel\.finanz-backups\finanz_db_pre_06c1_20261203_221301.dump` (`32.751` bytes, SHA-256 `87027F0AB6588767C97FF6D67511B32579C5915A9BE935DC4CD2C78B9363D612`, `89` líneas TOC) + roles en `finanz_roles_pre_06c1_20261203_221301.sql`.
- **Restauración aislada:** verificada en contenedor temporal (`RESTORE_EXIT=0`, 8/8 tablas y conteos exactos).
- **Transición en `finanz-db`:** ejecutada tras autorización expresa del propietario con rotación CSPRNG silenciosa de credenciales y verificación post-transición (`finanz_app` en `pg_stat_activity`, `0` pérdida de datos).

