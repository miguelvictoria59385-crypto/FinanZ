# TEST COVERAGE MATRIX — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Herramientas de cobertura:** No hay `JaCoCo` en `pom.xml` ni `@vitest/coverage-v8` instalado en `frontend/package.json` (se propone incorporarlos en Fase 06-D; no se agregaron dependencias en Fase 06-A).

## 1. Inventario de Suites Existentes y Últimos Resultados Verificados

| Suite | Tipo | BD / Mocks | Alcance | Último resultado |
| :--- | :--- | :--- | :--- | :--- |
| `frontend/src/utils/money.test.ts` | Unitaria | Sin mocks | Aritmética entera, `toCents`, `COP` | **4/4 aprobadas** |
| `frontend/src/App.test.tsx` | Integración UI | Adaptador Axios mockeado | Flujos M1–M7, `ForgotPassword`, `COP` | **14/14 aprobadas** (simuladas) |
| `BudgetAndGoalCalculationTest.java` | Unitaria | Mockito | Alertas presupuesto, metas completadas | **2/2 aprobadas** |
| `SecurityAndIsolationIntegrationTest.java` | Integración API | H2 (`MODE=PostgreSQL`) | Auth, aislamiento, `DEC-05-001`, `search` | **1/1 aprobada** |
| `PostgresTransactionSearchRegressionTest.java` | Integración API | PostgreSQL 16 real + Flyway | Regresión `lower(bytea)` y aislamiento | **1/1 aprobada** |
| `tests/e2e/e2e_verify.ps1` | E2E HTTP | Docker Compose real | PF-001..008, aislamiento, `DEC-05-001` | **Aprobado** |

## 2. Brechas Críticas de Pruebas (Para Fase 06-D)

- Sin pruebas de **concurrencia** en aportes a metas (`SavingGoalService`).
- Sin pruebas de **revocación de JWT tras logout** ni **rate limiting** (se implementarán con Fase 06-B).
- Sin pruebas E2E automatizadas en navegador real (`Playwright`/`Cypress`) debido al bloqueo de Chrome DevTools.
- Sin métricas formales de cobertura de líneas/ramas (`JaCoCo` / `Vitest coverage`).
