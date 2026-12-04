# Reporte Técnico — Fase 06-D.1: Cierre de QA y Validación Definitiva de Seguridad

Fecha: 2026-12-03
Proyecto: **FinanZ V1.0**
Rama: `feature/phase-06-d-quality-assurance`

---

## 1. Brechas de Fase 06-D Cerradas en 06-D.1

| Brecha | Acción ejecutada | Evidencia verificada | Estado |
|---|---|---|---|
| **SEC-06-007** (SCA Frontend/Backend/Docker) | Inventario individual de los 12 hallazgos `npm audit`, análisis de los 4 GHSA de `react-router@6.30.6`, escaneo `osv-scanner:v1.9.2` sobre `backend-bom.cdx.json` y escaneo `trivy:0.58.1` sobre las 3 imágenes Docker | `docs/security/DEPENDENCY_AUDIT.md` | **MITIGADO / PENDIENTE APROBACIÓN DE UPGRADE MAYOR** |
| **PostgreSQL 7/7** (`PostgresLeastPrivilegeIntegrationTest` omitida) | Aprovisionamiento `01-provision-roles.sql` + ejecución dividida (`finanz_migration` 5/5 + `finanz_app` 2/2 con `PG_LEAST_PRIV_TEST=true`, `SPRING_FLYWAY_ENABLED=false`) | **7/7 aprobadas, 0 fallos, 0 omitidas** | **PASS** |
| **UI-017 Responsive móvil** (`390x844` `scrollWidth=442`) | Añadido `min-w-0` en `MainLayout.tsx` y `DashboardPage.tsx` + `overflow-x-auto` en contenedores de gráficos Recharts | Playwright `1440x900`, `768x1024` y `390x844` **PASS** (`scrollWidth <= innerWidth + 2`) | **PASS** |
| **UI-014, UI-018, UI-019, UI-020** | Ampliada suite `finanz.e2e.spec.ts` con expiración/token inválido (`401`), errores `400`/`401` reales, listener `securitypolicyviolation`, headers CSP/XFO/nosniff, accesibilidad y 8 capturas sintéticas | Playwright **1 passed (17.3s)**, `securitypolicyviolation=[]` | **PASS** |
| **Automatización y guarda de backups** | Creado `infra/postgres/register-backup-task.ps1` (pendiente de autorización del propietario para registrar tarea en Windows) y restringido `restore-db.ps1`/`.sh` con token explícito `RESTORE-LIVE-FINANZ-CONFIRMED` | Scripts verificados + `DR-015` `Contains_PGDMP=False` y `NO_BACKUPS_DIR_IN_NGINX` | **PASS (programación pendiente de autorización)** |
| **Verificación real de límites Docker (`INF-06-004`)** | Aplicados `mem_limit`, `cpus`, `json-file` a `docker-compose.qa.yml` e inspeccionado en vivo | `docker inspect` + `docker stats` (`OOMKilled=false`, uso <15% de cuota) | **PASS** |
| **CI/CD remoto** | Actualizado `.github/workflows/ci.yml` con timeouts, `01-provision-roles.sql` y 7/7 PostgreSQL; publicación y ejecución remota en curso | Ver sección de GitHub Actions en informe final | **EN CURSO / PENDIENTE DE RESULTADO REMOTO** |
