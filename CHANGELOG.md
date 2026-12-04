# Changelog — FinanZ

Todos los cambios relevantes de este proyecto se documentan en este archivo.

## [1.0.0] — 2026-12-04

### Added
- Aplicación Full Stack **FinanZ V1.0.0** para gestión financiera personal en moneda única **COP** (`BigDecimal`, escala 2, `HALF_UP`).
- Autenticación JWT HS512 con `jti`, `iss`, `aud`, expiración configurable (30 min por defecto), rate limiting y revocación persistente en PostgreSQL (`revoked_tokens`).
- Gestión de usuarios, perfiles, categorías, transacciones (`INCOME`/`EXPENSE`), presupuestos mensuales con alertas y metas de ahorro con aportes atómicos bajo bloqueo pesimista (`PESSIMISTIC_WRITE`).
- Dashboard y módulo de estadísticas interactivas (`Recharts`) con diseño responsive (`1440px`, `768px`, `390px`).
- Panel de administración (`ADMIN`) con métricas agregadas y aislamiento multiusuario estricto (`USER`).
- Separación de roles PostgreSQL (`finanz_migration` para Flyway/DDL y `finanz_app` DML-only) y red interna Docker `finanz-data`.
- Proxy Nginx endurecido con `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Referrer-Policy`.
- Scripts de respaldo y restauración (`infra/postgres/backup-db.*`, `restore-db.*`, `register-backup-task.ps1`) con guarda explícita `RESTORE-LIVE-FINANZ-CONFIRMED`.
- Suite de pruebas Backend (`JaCoCo` 90.55% líneas / 70.18% ramas), PostgreSQL 16 real (7/7), Frontend (`Vitest` V8 84.73% líneas), Playwright E2E y CI/CD en GitHub Actions.
- Documentación académica y técnica completa (`README.md`, `MANUAL_TECNICO.md`, `MANUAL_USUARIO.md`, `GUIA_INSTALACION.md`, `ENTREGA_V1.0.md`, `GUIA_DEMOSTRACION.md`).

### Known Observations
- Sin TLS/HTTPS en proxy local; requiere proxy TLS externo antes de exposición pública.
- Upgrades mayores de `Spring Boot 3.3.5` y `react-router-dom@6.30.6` diferidos para ventana controlada posterior a la entrega académica.
