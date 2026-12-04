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
| **STR-01** | S | `JwtService` / `AuthController` | Tokens JWT | Reutilización de JWT tras `/api/auth/logout` o robo en `sessionStorage` | Alto | `sessionStorage` en FE, firma HMAC | Revocación por `jti`, expiración corta, CSP | **Alto** | Implementar `SEC-06-001` y CSP |
| **STR-02** | S | `AuthController` (`/login`) | Identidades | Ataque de fuerza bruta o credential stuffing sin rate limiting | Alto | BCrypt, `401` uniforme | Rate limiting / bloqueo temporal / logs | **Alto** | Implementar `SEC-06-002` / `SEC-06-004` |
| **STR-03** | T | `SavingGoalService` | `saving_goals` | Condición de carrera en aportes concurrentes que altera `currentAmount` | Alto | `@Transactional` | Bloqueo pesimista o `@Version` | **Medio** | Bloqueo `PESSIMISTIC_WRITE` (`FIN-06-001`) |
| **STR-04** | R | `AuthService` / `AdminController` | Trazabilidad | Ausencia de bitácora de auditoría para logins fallidos y acciones admin | Medio | Logs estándar Tomcat/Spring | Auditoría estructurada de seguridad | **Medio** | Agregar logging de eventos (`SEC-06-006`) |
| **STR-05** | I | `application.yml` / `docker-compose.yml` | Secretos / Swagger | Fallbacks de contraseñas/`JWT_SECRET` en YAML y Swagger público en `:8080` | Alto | `.env` gitignored | Fallbacks removidos en prod, Swagger restringido | **Alto** | Perfiles `prod`, sin fallbacks (`SEC-06-003`) |
| **STR-06** | D | `Nginx` / `Spring Boot` | Disponibilidad | Sin límites de tasa ni límites de recursos en contenedores Docker | Medio | Paginación acotada (`size <= 100`), timeout Axios | Rate limiting, `mem_limit`/`cpus` | **Medio** | Rate limiting + límites Docker (`INF-06-004`) |
| **STR-07** | E | `PostgreSQL` (`finanz_user`) | Base de datos | Conexión de runtime con rol `Superuser` y `Bypass RLS` | Crítico | Aislamiento en capa de servicio JPA | Usuario app sin privilegios de superusuario | **Alto** | Separar rol migraciones vs runtime (`INF-06-002`) |
