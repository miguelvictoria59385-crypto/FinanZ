# Runbook de Recuperación ante Desastres — FinanZ V1.0

---

## 1. Respaldo Manual o Programado

```powershell
.\infra\postgres\backup-db.ps1 -ContainerName finanz-db -DatabaseName finanz_db -PgUser finanz_admin
```

Linux:
```bash
./infra/postgres/backup-db.sh finanz-db finanz_db finanz_admin "$HOME/.finanz-backups" 14
```

---

## 2. Restauración de Validación en Contenedor Aislado (Recomendado)

1. Levantar contenedor PostgreSQL 16 temporal (`finanz-dr-tgt`).
2. Ejecutar:
```powershell
.\infra\postgres\restore-db.ps1 -BackupFile "$env:USERPROFILE\.finanz-backups\finanz_db_YYYYMMDD_HHMMSS.dump" -TargetContainer finanz-dr-tgt -TargetDb finanz_dr_db -TargetUser finanz_admin
```
3. Verificar conteos en `users`, `transactions`, `budgets`, `saving_goals`, `revoked_tokens` y `flyway_schema_history`.

---

## 3. Restauración sobre Entorno Principal (Solo tras falla crítica aprobada)

1. Detener `finanz-backend` (`docker compose stop backend`) para evitar escrituras concurrentes.
2. Tomar respaldo de emergencia del estado actual antes de sobrescribir.
3. Ejecutar con bandera explícita:
```powershell
.\infra\postgres\restore-db.ps1 -BackupFile "<ruta_dump>" -TargetContainer finanz-db -TargetDb finanz_db -TargetUser finanz_admin -ForceLiveOverwrite
```
4. Re-verificar permisos de `finanz_app` (`SELECT/INSERT/UPDATE/DELETE` sin DDL) y reiniciar `backend` (`docker compose up -d backend`).

