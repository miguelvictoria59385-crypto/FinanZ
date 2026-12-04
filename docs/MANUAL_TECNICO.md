# Manual Técnico — FinanZ V1.0.0

---

## 1. Arquitectura General

FinanZ sigue una **arquitectura en capas** desplegada en tres contenedores Docker aislados en red interna (`finanz-data`), con exposición única de entrada por Nginx (`:5173`).

```mermaid
flowchart TB
  subgraph Client["Cliente (Browser)"]
    UI["React 18 + TypeScript + Tailwind + Recharts"]
  end

  subgraph Edge["Contenedor finanz-frontend (Nginx Alpine)"]
    NGX["Nginx Reverse Proxy + Security Headers (CSP, XFO, nosniff)"]
    DIST["Bundle Estático Vite (dist/)"]
  end

  subgraph App["Contenedor finanz-backend (Spring Boot 3.3.5 / Java 17)"]
    CTRL["Controllers REST (/api/*)"]
    SEC["Spring Security + JWT HS512 + RateLimitFilter"]
    SVC["Services Transaccionales (@Transactional)"]
    REPO["Spring Data JPA / Hibernate"]
  end

  subgraph Data["Contenedor finanz-db (PostgreSQL 16 Alpine)"]
    PG["PostgreSQL 16 (finanz_app DML / finanz_migration DDL)"]
    FLY["Migraciones Flyway V1..V4"]
  end

  UI -->|HTTP :5173| NGX
  NGX -->|Static| DIST
  NGX -->|/api/* proxy_pass| CTRL
  CTRL --> SEC --> SVC --> REPO --> PG
  FLY -.->|DDL controlado| PG
```

---

## 2. Frontend React

- **Stack:** React 18, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4, React Router 6.30.6, Axios, Recharts, Lucide React.
- **Estructura (`frontend/src/`):**
  - `routes/AppRouter.tsx` — Rutas protegidas (`ProtectedRoute`) y rutas públicas (`/login`, `/register`).
  - `context/AuthContext.tsx` — Gestión de sesión JWT en `sessionStorage` y limpieza automática ante `401`.
  - `services/api.ts` — Cliente Axios con interceptor de Bearer token y manejo centralizado de errores.
  - `pages/` — `auth/LoginPage.tsx`, `auth/RegisterPage.tsx`, `DashboardPage.tsx`, `TransactionsPage.tsx`, `CategoriesPage.tsx`, `BudgetsPage.tsx`, `SavingGoalsPage.tsx`, `StatisticsPage.tsx`, `ProfilePage.tsx`, `SettingsPage.tsx`.
  - `components/layout/MainLayout.tsx` — Layout responsive sin desbordamiento horizontal (`min-w-0` + `overflow-x-auto` en gráficos).

---

## 3. Backend Spring Boot y Modelo de Datos

- **Stack:** Java 17, Spring Boot 3.3.5, Spring Security, Spring Data JPA, Hibernate, Flyway, PostgreSQL Driver `42.7.4`.
- **Capas (`backend/src/main/java/com/finanz/api/`):**
  - `controller/` — `AuthController`, `TransactionController`, `CategoryController`, `BudgetController`, `SavingGoalController`, `DashboardController`, `StatisticsController`, `UserController`, `AdminController` (`/api/auth/**`, `/api/transactions/**`, `/api/categories/**`, `/api/budgets/**`, `/api/saving-goals/**`, `/api/dashboard/**`, `/api/statistics/**`, `/api/users/**`, `/api/admin/**`).
  - `security/` y `config/` — `SecurityConfig`, `JwtService`, `JwtAuthenticationFilter`, `AuthRateLimiter`, `CustomUserDetailsService`, `SecurityAuditLogger`, `SecurityUtils`, `ClientIpResolver` (Fail-Closed si `JWT_SECRET` < 64 bytes o credenciales por defecto inseguras).
  - `service/` — Lógica de negocio, validación de moneda `COP` (`BigDecimal` escala 2 `HALF_UP`), aislamiento por `userId` y auditoría SLF4J.
  - `repository/` y `entity/` — Persistencia JPA sobre las 7 tablas reales: `users`, `categories`, `transactions`, `budgets`, `saving_goals`, `goal_contributions`, `revoked_tokens`.
