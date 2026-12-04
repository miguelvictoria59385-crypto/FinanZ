# FinanZ — Plataforma Full Stack de Gestión Financiera Personal

**Versión:** `V1.0.0`  
**Autores:** Miguel Ángel Victoria Orozco y Santiago Cruz  
**Repositorio:** `https://github.com/miguelvictoria59385-crypto/FinanZ`

---

## 1. Descripción y Problema que Resuelve

**FinanZ** es una aplicación web Full Stack para la gestión de finanzas personales en **pesos colombianos (COP)**, diseñada para centralizar el control de ingresos, gastos, presupuestos mensuales, metas de ahorro y estadísticas financieras con aislamiento estricto por usuario.

Resuelve la dispersión de registros financieros en hojas de cálculo manuales y la ausencia de control presupuestario en tiempo real, ofreciendo trazabilidad persistente en PostgreSQL, cálculo atómico de balances y alertas automáticas al superar umbrales de presupuesto.

## 2. Objetivos

- Registrar y clasificar movimientos financieros (`INCOME` / `EXPENSE`) por categorías personalizadas y del sistema en moneda única **COP** (`BigDecimal`, escala 2, `HALF_UP`).
- Definir presupuestos mensuales por categoría y generar alertas preventivas y de exceso.
- Gestionar metas de ahorro con aportes concurrentes seguros (bloqueo pesimista en base de datos).
- Visualizar indicadores y gráficos en tiempo real en escritorio, tablet y móvil.
- Garantizar autenticación JWT HS512 con revocación persistente, mínimo privilegio PostgreSQL y aislamiento multiusuario.

## 3. Características Principales

- **Autenticación y Sesión:** Registro, login, perfil de usuario, cierre de sesión con revocación persistente (`revoked_tokens`) y manejo de expiración (`401`).
- **Dashboard y Estadísticas:** Balance neto, resumen mensual, gráficos interactivos (`Recharts`) y diseño responsive (`1440px`, `768px`, `390px`).
- **Transacciones y Categorías:** CRUD completo, filtros por tipo, categoría, rango de fechas y búsqueda de texto compatible con PostgreSQL.
- **Presupuestos y Metas:** Seguimiento de consumo porcentual, creación de metas y aportes atómicos sin condiciones de carrera.
- **Administración:** Panel de métricas globales exclusivo para rol `ADMIN`.

![Dashboard FinanZ](docs/assets/01-dashboard-desktop.png)

## 4. Arquitectura y Stack Tecnológico

```mermaid
flowchart LR
  U[Navegador Web] -->|HTTP :5173| N[Nginx Reverse Proxy + SPA React]
  N -->|Static Assets| FE[React 18 + TS + Vite + Tailwind]
  N -->|/api/*| BE[Spring Boot 3.3.5 + Java 17]
  BE -->|finanz_app DML / finanz_migration DDL| DB[(PostgreSQL 16 + Flyway)]
```

- **Frontend:** React 18, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4, React Router 6.30.6, Axios, Recharts, Lucide React, Nginx Alpine.
- **Backend:** Java 17, Spring Boot 3.3.5, Spring Security (JWT HS512), Spring Data JPA, Hibernate, Flyway.
- **Base de Datos:** PostgreSQL 16 Alpine con separación de roles `finanz_migration` (DDL) y `finanz_app` (DML).
- **Infraestructura y QA:** Docker Compose, JaCoCo, Vitest, Playwright, Trivy `0.77.0`, OSV-Scanner, Gitleaks, GitHub Actions.

## 5. Requisitos, Variables de Entorno, Instalación y Ejecución con Docker

### Requisitos
- **Git** (para clonar el repositorio).
- **Docker Desktop** (Windows/macOS) o **Docker Engine + Docker Compose v2** (Linux).
- **OpenSSL** o PowerShell (para generar `JWT_SECRET` seguro de >= 64 bytes).

### Variables de Entorno (`.env`)
Copiar `.env.example` a `.env` y reemplazar todos los valores `REPLACE_WITH_*` antes de iniciar:

