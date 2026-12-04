# POSTGRESQL ROLE MATRIX — FinanZ Fase 06-C

## 1. Matriz Comparativa (Estado Anterior vs Estado Objetivo)

| Aspecto | Estado Anterior (`finanz_user`) | `finanz_dba` | `finanz_migration` | `finanz_app` (Runtime) |
| :--- | :--- | :--- | :--- | :--- |
| `SUPERUSER` | Sí | Sí | No | **No** |
| `CREATEROLE` | Sí | Sí | No | **No** |
| `CREATEDB` | Sí | Sí | No | **No** |
| `REPLICATION` | Sí | Sí | No | **No** |
| `BYPASSRLS` | Sí | Sí | No | **No** |
| `CREATE` en `public` | Sí (Superuser) | Sí | Sí (para Flyway) | **No** |
| Propiedad de tablas/secuencias | `finanz_user` | No | **Sí** | **No** |

## 2. Matriz de Privilegios por Objeto (`finanz_app` y `finanz_migration`)

| Objeto | `finanz_migration` | `finanz_app` |
| :--- | :--- | :--- |
| `SCHEMA public` | `USAGE, CREATE` | `USAGE` |
| `users` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
| `categories` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
| `transactions` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
| `budgets` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
| `saving_goals` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
| `goal_contributions` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
| `revoked_tokens` | `OWNER` (`ALL`) | `SELECT, INSERT, UPDATE, DELETE` |
## 3. Función Residual de `finanz_user` Post-Transición (Fase 06-C.1)

- `finanz_user` se conserva exclusivamente como rol administrativo equivalente a `finanz_dba` para respaldos (`pg_dump`), restauración y administración excepcional vía `docker exec`.
- No es utilizado por `finanz-backend` ni por el flujo de migraciones (`finanz_migration`). Su contraseña deberá rotarse periódicamente según política operativa antes de producción.

