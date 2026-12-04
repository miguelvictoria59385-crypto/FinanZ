# SECURITY FINDINGS — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)

## 1. Matriz Consolidada de Hallazgos

| ID | Hallazgo | Componente | Severidad | Evidencia | Impacto | Estado | Recomendación | Subfase |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-06-001** | JWT permanece válido tras logout hasta expirar (24h) | `JwtService`, `AuthController`, `TokenRevocationService` | **Crítica** | Confirmado en PF-002 (`/me` devuelve `200` con token post-logout) | Secuestro persistente de sesión si un token es capturado (bloqueante prod) | **Resuelto (Fase 06-B)** | JWT corto (30m) + `jti`/`iss`/`aud` + `revoked_tokens` Fail-Closed | **06-B** |
| **INF-06-002** | Runtime Spring Boot conecta a PostgreSQL como `Superuser` | `docker-compose.yml`, `docker-compose.prod.yml`, `infra/postgres/` | **Crítica** | Confirmado vía `\du`: `finanz_user` tiene `Superuser, Bypass RLS` | Compromiso total del motor DB ante fallo en app (bloqueante prod) | **Mitigado en aislado / Pendiente transición autorizada en volumen existente** | `ADR-007`, scripts `01-provision-roles.sql` y `02-transition-existing.sql`, `DB-PERM-001..020` aprobados | **06-C** |
| **SEC-06-003** | Fallbacks de secretos y contraseña admin en `application.yml` | `application.yml`, `application-prod.yml`, `docker-compose.yml` | **Alta** | Inspección: `JWT_SECRET`, `SPRING_DATASOURCE_PASSWORD`, `ADMIN_PASSWORD` con defaults | Uso silencioso de credenciales conocidas si falta env var en prod | **Resuelto (Fase 06-B)** | Fallbacks eliminados y validación de entropía de `JWT_SECRET` en arranque | **06-B** |
| **SEC-06-004** | Ausencia de rate limiting / protección fuerza bruta en Auth | `AuthController`, `AuthRateLimiter`, `ClientIpResolver` | **Alta** | Inspección + pruebas repetidas sin bloqueo en `/api/auth/login` | Ataques automatizados de diccionario/credential stuffing | **Resuelto (Fase 06-B)** | Rate limiting en memoria acotada (`429` + `Retry-After`) con proxy confiable | **06-B** |
| **INF-06-001** | Nginx sin cabeceras de seguridad HTTP (`CSP`, `nosniff`, framing) | `frontend/nginx.conf` | **Alta** | Inspección real de cabeceras en `http://localhost:5173/` | Mayor exposición ante XSS / clickjacking en SPA | **Resuelto (Fase 06-B)** | Configuradas `CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control` | **06-B** |
| **FIN-06-001** | Posible condición de carrera al recalcular `currentAmount` en metas | `SavingGoalService`, `SavingGoalRepository` | **Alta** | Inspección + prueba concurrente en PostgreSQL 16 | Pérdida de actualización ante aportes concurrentes | **Resuelto (Fase 06-C)** | `@Lock(PESSIMISTIC_WRITE)` selectivo por `(id, userId)` (`ADR-008`, `FIN-CON-001..015` aprobados) | **06-C** |
| **INF-06-003** | Swagger/OpenAPI y puertos `8080`/`55432` expuestos sin perfil prod | `SecurityConfig`, `docker-compose.yml`, `docker-compose.prod.yml` | **Media** | `http://localhost:8080/v3/api-docs` accesible `200 OK` | Enumeración de endpoints y bypass del proxy Nginx | **Resuelto (Fase 06-C)** | Swagger `404` en `prod`, loopback binding en dev y puertos `db`/`backend` deshabilitados en `docker-compose.prod.yml` | **06-C** |
| **SEC-06-006** | Ausencia de bitácora de auditoría de eventos de seguridad | `SecurityAuditLogger`, `AuthService`, `JwtAuthenticationFilter` | **Media** | Inspección: no se registran fallos de login ni acciones admin | Imposibilidad de investigar incidentes o detectar intrusiones | **Resuelto (Fase 06-B)** | Bitácora estructurada SLF4J (`FINANZ_SECURITY_AUDIT`) con sanitización y sin secretos | **06-B** |
| **SEC-06-007** | `react-router` / `react-router-dom` con advisories reportados | `frontend/package.json` | **Media** | `npm audit --json` (`CVE-2025-68470`, etc.) | Bajo en SPA sin SSR ni redirects dinámicos, pero requiere parche | **Potencial** | Actualizar `react-router-dom` a versión parcheada | **06-D** |
| **INF-06-004** | Sin límites de recursos Docker, nginx como root ni estrategia de backup | `docker-compose.yml`, `frontend/Dockerfile` | **Media** | Inspección de compose y Dockerfiles | Riesgo de agotamiento de recursos y pérdida de datos sin backup | **Confirmado** | Agregar `mem_limit`/`cpus`, `pg_dump` automatizado y usuario no-root | **06-D** |
| **FIN-05-007** | Inspección visual en navegador real pendiente de aceptación | `frontend` | **Baja** | `chrome_devtools` sin `DevToolsActivePort` | Sin validación visual directa en Chrome en esta sesión | **Ausencia de evidencia** | Completar checklist manual y/o Playwright en CI | **06-D** |
| **QA-06-001** | Sin métricas automatizadas de cobertura (`JaCoCo` / `Vitest`) | `pom.xml`, `package.json` | **Informativa** | Inspección | Dificulta medir cobertura real de líneas/ramas | **Mejora** | Configurar `JaCoCo` y `@vitest/coverage-v8` | **06-D** |

## 2. Resumen Cuantitativo

| Severidad | Confirmados | Potenciales / Otros | Total |
| :--- | :---: | :---: | :---: |
| Crítica | 2 | 0 | 2 |
| Alta | 3 | 1 | 4 |
| Media | 3 | 1 | 4 |
| Baja | 0 | 1 | 1 |
| Informativa | 0 | 1 | 1 |
| **Total** | **8** | **4** | **12** |