| Variable | Descripción | Ejemplo / Valor esperado |
|---|---|---|
| `POSTGRES_DB` | Nombre de la base de datos PostgreSQL | `finanz_db` |
| `POSTGRES_USER` | Usuario DBA inicial del contenedor PostgreSQL | `finanz_user` |
| `POSTGRES_PASSWORD` | Contraseña DBA (reemplazar antes de levantar) | `REPLACE_WITH_STRONG_POSTGRES_PASSWORD` |
| `DB_PORT` | Puerto interno PostgreSQL | `5432` |
| `DB_APP_USER` | Rol de runtime de mínimo privilegio (DML) | `finanz_app` |
| `DB_APP_PASSWORD` | Contraseña de `finanz_app` | `REPLACE_WITH_STRONG_APP_DB_PASSWORD` |
| `DB_MIGRATION_USER` | Rol de migraciones Flyway (DDL) | `finanz_migration` |
| `DB_MIGRATION_PASSWORD` | Contraseña de `finanz_migration` | `REPLACE_WITH_STRONG_MIGRATION_DB_PASSWORD` |
| `SPRING_FLYWAY_ENABLED` | Deshabilitado en runtime (`false`); `true` solo durante migración | `false` |
| `BACKEND_PORT` | Puerto interno de Spring Boot en `finanz-data` | `8080` |
| `JWT_SECRET` | Secreto HS512 >= 64 bytes (`openssl rand -hex 64`) | `REPLACE_WITH_CSPRNG_64_BYTE_SECRET` |
| `JWT_EXPIRATION_MS` | Vigencia del token JWT en milisegundos (30 min) | `1800000` |
| `CORS_ALLOWED_ORIGINS` | Orígenes permitidos por CORS | `http://localhost:5173,http://localhost:80` |
| `ADMIN_EMAIL` | Correo del usuario administrador inicial | `admin@finanz.app` |
| `ADMIN_PASSWORD` | Contraseña fuerte del administrador inicial | `REPLACE_WITH_STRONG_ADMIN_PASSWORD` |
| `ADMIN_NAME` | Nombre visible del administrador | `Administrador FinanZ` |
| `FRONTEND_PORT` | Puerto HTTP expuesto por Nginx en host | `5173` |
| `VITE_API_URL` | Ruta base del proxy API en Nginx | `/api` |
| `VITE_DEMO_MODE` | Modo demo desactivado en entorno integrado | `false` |

### Instrucciones de Instalación y Ejecución
1. Clonar el repositorio y crear `.env`:
   ```bash
   git clone https://github.com/miguelvictoria59385-crypto/FinanZ.git
   cd FinanZ
   cp .env.example .env
   ```
2. Editar `.env` reemplazando todos los `REPLACE_WITH_*` con contraseñas fuertes y un `JWT_SECRET` generado con `openssl rand -hex 64`.
3. Iniciar PostgreSQL, aprovisionar roles de mínimo privilegio (`finanz_migration` y `finanz_app`) y aplicar migraciones Flyway (ver detalle completo en [`docs/GUIA_INSTALACION.md`](docs/GUIA_INSTALACION.md)):
   ```bash
   docker compose up -d db
   docker exec -i finanz-db psql -U finanz_user -d finanz_db \
     -v migration_password="'<TU_DB_MIGRATION_PASSWORD>'" \
     -v app_password="'<TU_DB_APP_PASSWORD>'" \
     < infra/postgres/01-provision-roles.sql
   ```
4. Levantar todo el stack (`db`, `backend`, `frontend`):
   ```bash
   docker compose up -d --build
   ```
5. Acceder a la aplicación en **`http://localhost:5173`** (el backend corre en red interna `finanz-data` detrás de Nginx en `/api`).
6. Para detener los contenedores conservando los datos: `docker compose stop`.

### Credenciales de Demostración Ficticias
> **Nota:** Las siguientes credenciales son **ficticias / sintéticas exclusivamente para demostración académica** en entorno local (no corresponden a cuentas reales ni al `.env` productivo).

- **Usuario estándar demo (registrar en `/register` durante la demostración):**
  - **Nombre:** `Estudiante Demo FinanZ`
  - **Correo:** `demo.sustentacion@finanz.local`
  - **Contraseña ficticia de ejemplo:** `DemoFinanZ!2026`
- **Administrador inicial (`ADMIN`):**
  - **Correo:** definido por `ADMIN_EMAIL` en `.env` (por ejemplo `admin@finanz.app`)
  - **Contraseña:** definida exclusivamente por `ADMIN_PASSWORD` en el archivo local `.env` (no almacenada en el repositorio)

