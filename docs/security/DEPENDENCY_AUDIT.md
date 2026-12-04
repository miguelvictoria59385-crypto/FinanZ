# Auditoría Definitiva de Dependencias (SCA) y Contenedores — FinanZ V1.0 (Fase 06-D.1)

Fecha: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`
Control: `SEC-06-007`

---

## 1. Resumen Ejecutivo

| Alcance | Herramienta | Resultado observado | Estado |
|---|---|---|---|
| Frontend runtime (`npm audit --omit=dev --json`) | npm CLI | **0 críticas**, 1 alta (`react-router`), 1 moderada (`react-router-dom`) | **RIESGO ACEPTADO / PLAN DE MIGRACIÓN APROBACIÓN PENDIENTE** |
| Frontend total (`npm audit --json`) | npm CLI | 12 entradas (`3` críticas, `2` altas, `7` moderadas) | 10 son `devDependencies` (fuera de imagen Nginx) |
| Backend Maven (`backend-bom.cdx.json`) | `ghcr.io/google/osv-scanner:v1.9.2` | Múltiples hallazgos (incl. CVSS 9.8 `spring-webmvc`, 9.1 `spring-security-web`, 8.7 `jackson-core`) | **PENDIENTE / PLAN DE UPGRADE SPRING BOOT 3.4+/3.5+ (requiere aprobación de cambio de stack)** |
| Imagen `postgres:16-alpine` | `ghcr.io/aquasecurity/trivy:0.77.0` (sin `--ignore-unfixed`) | **40** (`14` OS `alpine 3.24.4` [0 CRIT, 14 HIGH, 14 fixable] + `26` en `/usr/local/bin/gosu` Go `stdlib@v1.24.6` [1 CRIT, 25 HIGH, 26 fixable], `0` unfixed, `0` secrets) | Mitigada por red `internal: true` sin exposición pública; actualización de imagen base en Fase 07 |
| Imagen `finanz-frontend:latest` | `ghcr.io/aquasecurity/trivy:0.77.0` (sin `--ignore-unfixed`) | **13** en paquetes OS `alpine 3.24.4` (`0` CRIT, `13` HIGH, `13` fixable, `0` unfixed, `0` secrets; 0 JAR/npm runtime en Nginx) | Mitigada por CSP, `X-Frame-Options`, headers Nginx |
| Imagen `finanz-backend:latest` | `ghcr.io/aquasecurity/trivy:0.77.0` (sin `--ignore-unfixed`) | **54** (`9` OS `alpine 3.24.4` [0 CRIT, 9 HIGH, 9 fixable] + `45` Java JAR [10 CRIT, 35 HIGH, 45 fixable], `0` unfixed, `0` secrets) | Ver sección 3 y sección 3.1 (Spring Boot 3.3.5 EOL OSS) |
| Filesystem del repositorio (`fs`) | `ghcr.io/aquasecurity/trivy:0.77.0` (`vuln,misconfig,secret`, sin `--ignore-unfixed`) | `45` en `backend/pom.xml` (10 CRIT, 35 HIGH) + `1` en `frontend/package-lock.json` (`CVE-2026-139998`, HIGH, `react-router@6.30.6`) + `1` misconfig `DS-0002` (`HIGH` en `frontend/Dockerfile`: usuario `root`) + `0` secrets | `0` secretos; `DS-0002` y upgrades mayores pendientes de aprobación |

---

## 2. Inventario Frontend (12 hallazgos `npm audit --json` sobre `react-router-dom@6.30.6`)

| CVE / GHSA | Paquete | Versión instalada | Severidad | Entorno | Versiones afectadas | Versión correctiva | Aplicabilidad en FinanZ | Estado |
|---|---|---|---|---|---|---|---|---|
| `GHSA-x8j4-g9rr-8j87` | `react-router` | `6.30.6` | **High** | Producción (transitiva) | `>=6.0.0 <7.18.3` | `react-router-dom@7.18.7` (major) | Baja (ReDoS en `matchPath`/`matchRoutes`; FinanZ es SPA cliente sin SSR ni rutas dinámicas complejas) | **MITIGADO / PLAN V7** |
| `GHSA-7m2v-44vx-v55w` | `react-router` | `6.30.6` | Moderate | Producción (transitiva) | `>=6.4.0 <7.18.3` | `react-router-dom@7.18.7` (major) | No aplicable (requiere `redirect()` en loaders/actions con input no confiable) | **MITIGADO / PLAN V7** |
| `GHSA-wrjc-x8rr-h8h6` | `react-router` | `6.30.6` | Moderate | Producción (transitiva) | `>=6.0.0 <7.18.0` | `react-router-dom@7.18.7` (major) | No explotable hoy (`<Link>` y `navigate()` usan únicamente rutas literales internas en `AppRouter.tsx`, `Header.tsx`, `Sidebar.tsx`) | **MITIGADO / PLAN V7** |
| `GHSA-337j-9hxr-rhxg` | `react-router` | `6.30.6` | Moderate | Producción (transitiva) | `>=6.4.0 <7.18.0` | `react-router-dom@7.18.7` (major) | No aplicable (SSR `deserializeErrors()` no usado; FinanZ no tiene SSR) | **MITIGADO / PLAN V7** |
| Via `react-router` | `react-router-dom` | `6.30.6` | Moderate | Producción (directa) | `6.0.0-alpha.0 - 7.17.0` | `react-router-dom@7.18.7` (major) | Wrapper directo de `react-router@6.30.6` | **MITIGADO / PLAN V7** |
| `GHSA-5xrq-8626-4rwp`, `GHSA-82fw-gwwq-j7x9` | `vitest` | `2.1.4` | Critical / Mod | Solo `devDependencies` | `<3.2.6` / `<4.1.11` | `vitest@5.1.2` (major) | No presente en imagen Nginx de producción | **DEV-ONLY** |
| `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` | `tinypool` | Transitiva (`vitest`) | Critical | Solo `devDependencies` | `<=2.1.0` / `<2.1.2` | `vitest@5.1.2` (major) | No presente en imagen Nginx de producción | **DEV-ONLY** |
| `GHSA-587h-7wmj-h5pm` (+7 Mod/Low) | `vite` | `5.4.21` | High / Mod | Solo `devDependencies` | `<=6.4.3` | `vitest@5.1.2` (major) | Dev server únicamente; producción sirve `dist/` vía Nginx | **DEV-ONLY** |
| `GHSA-67mh-4wv8-2f99` | `esbuild` | Transitiva (`vite`) | Moderate | Solo `devDependencies` | `<=0.24.2` | `vitest@5.1.2` (major) | Build-time únicamente | **DEV-ONLY** |
| `GHSA-qxg6-89mg-rqv8`, `GHSA-82fw-gwwq-j7x9` | `@vitest/mocker` | Transitiva (`vitest`) | Moderate | Solo `devDependencies` | `<=4.1.11` | `vitest@5.1.2` (major) | Test-only | **DEV-ONLY** |
| `GHSA-3g3m-2fjr-6pw4` | `glob` | Transitiva (`coverage-v8`) | Moderate | Solo `devDependencies` | `9.0.0 - 13.0.7` | `@vitest/coverage-v8@5.1.2` (major) | Test-only | **DEV-ONLY** |
| `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | `minimatch` | Transitiva (`coverage-v8`) | Moderate | Solo `devDependencies` | `7.0.0 - 11.0.7` | `@vitest/coverage-v8@5.1.2` (major) | Test-only | **DEV-ONLY** |
| Via `glob`, `minimatch` | `test-exclude` | Transitiva (`coverage-v8`) | Moderate | Solo `devDependencies` | `>=7.0.0` | `@vitest/coverage-v8@5.1.2` (major) | Test-only | **DEV-ONLY** |
| Via `vite` | `vite-node` | Transitiva (`vitest`) | Moderate | Solo `devDependencies` | `<=2.2.0-beta.2` | `vitest@5.1.2` (major) | Test-only | **DEV-ONLY** |
| Via `vitest`, `test-exclude` | `@vitest/coverage-v8` | `2.1.9` | Critical (transitiva) | Solo `devDependencies` | `<=3.2.7` | `@vitest/coverage-v8@5.1.2` (major) | Test-only | **DEV-ONLY** |

