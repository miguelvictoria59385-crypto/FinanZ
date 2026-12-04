# AUTHORIZATION MATRIX — FinanZ Fase 06-C

- **Fecha:** 2026-12-03
- **Mecanismo de identidad:** `JwtAuthenticationFilter` carga `CustomUserDetails` desde PostgreSQL (`CustomUserDetailsService`) en cada petición; los servicios obtienen `userId` exclusivamente vía `SecurityUtils.getCurrentUserId()` (nunca desde parámetros o cuerpos del cliente).

## 1. Matriz de Control de Acceso por Recurso

| Recurso | Operación | `USER` propietario | `USER` ajeno | `ADMIN` | Anónimo | Evidencia |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `Auth` (`/api/auth/register`, `/login`) | `POST` | `201` / `200` (rol forzado `USER`) | N/A | `200` (login) | Permitido | `SecurityConfig`, `AuthService` |
| `Auth` (`/api/auth/me`, `/logout`) | `GET` / `POST` | `200` | N/A | `200` | `401` | `SecurityConfig`, `AuthController` |
| `User` (`/api/users/me`) | `GET` / `PUT` | `200` (solo propio perfil, `COP`) | N/A | `200` (propio) | `401` | `UserController`, `UpdateProfileRequest` |
| `Category` (`/api/categories/**`) | `GET` / `POST` / `PUT` / `DELETE` | `200`/`201`/`204` (solo privadas propias) | `404` (privadas ajenas) | `403` | `401` | `CategoryController`, `CategoryService` |
| Categorías predeterminadas (`user_id IS NULL`) | `GET` (vía `/api/categories`) | `200` (lectura) | `200` (lectura) | `200` (en `/api/admin/categories`) | `401` | `CategoryService`, `AdminController` |
| Categorías predeterminadas (`PUT`/`DELETE` por `USER`) | `PUT`/`DELETE` `/api/categories/{id}` | `404` (bloqueado) | `404` | `403` en ruta `USER` | `401` | `findByIdAndUserId` exige `user_id = current` |
| `Transaction` (`/api/transactions/**`) | `GET`/`POST`/`PUT`/`DELETE` | `200`/`201`/`204` | `404` / no ve en filtros | `403` | `401` | `TransactionService` (`findByIdAndUserId`, `resolveAccessibleCategory`) |
| `Budget` (`/api/budgets/**`) | `GET`/`POST`/`PUT`/`DELETE` | `200`/`201`/`204` | `404` | `403` | `401` | `BudgetService` (`findByIdAndUserId`, `resolveExpenseCategory`) |
| `SavingGoal` (`/api/goals/**`) | `GET`/`POST`/`PUT`/`DELETE` | `200`/`201`/`204` | `404` | `403` | `401` | `SavingGoalService` (`findByIdAndUserId`) |
| `GoalContribution` (`/api/goals/{id}/contributions/**`) | `GET`/`POST`/`DELETE` | `200`/`201`/`204` | `404` | `403` | `401` | `findByIdAndSavingGoalIdAndUserId` |
| `Dashboard` (`/api/dashboard/**`) | `GET` | `200` (solo datos propios) | Aislado por `userId` | `403` | `401` | `DashboardService` |
| `Statistics` (`/api/statistics/**`) | `GET` | `200` (solo datos propios) | Aislado por `userId` | `403` | `401` | `DashboardService` |
| `Admin` (`/api/admin/categories/**`, `/metrics`) | `GET`/`POST`/`PUT`/`DELETE` | `403` | `403` | `200`/`201`/`204` | `401` | `SecurityConfig` (`hasRole("ADMIN")`) |

## 2. Evaluación RBAC y Mass Assignment

- **Registro:** `RegisterRequest` no incluye campo `role` ni `active`; `AuthService.register` asigna siempre `Role.USER`, `currency="COP"`, `active=true`. Campos JSON adicionales (`"role":"ADMIN"`, `"userId":1`) son ignorados por Jackson y nunca afectan la entidad.
- **Cambio de rol / desactivación en BD con sesión activa:** Como `JwtAuthenticationFilter` consulta `CustomUserDetailsService.loadUserByUsername(username)` en cada petición, una desactivación (`active=false`) o cambio de rol en PostgreSQL surte efecto **inmediatamente** en la siguiente petición sin esperar a que expire el JWT.
- **DTOs de respuesta:** `UserProfileResponse` expone únicamente `id`, `fullName`, `email`, `role`, `currency` (sin `passwordHash`).

