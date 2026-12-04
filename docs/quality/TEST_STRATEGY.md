# Estrategia Integral de Pruebas â€” FinanZ V1.0

Fecha: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`

---

## 1. PirÃ¡mide de Pruebas Vigente

| Nivel | TecnologÃ­a | Alcance | Entorno de EjecuciÃ³n |
|---|---|---|---|
| Unitarias Backend | JUnit 5 + Mockito | `MoneyUtils`, `JwtService`, `AuthRateLimiter`, `ClientIpResolver`, `SecurityAuditLogger`, `TokenRevocationService`, cÃ¡lculos financieros | JVM / Docker Maven |
| IntegraciÃ³n Backend (H2) | Spring Boot Test + MockMvc | `AuthorizationAclIntegrationTest`, `Phase06BAuthSecurityIntegrationTest`, `SecurityAndIsolationIntegrationTest`, `Phase06DComprehensiveApiTest` | H2 en memoria (perfil `test`) |
| IntegraciÃ³n Real PostgreSQL | JUnit 5 `@Tag("postgres-test")` | Flyway V1â€“V6, `lower(bytea)` fix, `finanz_app` mÃ­nimo privilegio (`DB-PERM`), revocaciÃ³n persistente (`REV`), concurrencia (`FIN-CON`) | PostgreSQL 16 real aislado |
| Unitarias & IntegraciÃ³n Frontend | Vitest + Testing Library + V8 | `money.test.ts`, `App.test.tsx`, `Phase06BSecurity.test.tsx`, `Phase06DCoverage.test.tsx` | JSDOM |
| E2E en Navegador Real | Playwright (`Chromium`) | `UI-001`..`UI-020`: flujos reales sin mocks, CSP, responsive, reload, aislamiento multiusuario, logout/401 | Stack Docker Compose aislado `finanz-qa` (`http://localhost:15173`) |
| Continuidad Operativa (DR) | Scripts `backup-db` / `restore-db` | `DR-001`..`DR-015`: `pg_dump -Fc`, SHA-256, `pg_restore --list`, safety guard, restore aislado y arranque real | Contenedores aislados `finanz-dr-*` |

---

## 2. PolÃ­tica de Aislamiento de Datos

- Ninguna prueba automatizada (H2, `postgres-test`, Playwright o DR) puede ejecutarse contra el volumen activo `postgres_data` del contenedor `finanz-db`.
- `docker-compose.qa.yml` utiliza almacenamiento efÃ­mero (`tmpfs`) y red aislada (`finanz-qa_finanz-qa-edge`, `finanz-qa_finanz-qa-data`).
- `infra/postgres/restore-db.ps1` y `.sh` bloquean por defecto cualquier intento de restauraciÃ³n sobre `finanz-db`.

