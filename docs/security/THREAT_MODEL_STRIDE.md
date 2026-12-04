# THREAT MODEL (STRIDE) — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Modelo de amenazas basado en la arquitectura real

## 1. Diagrama de Flujo de Datos (DFD) y Límites de Confianza

```mermaid
flowchart LR
    User["Usuario / Navegador"] -->|"HTTPS/HTTP :5173 (TB1: Internet -> Frontend)"| FE["React 18 + Axios\n(authTokenStore)"]
    FE -->|"Proxy /api/* + Bearer JWT"| Nginx["Nginx :80\n(finanz-frontend)"]
    Nginx -->|"HTTP :8080 (TB2: Proxy -> Backend)"| Sec["Spring Security\n(JwtAuthenticationFilter)"]
    Sec -->|"Auth / RBAC"| API["Spring Boot Controllers & Services"]
    API -->|"JDBC :5432 (TB3: Backend -> DB)"| PG[("PostgreSQL 16\n(finanz-db)")]
```

## 2. Matriz de Amenazas STRIDE

| ID | Cat | Componente | Activo | Descripción | Impacto | Controles existentes | Controles faltantes | Riesgo residual | Recomendación |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **STR-01** | S | `JwtService` / `AuthController` | Tokens JWT | Reutilización de JWT tras `/api/auth/logout` o robo en `sessionStorage` | Alto | JWT HS512 30m + `jti` + `revoked_tokens` Fail-Closed + CSP (`06-B`) | — | **Bajo** | Mitigado en Fase 06-B |
| **STR-02** | S | `AuthController` (`/login`) | Identidades | Ataque de fuerza bruta o credential stuffing | Alto | BCrypt, `401` uniforme + Rate Limiting cuenta/IP + `ClientIpResolver` CIDR (`06-B`/`06-C`) | — | **Bajo** | Mitigado en Fase 06-B/06-C |
| **STR-03** | T | `SavingGoalService` | `saving_goals` | Condición de carrera en aportes concurrentes que altera `currentAmount` | Alto | `@Transactional` + `@Lock(PESSIMISTIC_WRITE)` (`06-C`) | — | **Bajo** | Mitigado en Fase 06-C (`FIN-06-001`) |
| **STR-04** | R | `AuthService` / `JwtAuthenticationFilter` | Trazabilidad | Eventos de autenticación/autorización sin bitácora | Medio | `SecurityAuditLogger` SLF4J con `correlationId` (`06-B`) | Agregador/retención externa (`06-D`) | **Bajo** | Mitigado en Fase 06-B |
| **STR-05** | I | `application-prod.yml` / `docker-compose.prod.yml` | Secretos / Swagger | Fallbacks de contraseñas/`JWT_SECRET` y Swagger/puertos expuestos | Alto | Sin fallbacks, Swagger `404` en `prod`, puertos aislados (`06-B`/`06-C`) | — | **Bajo** | Mitigado en Fase 06-B/06-C |
| **STR-06** | D | `Nginx` / `Spring Boot` | Disponibilidad | Sin límites de recursos en contenedores Docker | Medio | Rate limiting, paginación acotada, timeout Axios | `mem_limit`/`cpus` (`INF-06-004`, `06-D`) | **Medio** | Diferido a Fase 06-D |
| **STR-07** | E | `PostgreSQL` (`finanz_user`) | Base de datos | Conexión de runtime con rol `Superuser` y `Bypass RLS` | Crítico | `ADR-007` + scripts y pruebas `DB-PERM` en aislado (`06-C`) | Aplicar transición en volumen existente tras aprobación | **Medio** | Mitigado en aislado; pendiente transición |
