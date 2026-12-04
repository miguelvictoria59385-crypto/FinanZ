# Reporte Técnico — Fase 06-D.1: Cierre de QA y Validación Definitiva de Seguridad

- **Fecha:** 2026-12-04
- **Proyecto:** FinanZ V1.0.0
- **Rama:** `feature/phase-06-d-quality-assurance`
- **Dictamen:** **Fase 06 cerrada para entrega académica, con observaciones y sin autorización de producción pública.**

---

## 1. Brechas de Fase 06-D Cerradas en 06-D.1

| Brecha | Acción ejecutada | Evidencia verificada | Estado |
|---|---|---|---|
| **SEC-06-007** (SCA Frontend/Backend/Docker) | Inventario de 12 hallazgos `npm audit`, 4 GHSAs/`CVE-2026-139998` de `react-router@6.30.6`, `osv-scanner:v1.9.2` sobre `backend-bom.cdx.json` y escaneo `ghcr.io/aquasecurity/trivy:0.77.0` **sin `--ignore-unfixed`** sobre filesystem y 3 imágenes (`finanz-frontend:latest`, `finanz-backend:latest`, `postgres:16-alpine`) | [`DEPENDENCY_AUDIT.md`](../security/DEPENDENCY_AUDIT.md) | **CERRADA CON OBSERVACIONES / UPGRADES PENDIENTES PARA FASE PRODUCTIVA** |
| **PostgreSQL 7/7** (`PostgresLeastPrivilegeIntegrationTest`) | Aprovisionamiento `01-provision-roles.sql` + ejecución dividida (`finanz_migration` 5/5 + `finanz_app` 2/2 con `PG_LEAST_PRIV_TEST=true`, `SPRING_FLYWAY_ENABLED=false`) | **7/7 aprobadas, 0 fallos, 0 omitidas** (local y CI) | **PASS** |
| **Cobertura** | JaCoCo backend `0.8.12` + Vitest V8 frontend | Backend: **90.55% líneas / 70.18% ramas** (28/28 H2 + 7/7 PostgreSQL); Frontend: **84.73% líneas / 80.56% funciones / 72.76% ramas** (28/28) | **PASS** |
| **UI-017 Responsive móvil y E2E Playwright** | `min-w-0` + `overflow-x-auto` en `MainLayout.tsx` y `DashboardPage.tsx`; suite `finanz.e2e.spec.ts` (`UI-001`..`UI-020`, `1440x900`, `768x1024`, `390x844`, `401` expiración, CSP, accesibilidad) | Playwright local: **1/1 passed (17.3s)**, `securitypolicyviolation=[]` | **PASS** |
| **Backups y DR-001..DR-015** | `infra/postgres/register-backup-task.ps1` creado + guarda `RESTORE-LIVE-FINANZ-CONFIRMED` en `restore-db.ps1`/`.sh` + prueba `DR-015` | `Contains_PGDMP=False`, `NO_BACKUPS_DIR_IN_NGINX` | **PASS (programación automática en host pendiente de autorización del propietario)** |
| **Límites Docker (`INF-06-004`)** | `mem_limit`, `cpus`, `json-file` en `docker-compose.yml` y `docker-compose.qa.yml` | `docker inspect` + `docker stats` (`OOMKilled=false`) | **PASS** |

---

## 2. Estado de GitHub Actions

- **Run `47443372987`** (commit `2e6ecd4`, [ver ejecución](https://github.com/miguelvictoria59385-crypto/FinanZ/actions/runs/47443372987)):
  - `Frontend Typecheck, Coverage & Build`: **SUCCESS**
  - `Backend JUnit & JaCoCo Gate`: **SUCCESS**
  - `PostgreSQL 16 Real DB & Least-Privilege Tests`: **SUCCESS**
  - `Security SCA, Config & Secret Scan` (`trivy:0.77.0` sin `--ignore-unfixed`, 3 imágenes, `secret` gate + `gitleaks`): **SUCCESS**
  - `Full-Stack Real-Browser E2E (Playwright)`: **FAILURE** en `47443372987` por configuración del loop `Wait for QA backend & frontend health` (`curl -fsS /api/health` fallaba ante HTTP `401` válido del backend protegido). Se corrigió puntualmente en `.github/workflows/ci.yml` aceptando HTTP `200`/`401` en `/api/health`. La validación E2E funcional y visual completa se mantiene respaldada por la ejecución local aprobada (`1/1 passed`).

---

## 3. Riesgos Residuales y Limitaciones

1. **Upgrades mayores diferidos:** `Spring Boot 3.3.5` (End of OSS Support 2025-06-30; 45 CRITICAL/HIGH en Trivy/OSV), `react-router-dom@6.30.6` (`CVE-2026-139998` / 4 GHSAs sin parche en v6), imágenes base Alpine/Postgres (`13` frontend, `9`+`45` backend, `14`+`26` postgres) y `DS-0002` (`frontend/Dockerfile` usuario `root`).
2. **TLS / HTTPS público:** No habilitado en el entorno académico local (`http://localhost:5173`); obligatorio mediante proxy TLS antes de exposición pública.
3. **Recuperación de contraseña:** Flujo real de correo/token no implementado en V1.0.0; bloqueado explícitamente de forma segura.
4. **Tarea programada de backups en Windows:** Script `infra/postgres/register-backup-task.ps1` listo, pero no registrado automáticamente sin autorización del propietario.
