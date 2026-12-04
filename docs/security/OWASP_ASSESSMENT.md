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
| **A01:2021 / API1:2023 — Broken Object Level Authorization (BOLA/IDOR)** | **Cumple** | `SecurityUtils.getCurrentUserId()` + `findByIdAndUserId`; verificado en `AuthorizationAclIntegrationTest` (`ACL-001..020`), `SecurityAndIsolationIntegrationTest` y `e2e_verify.ps1` |
| **A02:2021 — Cryptographic Failures** | **Cumple parcialmente** | BCrypt `$2a$10$` (límite 72 bytes UTF-8), JWT `HS512` con entropía validada, fallbacks eliminados (`06-B`); pendiente TLS/HTTPS en despliegue productivo |
| **A03:2021 — Injection** | **Cumple** | Consultas JPQL parametrizadas vía Spring Data JPA (`lower(bytea)` corregido); cero `dangerouslySetInnerHTML`/`innerHTML` |
| **A04:2021 / API6:2023 — Insecure Design / Business Flows** | **Cumple** | Política `COP` (`DEC-05-001`), `BigDecimal`/`NUMERIC(15,2)`, bloqueo `@Lock(PESSIMISTIC_WRITE)` en `SavingGoalService` (`FIN-CON-001..015`) |
| **A05:2021 / API8:2023 — Security Misconfiguration** | **Cumple parcialmente** | Cabeceras Nginx sin duplicados (`06-B.1`), Swagger `404` y puertos aislados en `docker-compose.prod.yml` (`06-C`), mínimo privilegio PostgreSQL validado en aislado (pendiente transición en volumen existente) |
| **A06:2021 — Vulnerable and Outdated Components** | **Cumple parcialmente** | `npm audit` reportó `react-router` (`SEC-06-007`); actualización y `Trivy`/SCA diferidos a Fase 06-D |
| **A07:2021 / API2:2023 — Identification and Authentication Failures** | **Cumple** | JWT `HS512` 30 min + revocación persistente Fail-Closed + rate limiting cuenta/IP + `ClientIpResolver` CIDR (`06-B`/`06-C`) |
| **A09:2021 — Security Logging and Monitoring Failures** | **Cumple parcialmente** | `SecurityAuditLogger` SLF4J estructurado con `correlationId` (`06-B`); retención/agregación externa pendiente para `06-D` |
| **ASVS v4.0.3 V3 (Session) / V4 (Access Control) / V5 (Validation)** | **Cumple** | V3 (revocación Fail-Closed + aislamiento FE), V4 (`ACL-001..020`) y V5 (límites monetarios/UTF-8) verificados en Fase 06-B/06-C |

## 2. Conclusiones

La autorización a nivel de objeto (BOLA/IDOR) y la prevención de inyección SQL/XSS están sólidamente implementadas; las brechas prioritarias se concentran en gestión de sesiones (A07), endurecimiento de configuración/BD (A05) y concurrencia financiera (A04).
