# AuditorÃ­a de Dependencias (SCA) â€” FinanZ V1.0 (Fase 06-D)

Fecha de auditorÃ­a: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`

---

## 1. Resumen Ejecutivo

| Ecosistema | Herramienta / Alcance | CrÃ­ticas | Altas | Moderadas | Bajas | Estado |
|---|---|---:|---:|---:|---:|---|
| Frontend (`npm audit --json`) | Todas (`dependencies` + `devDependencies`) | 3 | 2 | 7 | 0 | Analizado (10 dev-only, 2 prod) |
| Frontend (`npm audit --omit=dev --json`) | Solo producciÃ³n (`runtime`) | **0** | **1** | **1** | **0** | **Mitigado / Planificado (sin upgrade mayor sin aprobaciÃ³n)** |
| Backend (`mvn dependency:tree`) | Spring Boot `3.3.5` + Java 17 + `jjwt 0.12.6` + Flyway `10.10.0` | N/A | N/A | N/A | N/A | Ãrbol completo registrado en `docs/security/maven_dependency_tree.txt` |
| Contenedores / FS (Trivy / Grype) | `aquasecurity/trivy:latest` | â€” | â€” | â€” | â€” | **NO EJECUTADO localmente** (imagen no disponible sin Docker login / red restringida); integrado en CI (`.github/workflows/ci.yml`) |

---

## 2. Hallazgos Frontend (`npm`)

### 2.1 Dependencias de ProducciÃ³n (`--omit=dev`)

| Paquete | Tipo | Severidad | Fix reportado por `npm audit` | DecisiÃ³n tÃ©cnica en Fase 06-D |
|---|---|---|---|---|
| `react-router` | Transitiva (`react-router-dom`) | `high` | `react-router-dom@7.18.7` (`isSemVerMajor: true`) | **DIFERIDO con plan controlado**: actualizar a `react-router-dom@7.x` es cambio mayor (*breaking change* fuera de la lÃ­nea aprobada `react-router-dom ^6.28.0`). No se ejecuta `npm audit fix --force`. |
| `react-router-dom` | Directa (`^6.28.0`) | `moderate` | `react-router-dom@7.18.7` (`isSemVerMajor: true`) | Igual que arriba; mitigado en runtime por Nginx CSP restrictivo, sanitizaciÃ³n React por defecto y validaciÃ³n estricta de rutas en `AppRouter.tsx`. |

### 2.2 Dependencias de Desarrollo (`devDependencies` â€” fuera de imagen de producciÃ³n Nginx)

Las otras 10 vulnerabilidades reportadas por `npm audit --json` (incluyendo las 3 crÃ­ticas y 1 alta restantes) pertenecen exclusivamente a herramientas de desarrollo y pruebas (`vitest`, `@vitest/coverage-v8`, `vite`, `esbuild`, `tinypool`, `glob`, `minimatch`, `test-exclude`, `vite-node`, `@vitest/mocker`). El `Dockerfile` multi-stage de `frontend/` solo copia `dist/` estÃ¡tico a `nginx:1.27-alpine`, por lo que **ninguna `devDependency` forma parte del artefacto desplegado**.

---

## 3. Dependencias Backend (`Maven`)

El inventario completo de 117 lÃ­neas generado mediante `mvn dependency:tree` se conserva en `docs/security/maven_dependency_tree.txt`. Puntos clave verificados:

- `org.springframework.boot:spring-boot-starter-parent:3.3.5` (gestiÃ³n centralizada de BOM).
- `io.jsonwebtoken:jjwt-api:0.12.6` (HS512 con `jti`, `iss`, `aud`).
- `org.flywaydb:flyway-core:10.10.0` + `flyway-database-postgresql`.
- `org.postgresql:postgresql` gestionado por Spring Boot BOM.
- `org.jacoco:jacoco-maven-plugin:0.8.12` (solo fase de build/test).

---

## 4. Plan de RemediaciÃ³n Controlada

1. **Inmediato (ejecutado en Fase 06-D):** SeparaciÃ³n estricta de `npm audit --omit=dev` en CI con umbral `--audit-level=critical` y generaciÃ³n de SBOM CycloneDX en cada build.
2. **Corto plazo (pre-Fase 07 / ventana aprobada):** Evaluar migraciÃ³n controlada de `react-router-dom` v6 â†’ v7 en rama dedicada con regresiÃ³n completa de `AppRouter.tsx`, `AuthShell` y Playwright E2E.
3. **Continuo en CI:** EjecuciÃ³n automÃ¡tica de `aquasecurity/trivy-action@0.28.0` y `gitleaks/gitleaks-action@v2.3.7` definidos en `.github/workflows/ci.yml`.
