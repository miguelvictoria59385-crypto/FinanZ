# Matriz Consolidada de Cobertura y Pruebas — FinanZ V1.0

| Suite / Capa | Comando | Resultado | Alcance |
|---|---|---|---|
| Backend JUnit + MockMvc (H2) | `mvn verify` | **28/28 PASS** (`90.55%` líneas, `70.18%` ramas) | Lógica financiera, seguridad JWT/rate-limit/IP/audit/revocación, controladores y ACL |
| PostgreSQL Real (`finanz_migration`) | `mvn -B test -Dtest=PostgresTransactionSearchRegressionTest,PostgresTokenRevocationRegressionTest,PostgresFinancialConcurrencyIntegrationTest` | **5/5 PASS** | Flyway V1–V4, `lower(bytea)`, concurrencia de aportes, revocación persistente |
| PostgreSQL Real (`finanz_app`) | `mvn -B test -Dtest=PostgresLeastPrivilegeIntegrationTest` | **2/2 PASS** | Atributos de rol, denegación DDL, CRUD + revocación con mínimo privilegio |
| Frontend Vitest + V8 | `npm run test:coverage` | **28/28 PASS** (`84.73%` L/S, `80.56%` F, `72.76%` B) | Utilidades monetarias COP, aislamiento de sesión, páginas y contexto |
| Playwright Navegador Real | `npx playwright test` | **1/1 PASS** (`UI-001`..`UI-020`) | Flujo completo sin mocks sobre `finanz-qa`, CSP, responsive, multiusuario |
| Continuidad Operativa (DR) | `backup-db.ps1` + `restore-db.ps1` | **DR-001..015 PASS** | Dump, SHA-256, guarda live, restore aislado, arranque app, no exposición HTTP |
