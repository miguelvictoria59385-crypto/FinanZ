# ASSET INVENTORY — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Inventario verificado sobre repositorio y PostgreSQL 16

## 1. Inventario de Componentes Reales

- **Backend (`backend/src/main/java/com/finanz/api`):**
  - **Controllers (9):** `AuthController`, `UserController`, `CategoryController`, `TransactionController`, `BudgetController`, `SavingGoalController`, `DashboardController`, `StatisticsController`, `AdminController`.
  - **Services (7):** `AuthService`, `CategoryService`, `TransactionService`, `BudgetService`, `SavingGoalService`, `DashboardService`, `AdminMetricsService`.
  - **Repositories (6):** `UserRepository`, `CategoryRepository`, `TransactionRepository`, `BudgetRepository`, `SavingGoalRepository`, `GoalContributionRepository`.
  - **Entities (6 + 3 enums):** `User`, `Category`, `Transaction`, `Budget`, `SavingGoal`, `GoalContribution`; `Role`, `TransactionType`, `GoalStatus`.
  - **Security & Config (8):** `SecurityConfig`, `OpenApiConfig`, `DataInitializer`, `JwtService`, `JwtAuthenticationFilter`, `CustomUserDetails`, `CustomUserDetailsService`, `SecurityUtils`.
  - **Mapper, Exception & Util (7):** `FinanzMapper`, `GlobalExceptionHandler`, `ApiErrorResponse`, `BusinessRuleException`, `ResourceNotFoundException`, `UnauthorizedAccessException`, `MoneyUtils`.
  - **Migraciones Flyway (3):** `V1__init_schema.sql`, `V2__seed_base_categories.sql`, `V3__add_user_currency.sql`.
- **Frontend (`frontend/src`):**
  - **Páginas (10):** `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `DashboardPage`, `TransactionsPage`, `CategoriesPage`, `BudgetsPage`, `SavingGoalsPage`, `StatisticsPage`, `ProfilePage`, `SettingsPage` (+ `AuthShell`).
  - **Servicios y Estado (6):** `FinanzContext`, `apiClient`, `apiService`, `authTokenStore`, `storageService`, `mappers`.
- **Infraestructura:** `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `.env.example`.

## 2. Clasificación de Activos Críticos (CIA)

| Activo | Confidencialidad | Integridad | Disponibilidad | Impacto ante exposición / modificación |
| :--- | :--- | :--- | :--- | :--- |
| Identidades (`users`) | Alta | Alta | Alta | Suplantación y acceso no autorizado a cuentas |
| Hashes BCrypt (`password_hash`) | Crítica | Crítica | Alta | Compromiso de credenciales si se filtra y se crackea |
| Tokens JWT Bearer | Crítica | Crítica | Media | Secuestro de sesión hasta expiración (24h) |
| `JWT_SECRET` | Crítica | Crítica | Alta | Falsificación arbitraria de tokens para cualquier rol |
| Movimientos (`transactions`) | Alta | Crítica | Alta | Exposición de hábitos financieros / alteración de saldos |
| Presupuestos (`budgets`) | Media | Alta | Media | Alteración de alertas y control de gasto |
| Metas y aportes (`saving_goals`, `goal_contributions`) | Media | Crítica | Media | Inconsistencia de ahorro acumulado / pérdida de datos |
| Credenciales PostgreSQL | Crítica | Crítica | Alta | Control total de la BD (agravado por rol `Superuser`) |
| Métricas Admin | Media | Media | Media | Exposición de conteos globales de plataforma |

## 3. Limitaciones y Conclusiones

No existen backups automatizados configurados en el repositorio (`INF-06-004`). Todos los activos financieros privados residen en PostgreSQL con `NUMERIC(15,2)`.