### Diagnóstico y Plan de Migración `react-router-dom` v6 -> v7
1. **No existe parche en la rama 6.x** para los 4 advisories de `react-router`; todas las correcciones oficiales requieren migrar a `>= 7.18.3` (`react-router-dom@7.18.7`).
2. **Riesgo de mantener 6.30.6:** Medio/Bajo en FinanZ (SPA sin SSR, sin `redirect()` de loaders y sin navegación a rutas dinámicas provenientes de query params), pero no cero ante futuras funcionalidades si se aceptaran rutas externas en `navigate()`.
3. **Plan de migración propuesto (requiere aprobación de Dirección Técnica):** Actualizar `react-router-dom` a `^7.18.7` en rama dedicada, habilitar flags de compatibilidad v7 (`v7_startTransition`, `v7_relativeSplatPath`), ejecutar `npm run typecheck`, `npm run test:coverage`, `npm run build` y suite Playwright completa.

---

## 3. Auditoría Backend (`osv-scanner:v1.9.2` sobre `backend-bom.cdx.json`) y Soporte Spring Boot 3.3.5

- **Estado de soporte:** **Spring Boot 3.3.x alcanzó End of OSS Support el 2025-06-30** (soporte comercial hasta 2026-06-30). Por esta razón, sus dependencias gestionadas (`spring-webmvc 6.1.14`, `spring-security-web 6.3.4`, `jackson-core/databind 2.17.2`, `tomcat-embed-core 10.1.31`, `logback-core 1.5.11`) presentan advisories en OSV, incluyendo `GHSA-pc63-qcmh-9cmg` (CVSS 9.8), `GHSA-mf92-479x-3373` (CVSS 9.1), `GHSA-r7wm-3cxj-wff9` (CVSS 8.7), `GHSA-j3rv-43j4-c7qm` / `GHSA-rmj7-2vxq-3g9f` (CVSS 8.1).
- **Decisión de gobernanza:** Por restricción de Fase 06-D.1 ("No cambiar el stack / No actualizar automáticamente versiones mayores"), no se migra Spring Boot `3.3.5` -> `3.4.x`/`3.5.x` sin aprobación explícita de Dirección Técnica. Se recomienda aprobar la actualización de Spring Boot BOM en una ventana controlada previa a despliegue productivo público.
- **Mitigaciones activas en FinanZ:** API detrás de Nginx (`frontend` reverse proxy), JSON estricto sin polimorfismo Jackson (`enableDefaultTyping` deshabilitado), Spring Security stateless JWT HS512 con `SecurityFilterChain` explícito y sin vistas SSR ni static file serving desde Spring MVC.

