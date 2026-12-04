# Pipeline CI/CD â€” FinanZ V1.0 (Fase 06-D)

Archivo: `.github/workflows/ci.yml`
Estado: **Implementado localmente (pendiente de ejecuciÃ³n remota hasta aprobaciÃ³n de `git push` / PR)**

---

## 1. Controles de Seguridad del Pipeline

- **Principio de mÃ­nimo privilegio (`GITHUB_TOKEN`):** `permissions: contents: read` a nivel de workflow.
- **Acciones pineadas:** Versiones explÃ­citas (`actions/checkout@v4.2.2`, `actions/setup-node@v4.1.0`, `actions/setup-java@v4.5.0`, `actions/upload-artifact@v4.4.3`, `aquasecurity/trivy-action@0.28.0`, `gitleaks/gitleaks-action@v2.3.7`).
- **Credenciales sintÃ©ticas:** Todas las contraseÃ±as y secretos JWT en CI son sintÃ©ticos de un solo uso para runners efÃ­meros.
- **Sin CD / Sin despliegue:** No existe ningÃºn job de despliegue productivo.

---

## 2. Jobs Configurados

1. `frontend-qa`: `npm ci`, `npm run typecheck`, `npm run test:coverage` (80/80/80/70), `npm run build`, `npm audit --omit=dev --audit-level=critical`, generaciÃ³n de SBOM CycloneDX y carga de artefactos.
2. `backend-qa`: `mvn -B verify` (JUnit 5 + JaCoCo 80% lÃ­neas / 70% ramas), generaciÃ³n de SBOM CycloneDX y carga de artefactos.
3. `postgres-security-qa`: Servicio PostgreSQL 16 + `mvn -B test -Dgroups=postgres-test`.
4. `security-sca`: Escaneo Trivy (`CRITICAL,HIGH`) y Gitleaks sobre el repositorio.
5. `e2e-playwright`: Levanta `docker-compose.qa.yml`, espera salud HTTP, ejecuta `tests/e2e-browser` con Playwright Chromium y ejecuta `down -v` en `if: always()`.

