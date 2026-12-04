# PolÃ­tica de Respaldo y RecuperaciÃ³n ante Desastres (DR) â€” FinanZ V1.0

Fecha: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`

---

## 1. Objetivos RPO / RTO Medidos

| ParÃ¡metro | Objetivo Propuesto | Evidencia Medida (DR-001..DR-015) |
|---|---|---|
| **RPO** (Recovery Point Objective) | `<= 24 horas` (respaldo diario programado + respaldo previo a cada migraciÃ³n) | GeneraciÃ³n completa de dump en **1,182 ms** (`28,612 bytes` en esquema limpio) |
| **RTO** (Recovery Time Objective) | `<= 15 minutos` | RestauraciÃ³n verificada en **634â€“686 ms** + arranque completo de aplicaciÃ³n en **20,374 ms** (~21 s total en contenedor aislado) |

---

## 2. EstÃ¡ndar de Respaldo Automatizado

- **Scripts:**
  - Windows / PowerShell: `infra/postgres/backup-db.ps1`, `infra/postgres/restore-db.ps1`
  - Linux / Bash: `infra/postgres/backup-db.sh`, `infra/postgres/restore-db.sh`
- **Formato:** `pg_dump -Fc` (formato comprimido custom compatible con `pg_restore`).
- **Integridad:** VerificaciÃ³n obligatoria con `pg_restore --list` y archivo hermano `.sha256`.
- **UbicaciÃ³n:** Siempre **fuera del repositorio Git** (`$HOME/.finanz-backups` o `%USERPROFILE%\.finanz-backups`) y nunca bajo el root estÃ¡tico de Nginx (`DR_NGINX_BACKUP_CONTENT_TYPE=text/html`).
- **RetenciÃ³n:** 14 dÃ­as por defecto (configurable mediante `-RetentionDays` / `$5`).
- **Guarda de Seguridad:** `restore-db` bloquea por defecto la restauraciÃ³n sobre el contenedor vivo `finanz-db` salvo confirmaciÃ³n explÃ­cita (`-ForceLiveOverwrite` / `--force-live-overwrite`).

---

## 3. Resultados de Pruebas DR-001 a DR-015

| Prueba | DescripciÃ³n | Resultado |
|---|---|---|
| DR-001..004 | GeneraciÃ³n `pg_dump -Fc`, `pg_restore --list`, `.sha256` y retenciÃ³n | **PASS** (`durationMs=1182`, `sizeBytes=28612`) |
| DR-005 | Bloqueo de seguridad al intentar restaurar sobre `finanz-db` sin confirmaciÃ³n | **PASS** (`DR_SAFETY_GUARD_BLOCKED=True`) |
| DR-006 | Rechazo de respaldo corrupto por discrepancia SHA-256 | **PASS** (`DR_CORRUPT_BLOCKED=True`) |
| DR-007..011 | RestauraciÃ³n aislada en `finanz-dr-tgt` y conteo de tablas (`users`, `categories`, `flyway_schema_history`) | **PASS** (`durationMs=634â€“686`, `1,12,4`) |
| DR-012..014 | Arranque real de `finanz-api` sobre BD restaurada + login admin/user + consulta `/api/admin/categories` y `/api/categories` | **PASS** (`bootMs=20374`, `adminCats=12`, `userCats=12`) |
| DR-015 | VerificaciÃ³n de no exposiciÃ³n de backups por Nginx (`5173/backups/test.dump`) | **PASS** (`Content-Type: text/html`, sin descarga binaria) |

