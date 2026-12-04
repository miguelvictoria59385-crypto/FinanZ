# OWASP ASSESSMENT — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Referencias utilizadas:**
  - **OWASP Top 10:2021**
  - **OWASP API Security Top 10:2023**
  - **OWASP ASVS v4.0.3** (Objetivo propuesto para datos financieros personales: **Nivel 2**, como marco de verificación; *no constituye certificación*).

## 1. Matriz OWASP Top 10:2021 & API Top 10:2023

| Categoría / Control | Estado | Evidencia verificada |
| :--- | :--- | :--- |
| **A01:2021 / API1:2023 — Broken Object Level Authorization (BOLA/IDOR)** | **Cumple** | `SecurityUtils.getCurrentUserId()` en todos los servicios + `findByIdAndUserId`; verificado en `SecurityAndIsolationIntegrationTest` y `e2e_verify.ps1` (`404` cruzado, `403` admin/user) |
| **A02:2021 — Cryptographic Failures** | **Cumple parcialmente** | BCrypt `$2a$10$` en `users.password_hash` y HMAC en JWT; **falta** eliminar fallbacks en `application.yml` y exigir TLS/HTTPS en despliegue productivo |
| **A03:2021 — Injection** | **Cumple** | Consultas JPQL parametrizadas vía Spring Data JPA (`lower(bytea)` corregido); cero `dangerouslySetInnerHTML`/`innerHTML` en frontend |
| **A04:2021 / API6:2023 — Insecure Design / Business Flows** | **Cumple parcialmente** | Política `COP` (`DEC-05-001`) y validación `amount > 0` con `BigDecimal`; **falta** bloqueo de concurrencia en `SavingGoalService` (`FIN-06-001`) |
| **A05:2021 / API8:2023 — Security Misconfiguration** | **No cumple** | Nginx sin cabeceras de seguridad (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`), `finanz_user` es `Superuser` en PostgreSQL, Swagger expuesto sin perfil `dev`, puertos `8080`/`55432` publicados |
| **A06:2021 — Vulnerable and Outdated Components** | **Cumple parcialmente** | `npm audit` reportó `react-router` (alto, mitigado en SPA sin SSR) y devDeps; falta `Trivy`/`Dependency-Check` para backend/imágenes |
| **A07:2021 / API2:2023 — Identification and Authentication Failures** | **No cumple** | JWT válido 24h sin revocación tras logout (`SEC-06-001`) y ausencia de rate limiting / protección fuerza bruta en `/api/auth/login` (`SEC-06-004`) |
| **A09:2021 — Security Logging and Monitoring Failures** | **No cumple** | No existe registro de eventos de seguridad (intentos fallidos, revocación, acciones administrativas) |
| **ASVS v4.0.3 V3 (Session) / V4 (Access Control) / V5 (Validation)** | **Cumple parcialmente** | V4 y V5 cumplen en gran medida; V3 incumple por ausencia de revocación de sesión (`SEC-06-001`) |

## 2. Conclusiones

La autorización a nivel de objeto (BOLA/IDOR) y la prevención de inyección SQL/XSS están sólidamente implementadas; las brechas prioritarias se concentran en gestión de sesiones (A07), endurecimiento de configuración/BD (A05) y concurrencia financiera (A04).
