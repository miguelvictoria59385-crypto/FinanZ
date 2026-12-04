# SECURITY ROADMAP (FASE 06-B, 06-C, 06-D) — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Planificación técnica pendiente de aprobación de Dirección Técnica

---

## 1. Fase 06-B — Autenticación, Sesiones y Endurecimiento Perimetral (**Completada y Validada en 06-B.1**)

1. **Estado:** Implementada y validada en `feature/phase-06-b-auth-security` (`SEC-06-001`, `SEC-06-002`, `SEC-06-003`, `SEC-06-004`, `SEC-06-006`, `INF-06-001`).
2. **Documentación:** `ADR-006_JWT_SESSION_REVOCATION.md`, `AUTH_HARDENING_REPORT.md`, `AUTH_SECURITY_TEST_MATRIX.md`, `RATE_LIMITING_POLICY.md`, `SECURITY_LOGGING_SPEC.md`, `NGINX_SECURITY_HEADERS.md`, `SECRETS_MANAGEMENT.md`, `docs/phases/PHASE_06_B_REPORT.md`, `docs/phases/PHASE_06_B1_REPORT.md`.

---

## 2. Fase 06-C — Autorización, PostgreSQL e Integridad Financiera (**Completada — pendiente transición autorizada en volumen existente**)

1. **Estado:** Implementada y validada en `feature/phase-06-c-data-security` (`FIN-06-001` resuelto, `INF-06-003` resuelto, `INF-06-002` validado en PostgreSQL 16 aislado Escenario A y B con transición pendiente de aprobación del propietario sobre el volumen existente).
2. **Documentación:** `ADR-007_POSTGRESQL_LEAST_PRIVILEGE.md`, `ADR-008_FINANCIAL_CONCURRENCY.md`, `POSTGRESQL_ROLE_MATRIX.md`, `POSTGRESQL_MIGRATION_RUNBOOK.md`, `AUTHORIZATION_MATRIX.md`, `FINANCIAL_CONCURRENCY_TESTS.md`, `NETWORK_SECURITY_POLICY.md`, `DATA_SECURITY_TEST_MATRIX.md`, `docs/phases/PHASE_06_C_REPORT.md`.

---

## 3. Fase 06-D — Quality Assurance, Cobertura y Auditoría Final

1. **Objetivo:** Resolver `SEC-06-007`, `INF-06-004`, `FIN-05-007` y `QA-06-001`.
2. **Alcance:** Actualizar `react-router-dom`, incorporar `JaCoCo` y `@vitest/coverage-v8`, ejecutar `Trivy`/`Dependency-Check`, definir estrategia de backup `pg_dump`, límites Docker y validación E2E en navegador real.
3. **Dependencias:** Cierre de Fase 06-C.
4. **Archivos afectados:** `backend/pom.xml`, `frontend/package.json`, `docker-compose.yml`, scripts de backup y CI.
5. **Riesgos:** Cambios menores en `react-router-dom` si se sube a v7 (preferir parche 6.x compatible).
6. **Orden:** (1) Parche dependencias; (2) Cobertura `JaCoCo`/`Vitest`; (3) Escaneo `Trivy`/SCA; (4) Validación visual navegador y E2E final.
7. **Pruebas:** `npm audit` limpio en producción, reportes de cobertura generados, E2E + visual aprobados.
8. **Criterios de aceptación:** Cero bloqueantes críticos o altos abiertos para producción.
9. **Rollback:** Pinning de versiones previas en `package-lock.json`/`pom.xml`.
10. **Finalización:** Dictamen de liberación a producción por Dirección Técnica.
