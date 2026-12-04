# ATTACK SURFACE — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Mapeo completo de endpoints, rutas e infraestructura

## 1. Matriz Completa de Endpoints REST (`Spring Boot`)

| Endpoint | Método | Controller | Auth | Rol | Propiedad | Validaciones | Riesgo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | `AuthController` | Pública | - | Nuevo `USER` | `@Valid` (`RegisterRequest`, `COP`) | Medio (sin rate limit; enumera email existente) |
| `/api/auth/login` | `POST` | `AuthController` | Pública | - | Credenciales | `@Valid` (`LoginRequest`) | Alto (sin rate limit / fuerza bruta) |
| `/api/auth/me` | `GET` | `AuthController` | JWT | Cualquiera | `SecurityUtils` | - | Bajo |
| `/api/auth/logout` | `POST` | `AuthController` | JWT | Cualquiera | Stateless | - | Alto (`JWT` sigue válido post-logout) |
| `/api/users/me` | `GET`, `PUT` | `UserController` | JWT | Cualquiera | `SecurityUtils` | `@Valid` (`UpdateProfileRequest`, `COP`) | Bajo |
| `/api/categories` | `GET`, `POST` | `CategoryController` | JWT | `USER` | `userId` o base | `@Valid` (`CategoryRequest`) | Bajo |
| `/api/categories/{id}` | `PUT`, `DELETE` | `CategoryController` | JWT | `USER` | `findByIdAndUserId` | `@Valid` + integridad tx/budget | Bajo |
| `/api/transactions` | `GET`, `POST` | `TransactionController` | JWT | `USER` | `SecurityUtils` | `@Valid`, fechas, `amount > 0` | Medio (paginación máx 100) |
| `/api/transactions/{id}` | `GET`, `PUT`, `DELETE` | `TransactionController` | JWT | `USER` | `findByIdAndUserId` | `@Valid` | Bajo |
| `/api/budgets` | `GET`, `POST` | `BudgetController` | JWT | `USER` | `SecurityUtils` | `@Valid`, unicidad mes/alcance | Bajo |
| `/api/budgets/alerts` | `GET` | `BudgetController` | JWT | `USER` | `SecurityUtils` | - | Bajo |
| `/api/budgets/{id}` | `PUT`, `DELETE` | `BudgetController` | JWT | `USER` | `findByIdAndUserId` | `@Valid` | Bajo |
| `/api/goals` | `GET`, `POST` | `SavingGoalController` | JWT | `USER` | `SecurityUtils` | `@Valid` | Bajo |
| `/api/goals/{id}` | `GET`, `PUT`, `DELETE` | `SavingGoalController` | JWT | `USER` | `findByIdAndUserId` | `@Valid` | Bajo |
| `/api/goals/{id}/contributions` | `GET`, `POST` | `SavingGoalController` | JWT | `USER` | `findByIdAndUserId` | `@Valid`, bloquea `COMPLETED` | Medio (concurrencia en `currentAmount`) |
| `/api/goals/{goalId}/contributions/{id}` | `DELETE` | `SavingGoalController` | JWT | `USER` | `findByIdAndSavingGoalIdAndUserId` | - | Medio (concurrencia en recálculo) |
| `/api/dashboard/*` | `GET` | `DashboardController` | JWT | `USER` | `SecurityUtils` | `months` acotado `1..12` | Bajo |
| `/api/statistics/*` | `GET` | `StatisticsController` | JWT | `USER` | `SecurityUtils` | `months` acotado `1..12` | Bajo |
| `/api/admin/categories` | `GET`, `POST` | `AdminController` | JWT | `ADMIN` | Base (`user_id IS NULL`) | `@Valid` | Bajo |
| `/api/admin/categories/{id}` | `PUT`, `DELETE` | `AdminController` | JWT | `ADMIN` | Base (`user_id IS NULL`) | `@Valid` + integridad tx | Bajo |
| `/api/admin/metrics` | `GET` | `AdminController` | JWT | `ADMIN` | Agregado anónimo | - | Bajo |
| `/v3/api-docs/**`, `/swagger-ui/**` | `GET` | Springdoc | Pública | - | N/A | - | Medio (expuesto sin perfil dev) |

## 2. Superficie Frontend e Infraestructura

- **Rutas públicas FE:** `/login`, `/register`, `/forgot-password`.
- **Rutas privadas FE (`USER`):** `/dashboard`, `/transactions`, `/categories`, `/budgets`, `/saving-goals`, `/statistics`, `/settings`, `/profile`.
- **Endpoints no consumidos por UI actual:** `/api/admin/**` (no existe vista admin en el frontend de Fase 05, pero siguen protegidos por `hasRole("ADMIN")` en `SecurityConfig`).
- **Puertos publicados en `docker-compose.yml`:** `5173->80` (Nginx), `8080->8080` (Spring Boot directo), `55432->5432` (PostgreSQL directo).

## 3. Conclusiones

La autorización en backend no depende de ocultamiento en frontend; el principal riesgo en superficie pública es la ausencia de rate limiting en `/api/auth/**` y la exposición de Swagger y puertos internos (`8080`, `55432`) en el compose base.
