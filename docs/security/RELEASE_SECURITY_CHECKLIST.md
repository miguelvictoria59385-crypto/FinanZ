# Checklist de Seguridad de Liberación — FinanZ V1.0

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Cobertura Backend >= 80% líneas, >= 70% ramas | **PASS** | JaCoCo `90.55%` líneas / `70.18%` ramas (`mvn verify`) |
| 2 | Cobertura Frontend >= 80% L/F/S, >= 70% ramas | **PASS** | V8 `84.73% / 80.56% / 84.73% / 72.76%` (`npm run test:coverage`) |
| 3 | Regresión PostgreSQL completa bajo `finanz_app` | **PASS** | 7/7 pruebas ejecutadas, 0 omitidas |
| 4 | Playwright E2E real + CSP + Responsive + Accesibilidad | **PASS** | `finanz.e2e.spec.ts` 1/1 (`1440x900`, `768x1024`, `390x844`) |
| 5 | Sin secretos en código ni en historial reciente | **PASS** | `.env` gitignored; `trivy fs --scanners secret --exit-code 1` (`0` secretos) + `gitleaks`; CI usa credenciales sintéticas |
| 6 | Respaldos y restauración DR verificables | **PASS** | `DR-001`..`DR-015` + guarda `RESTORE-LIVE-FINANZ-CONFIRMED` |
| 7 | Tratamiento de vulnerabilidades críticas/altas (`SEC-06-007`) y `DS-0002` | **OBSERVACIÓN ABIERTA (NO PRODUCCIÓN)** | Inventario completo Trivy `0.77.0` sin `--ignore-unfixed` (`DEPENDENCY_AUDIT.md`); requiere aprobación para migrar Spring Boot `3.3.5 -> 3.4+/3.5+`, `react-router-dom 6.30.6 -> 7.18.7`, imágenes base y `nginx-unprivileged` antes de producción pública |
| 8 | Programación automática de backups en host destino | **PENDIENTE DE AUTORIZACIÓN** | Procedimiento listo en `infra/postgres/register-backup-task.ps1` |
| 9 | Dictamen de cierre Fase 06 | **CERRADA (ENTREGA ACADÉMICA)** | Fase 06 cerrada para entrega académica, con observaciones y sin autorización de producción pública |

