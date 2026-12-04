# Política de Respaldo y Recuperación ante Desastres (DR) — FinanZ V1.0 (Fase 06-D.1)

Fecha: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`

---

## 1. Objetivos RPO / RTO Propuestos (No Garantías)

| Parámetro | Objetivo Propuesto | Evidencia Medida (DR-001..DR-015) |
|---|---|---|
| **RPO** (Recovery Point Objective) | **24 horas** (respaldo diario programado + respaldo previo a cada migración) | Generación completa de dump en **1,182 ms** (`28,612 bytes` en esquema limpio) |
| **RTO** (Recovery Time Objective) | **1 hora** | Restauración verificada en **634–686 ms** + arranque completo de aplicación en **20,374 ms** (~21 s total en contenedor aislado) |

---

## 2. Automatización y Controles de Seguridad

- **Scripts:** `infra/postgres/backup-db.ps1`, `backup-db.sh`, `restore-db.ps1`, `restore-db.sh`.
- **Programación reproducible Windows:** `infra/postgres/register-backup-task.ps1` (registra tarea diaria `FinanZ-Daily-Postgres-Backup` en el Programador de Tareas de Windows). **Estado actual:** script listo; la tarea programada **NO está activa todavía** y requiere autorización del propietario para su registro en el host.
- **Guarda anti-sobrescritura reforzada:** `restore-db.ps1` y `restore-db.sh` bloquean cualquier restauración sobre `finanz-db` salvo confirmación explícita mediante token `RESTORE-LIVE-FINANZ-CONFIRMED` tras detener el backend.
- **Integridad y retención:** `pg_dump -Fc`, `pg_restore --list`, `.sha256`, retención limitada a `*.dump*` dentro de `%USERPROFILE%\.finanz-backups` (fuera de Git y fuera de Nginx).

---

## 3. Matriz DR-001 a DR-015

| ID | Criterio | Resultado | Evidencia |
|---|---|---|---|
| DR-001..004 | Dump `pg_dump -Fc`, `pg_restore --list`, `.sha256` y retención | **PASS** | `durationMs=1182`, `sizeBytes=28612` |
| DR-005 | Bloqueo de seguridad al restaurar sobre `finanz-db` sin token | **PASS** | `DR_SAFETY_GUARD_BLOCKED=True` |
| DR-006..010 | Restauración aislada en `finanz-dr-tgt`, relaciones, importes, Flyway, roles | **PASS** | `durationMs=634–686`, `users=1, categories=12, flyway=4` |
| DR-011..012 | Arranque de backend y flujo E2E sobre BD restaurada | **PASS** | `bootMs=20374`, `adminCats=12`, `userCats=12` |
| DR-013 | Detección y bloqueo ante archivo corrupto (SHA-256 inválido) | **PASS** | `DR_CORRUPT_BLOCKED=True` |
| DR-014 | Retención aislada al directorio autorizado | **PASS** | Filtrado `*.dump*` en `BackupDir` |
| DR-015 | Respaldo inaccesible vía HTTP en Nginx | **PASS** | `Contains_PGDMP=False`, `Contains_HTML=True`, `NO_BACKUPS_DIR_IN_NGINX` |
