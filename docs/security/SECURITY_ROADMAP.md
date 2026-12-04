# SECURITY ROADMAP (FASE 06-B, 06-C, 06-D) — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Planificación técnica pendiente de aprobación de Dirección Técnica

---

## 1. Fase 06-B — Autenticación, Sesiones y Endurecimiento Perimetral (**Completada y Validada en 06-B.1**)

1. **Estado:** Implementada y validada en `feature/phase-06-b-auth-security` (`SEC-06-001`, `SEC-06-002`, `SEC-06-003`, `SEC-06-004`, `SEC-06-006`, `INF-06-001`).
2. **Documentación:** `ADR-006_JWT_SESSION_REVOCATION.md`, `AUTH_HARDENING_REPORT.md`, `AUTH_SECURITY_TEST_MATRIX.md`, `RATE_LIMITING_POLICY.md`, `SECURITY_LOGGING_SPEC.md`, `NGINX_SECURITY_HEADERS.md`, `SECRETS_MANAGEMENT.md`, `docs/phases/PHASE_06_B_REPORT.md`, `docs/phases/PHASE_06_B1_REPORT.md`.

---

## 2. Fase 06-C — Autorización, PostgreSQL e Integridad Financiera (**Cerrada en 06-C.1**)

1. **Estado:** Implementada, transicionada en `finanz-db` con autorización del propietario y validada en `feature/phase-06-c-data-security` (`INF-06-002`, `FIN-06-001`, `INF-06-003`, `SEC-06-004` resueltos).
2. **Documentación:** `ADR-007_POSTGRESQL_LEAST_PRIVILEGE.md`, `ADR-008_FINANCIAL_CONCURRENCY.md`, `POSTGRESQL_ROLE_MATRIX.md`, `POSTGRESQL_MIGRATION_RUNBOOK.md`, `AUTHORIZATION_MATRIX.md`, `FINANCIAL_CONCURRENCY_TESTS.md`, `NETWORK_SECURITY_POLICY.md`, `DATA_SECURITY_TEST_MATRIX.md`, `docs/phases/PHASE_06_C_REPORT.md`, `docs/phases/PHASE_06_C1_REPORT.md`.

---

## 3. Fase 06-D — Quality Assurance, Cobertura y Auditoría Final (**Cerrada en 06-D.1 para Entrega Académica**)

1. **Estado:** Cerrada para entrega académica, con observaciones y sin autorización de producción pública (`PHASE_06_D1_REPORT.md`, `FINAL_SECURITY_ASSESSMENT.md`, `RELEASE_SECURITY_CHECKLIST.md`).
2. **Resultados verificados:** Backend JaCoCo `90.55%` líneas / `70.18%` ramas; Frontend Vitest V8 `84.73%` líneas / `80.56%` funciones / `72.76%` ramas; PostgreSQL 16 `7/7` pruebas bajo mínimo privilegio (`finanz_app`/`finanz_migration`); Playwright `1/1` local (`UI-001`..`UI-020`, `1440x900`/`768x1024`/`390x844`); `DR-001`..`DR-015` y guarda `RESTORE-LIVE-FINANZ-CONFIRMED`; CI remoto (`47443372987`) verde en Frontend, Backend, PostgreSQL 16 y Security SCA/Secrets (`trivy:0.77.0` sin `--ignore-unfixed` + `gitleaks`).
3. **Observaciones abiertas (bloqueantes para producción pública / Fase futura):** Upgrade mayor de `Spring Boot 3.3.5 -> 3.4+/3.5+` y `react-router-dom 6.30.6 -> 7.18.7`, actualización de imágenes base Alpine/Postgres, `DS-0002` (`nginx-unprivileged`), TLS público y programación de backups en host destino (`register-backup-task.ps1`).