### 3.1 Auditoría Trivy `0.77.0` sin `--ignore-unfixed` (Filesystem + 3 Imágenes) y Justificación de Versión

- **Versión seleccionada y justificación:** Se seleccionó **`ghcr.io/aquasecurity/trivy:0.77.0`** (última release oficial estable publicada el `2026-12-01`), reemplazando `aquasecurity/trivy-action@v0.28.0` (que fallaba en CI por referencia rota a `aquasecurity/setup-trivy@v0.2.1`) y superando `0.58.1` para garantizar compatibilidad de esquema con `mirror.gcr.io/aquasec/trivy-db:2`, `mirror.gcr.io/aquasec/trivy-java-db:1` y el bundle de políticas `checks-client`.
- **Actualización de bases verificada:** Durante la auditoría se verificó la descarga e hidratación completa de `trivy-db:2` (`143.25 MiB`), `trivy-java-db:1` (`963.84 MiB`) y `checks-client` (`234.57 KiB`).
- **Desglose `Fixable` vs `Unfixed` (CRITICAL/HIGH, sin `--ignore-unfixed`):**
  - `fs` (`backend/pom.xml` + `frontend/package-lock.json` + Dockerfiles): `46` vulnerabilidades (`45` Java/Maven + `1` npm `CVE-2026-139998` en `react-router@6.30.6`), `46 fixable`, **`0 unfixed`**, **`1 misconfig HIGH`** (`DS-0002` en `frontend/Dockerfile`: imagen corre master Nginx como `root`), **`0 secrets`**.
  - `finanz-frontend:latest` (`alpine 3.24.4`): `13` (`0 CRITICAL`, `13 HIGH` en `libssl3`, `libcrypto3`, `libxml2`, `busybox`, `ssl_client`), `13 fixable`, **`0 unfixed`**, **`0 secrets`**.
  - `finanz-backend:latest` (`alpine 3.24.4` + Java JAR): `54` (`9` OS `alpine 3.24.4` [0 CRIT, 9 HIGH, 9 fixable] + `45` Java JAR [10 CRIT en `tomcat-embed-core@10.1.31`, `spring-security-web@6.3.4`, `spring-webmvc@6.1.14` + 35 HIGH en `spring-boot@3.3.5`, `spring-core/expression@6.1.14`, `spring-security-crypto@6.3.4`, `spring-data-commons@3.3.5`, `postgresql@42.7.4`, `jackson-core/databind@2.17.2`], `54 fixable`, **`0 unfixed`**, **`0 secrets`**).
  - `postgres:16-alpine` (`alpine 3.24.4` + `usr/local/bin/gosu` Go `stdlib@v1.24.6`): `40` (`14` OS `alpine 3.24.4` [0 CRIT, 14 HIGH, 14 fixable] + `26` Go `stdlib@v1.24.6` [1 CRIT `CVE-2025-68121`, 25 HIGH, 26 fixable]), `40 fixable`, **`0 unfixed`**, **`0 secrets`**.
- **Nota de gobernanza:** Ninguna vulnerabilidad fue silenciada ni ocultada con `.trivyignore` o `--ignore-unfixed`. El quality gate estricto bloqueante (`--exit-code 1`) se mantiene activo sobre secretos (`trivy fs --scanners secret` + `gitleaks`), mientras las vulnerabilidades `fixable` ligadas a upgrades mayores (`Spring Boot 3.3.5 -> 3.4+/3.5+`, `react-router-dom 6.30.6 -> 7.18.7`, rebuild de imágenes base Alpine/Postgres y `nginx-unprivileged` para `DS-0002`) quedan documentadas como **bloqueantes para liberación productiva** hasta autorización de Dirección Técnica en Fase 07.

---

## 4. Criterio de Excepción Temporal (Pre-Despliegue Productivo)

- **Responsable:** Dirección Técnica / Tech Lead FinanZ.
- **Fecha de revisión obligatoria:** Antes del despliegue productivo público (Fase 07).
- **Condición:** Evaluar y aprobar la migración de `Spring Boot 3.3.5 -> 3.4+/3.5+` y `react-router-dom 6.30.6 -> 7.18.7` en rama controlada con regresión completa.