## 6. Ejecución de Pruebas y Cobertura

- **Backend (H2 + JaCoCo):** `cd backend && mvn verify` -> **28/28** pruebas aprobadas; cobertura **90.55% líneas** / **70.18% ramas**.
- **PostgreSQL 16 Real (mínimo privilegio):** **7/7** pruebas aprobadas (`5/5` bajo `finanz_migration` + `2/2` bajo `finanz_app` con `PG_LEAST_PRIV_TEST=true`, `0` omitidas).
- **Frontend (Vitest + V8):** `cd frontend && npm run test:coverage` -> **28/28** pruebas aprobadas; cobertura **84.73% líneas / 80.56% funciones / 84.73% sentencias / 72.76% ramas**.
- **E2E Navegador Real (Playwright):** `cd tests/e2e-browser && npx playwright test` -> **1/1** suite integral (`UI-001`..`UI-020`, responsive `1440x900`/`768x1024`/`390x844`, CSP y accesibilidad).
- **Colección equivalente de pruebas API E2E:** [`tests/e2e/e2e_verify.ps1`](tests/e2e/e2e_verify.ps1) (flujo automatizado PowerShell sobre API REST: registro, login, categorías, transacciones, presupuestos, metas, aportes, dashboard, estadísticas y aislamiento multiusuario).

## 7. Seguridad Implementada

- JWT HS512 con `jti`, `iss`, `aud`, expiración de 30 minutos y revocación persistente en PostgreSQL.
- Fail-Closed en arranque sin secretos válidos, rate limiting en endpoints sensibles y auditoría SLF4J sin exposición de secretos.
- Aislamiento multiusuario estricto por `userId` en servicios y repositorios.
- Roles PostgreSQL de mínimo privilegio (`finanz_app` sin permisos DDL) y red `finanz-data` con `internal: true`.
- Headers de seguridad en Nginx (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).

## 8. Estructura del Repositorio

- `frontend/` — Aplicación React + Vite + Nginx (`Dockerfile`, `nginx.conf`).
- `backend/` — API REST Spring Boot + Flyway (`pom.xml`, `src/main`, `src/test`).
- `infra/postgres/` — Aprovisionamiento de roles y scripts de backup/restauración (`backup-db.*`, `restore-db.*`).
- `tests/` — Pruebas E2E API (`e2e/`) y navegador real Playwright (`e2e-browser/`).
- `docs/` — Manuales de entrega, reportes de fase, seguridad, operaciones y calidad.
- `.github/workflows/ci.yml` — Pipeline de CI/CD.

## 9. Documentación de Entrega

- [`docs/MANUAL_TECNICO.md`](docs/MANUAL_TECNICO.md)
- [`docs/DIAGRAMA_ENTIDAD_RELACION.md`](docs/DIAGRAMA_ENTIDAD_RELACION.md)
- [`docs/MANUAL_USUARIO.md`](docs/MANUAL_USUARIO.md)
- [`docs/GUIA_INSTALACION.md`](docs/GUIA_INSTALACION.md)
- [`docs/ENTREGA_V1.0.md`](docs/ENTREGA_V1.0.md)
- [`docs/GUIA_DEMOSTRACION.md`](docs/GUIA_DEMOSTRACION.md)
- [`CHANGELOG.md`](CHANGELOG.md)

## 10. Limitaciones Conocidas

- **Uso académico / local (no producción pública):** El proxy local opera sobre HTTP (`localhost:5173`); antes de exposición pública requiere terminación TLS/HTTPS.
- **Recuperación de contraseña:** El envío real de correo/tokens de recuperación no está implementado en V1.0.0; la ruta devuelve rechazo controlado sin simular recuperación ficticia.
- **Dependencias con upgrades mayores pendientes:** `Spring Boot 3.3.5` (OSS EOL 2025-06-30) y `react-router-dom@6.30.6` requieren aprobación de upgrade mayor para remediación definitiva (ver [`docs/security/DEPENDENCY_AUDIT.md`](docs/security/DEPENDENCY_AUDIT.md)).
- **Backups programados:** El script `infra/postgres/register-backup-task.ps1` se entrega listo para ejecución manual/autorizada por el propietario del host.