- **Modelo de Datos y Migraciones Flyway (`V1`..`V4`):** Ver el diagrama completo en [`DIAGRAMA_ENTIDAD_RELACION.md`](DIAGRAMA_ENTIDAD_RELACION.md) (`V1__init_schema.sql`, `V2__seed_base_categories.sql`, `V3__add_user_currency.sql`, `V4__create_revoked_tokens.sql`).

---

## 4. Seguridad, Autenticación JWT y Concurrencia Financiera

- **JWT y Sesiones ([`ADR-006`](security/ADR-006_JWT_SESSION_REVOCATION.md)):** Firma HS512 con `jti`, `iss`, `aud`, expiración por defecto de 30 minutos (`1800000 ms`) y revocación persistente en tabla `revoked_tokens` al cerrar sesión.
- **Autorización ([`AUTHORIZATION_MATRIX.md`](security/AUTHORIZATION_MATRIX.md)):** Todo recurso financiero consulta y filtra por `userId` del usuario autenticado; los endpoints `/api/admin/**` exigen `ROLE_ADMIN`.
- **Mínimo Privilegio PostgreSQL ([`ADR-007`](security/ADR-007_POSTGRESQL_LEAST_PRIVILEGE.md)):**
  - `finanz_migration`: ejecuta migraciones Flyway (`V1`..`V4`) y es propietario de objetos DDL.
  - `finanz_app`: usuario de runtime del backend (`SPRING_FLYWAY_ENABLED=false`), limitado a `SELECT, INSERT, UPDATE, DELETE` sin privilegios DDL.
- **Concurrencia Financiera ([`ADR-008`](security/ADR-008_FINANCIAL_CONCURRENCY.md)):** Los aportes a metas de ahorro usan bloqueo pesimista (`LockModeType.PESSIMISTIC_WRITE`) y validaciones transaccionales para evitar pérdida de actualizaciones.
- **Auditoría SCA y Vulnerabilidades Residuales:** Ver [`DEPENDENCY_AUDIT.md`](security/DEPENDENCY_AUDIT.md) y [`FINAL_SECURITY_ASSESSMENT.md`](security/FINAL_SECURITY_ASSESSMENT.md).

---

## 5. Docker, Nginx, Migraciones Flyway y Operaciones

- **Contenedores (`docker-compose.yml`):** `finanz-db` (`postgres:16-alpine`, `512m` RAM, `1.0` CPU), `finanz-backend` (`768m` RAM, `1.5` CPU), `finanz-frontend` (`192m` RAM, `0.5` CPU). Logs limitados con driver `json-file` (`10m`, 3-5 archivos).
- **Nginx (`frontend/nginx.conf`):** Proxy inverso `/api/` -> `http://backend:8080/api/`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
- **Backups y DR ([`BACKUP_AND_DR_POLICY.md`](operations/BACKUP_AND_DR_POLICY.md), [`RECOVERY_RUNBOOK.md`](operations/RECOVERY_RUNBOOK.md)):** Scripts `infra/postgres/backup-db.ps1` / `.sh` y `restore-db.ps1` / `.sh` (requiere token `RESTORE-LIVE-FINANZ-CONFIRMED` para la base activa).

---

## 6. Pruebas, CI/CD y Mantenimiento

- **Cobertura y Matriz ([`TEST_COVERAGE_MATRIX.md`](security/TEST_COVERAGE_MATRIX.md)):** Backend JaCoCo `90.55%` líneas / `70.18%` ramas; Frontend V8 `84.73%` líneas / `80.56%` funciones / `72.76%` ramas; PostgreSQL `7/7`; Playwright E2E `1/1`.
- **Pipeline CI/CD (`.github/workflows/ci.yml`, [`CI_CD_PIPELINE.md`](operations/CI_CD_PIPELINE.md)):** Jobs automatizados para Frontend, Backend, PostgreSQL 16 (mínimo privilegio), Security SCA (`Trivy 0.77.0` + `Gitleaks`) y Playwright.
- **Mantenimiento futuro:** Planificar en ventana controlada de Fase posterior el upgrade de `Spring Boot 3.3.5 -> 3.4+/3.5+`, `react-router-dom 6.30.6 -> 7.18.7`, terminación TLS en proxy público y registro de tarea programada de backups (`infra/postgres/register-backup-task.ps1`).
