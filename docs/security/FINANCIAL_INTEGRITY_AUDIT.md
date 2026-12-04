# FINANCIAL INTEGRITY AUDIT — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Auditoría completada sobre servicios, utilidades y esquema PostgreSQL

## 1. Precisión Monetaria y Moneda `COP`

- **Backend:** Todos los importes usan `BigDecimal` con `MoneyUtils.normalize` (escala `2`, `RoundingMode.HALF_UP`) y columnas `NUMERIC(15,2)` con `CHECK (amount > 0)` / `CHECK (limit_amount > 0)` / `CHECK (target_amount > 0)`.
- **Frontend:** `money.ts` opera en centavos enteros (`toCents`/`fromCents`) y `parseSafeMoneyInput` exige enteros positivos en `COP`.
- **Política `DEC-05-001`:** Validada en DTOs (`RegisterRequest`, `UpdateProfileRequest`), UI (`ProfilePage`, `SettingsPage`) y contexto (`FinanzContext`).

## 2. Integridad Transaccional, Concurrencia y Reglas de Negocio

| Área | Control existente | Hallazgo / Riesgo detectado |
| :--- | :--- | :--- |
| Transacciones | `@Transactional`, `amount > 0`, validación tipo categoría == tipo tx | Sin idempotency key (reintentos rápidos pueden duplicar movimientos, riesgo bajo) |
| Presupuestos | Índices únicos parciales (`uq_budgets_global_month`, `uq_budgets_category_month`) + `DataIntegrityViolationException` -> `409` | Solo aplica a categorías `EXPENSE`; ingresos excluidos del cálculo |
| Metas de ahorro | `@Transactional`, bloquea aportes en `COMPLETED`/`CANCELLED`, suma vía `SUM(amount)` | **`FIN-06-001` (Alta):** `addContribution` y `deleteContribution` recalculan `currentAmount` sin bloqueo pesimista (`PESSIMISTIC_WRITE`) ni `@Version` optimista en `SavingGoal`, exponiendo race conditions ante aportes concurrentes |
| Dashboard | Consultas agregadas filtradas por `user_id` | Aportes a metas no se descuentan de `totalBalance` (regla vigente documentada) |

## 3. Auditoría PostgreSQL (Solo Lectura)

- **Esquema e índices:** `users_email_key`, `idx_transactions_user_date`, `idx_transactions_user_category`, `idx_saving_goals_user`, `idx_goal_contributions_goal`, `uq_categories_*`, `uq_budgets_*` verificados en `finanz_db`.
- **Integridad referencial:** `ON DELETE CASCADE` en relaciones de usuario/meta/presupuesto y `ON DELETE RESTRICT` en `transactions.category_id` (evita huérfanos).
- **Privilegios (`INF-06-002`):** El usuario de conexión `finanz_user` posee atributos `Superuser, Create role, Create DB, Replication, Bypass RLS`, incumpliendo el principio de mínimo privilegio para ejecución en producción.
