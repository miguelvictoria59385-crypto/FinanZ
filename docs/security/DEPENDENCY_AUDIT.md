# DEPENDENCY AUDIT — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Fuente consultada:** `npm audit --json` (2026-12-03) y `mvn dependency:tree -Dscope=compile`

## 1. Frontend (`npm audit --json`)

Resumen reportado por `npm audit`: **8 vulnerabilidades** (2 críticas, 2 altas, 4 moderadas, 0 bajas).

| Dependencia | Versión / Alcance | Severidad | Identificadores | Aplicabilidad real a FinanZ |
| :--- | :--- | :--- | :--- | :--- |
| `vitest`, `@vitest/mocker`, `vite-node`, `tinypool` | `devDependencies` (`2.1.x`) | Crítica / Moderada | GHSA/advisories `1139528`, `1193683`, `1193684`, `1241260`, `1241261`, `1242767` | **No aplicables en runtime de producción** (solo entorno de pruebas locales) |
| `vite`, `esbuild` | `devDependencies` (`5.4.x`) | Alta / Moderada | `1102341`, `1116229`, `1120784`, `1242724`, etc. | **No aplicables en runtime de producción** (producción sirve bundle estático vía Nginx) |
| `react-router` / `react-router-dom` | Producción (`^6.28.0`) | Alta / Moderada | `CVE-2025-68470`, `CVE-2026-53669`, `CVE-2026-40181`, `1124272`, `1251043` | **Aplicabilidad baja/mitigada en código actual:** FinanZ no usa SSR (`deserializeErrors`) ni redirecciones con URLs controladas por el usuario; se recomienda actualizar a parche `6.x` reciente o `7.x` en Fase 06-D |

## 2. Backend (`mvn dependency:tree`)

Dependencias principales verificadas:
- `spring-boot-starter-web` / `security` / `data-jpa` / `validation`: `3.3.5` (Tomcat `10.1.31`, Jackson `2.17.2`).
- `org.postgresql:postgresql`: `42.7.4`.
- `org.flywaydb:flyway-core` + `flyway-database-postgresql`: `10.10.0`.
- `io.jsonwebtoken:jjwt-*`: `0.12.6`.
- `org.springdoc:springdoc-openapi-starter-webmvc-ui`: `2.6.0`.

## 3. Limitaciones y Recomendación

No se ejecutaron `OWASP Dependency-Check`, `OSV-Scanner` ni `Trivy` por no estar instalados en el host; su resultado para CVEs transitivos de Maven/imágenes base queda **inconcluso** hasta incorporarlos en CI/Fase 06-D.
