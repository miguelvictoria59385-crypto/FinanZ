# ADR-008 — Estrategia de Concurrencia Financiera (`FIN-06-001`)

- **Estado:** Aprobado e implementado (Fase 06-C — Dirección Técnica FinanZ)
- **Fecha:** 2026-12-03
- **Hallazgo atendido:** `FIN-06-001` (Posible condición de carrera al recalcular `currentAmount` en `SavingGoalService`)

## 1. Diagnóstico del Defecto

Bajo el aislamiento por defecto de PostgreSQL (`READ COMMITTED`), dos transacciones concurrentes en `SavingGoalService.addContribution` (o `deleteContribution` / `updateGoal`) leían la misma fila de `saving_goals` sin bloqueo, insertaban sus propios aportes en `goal_contributions` y ejecutaban `SUM(amount)` antes de que la otra transacción confirmara, provocando **actualizaciones perdidas (lost updates)** en `saving_goals.current_amount`.

## 2. Evaluación de Alternativas

| Criterio | Alternativa A: `@Lock(PESSIMISTIC_WRITE)` selectivo | Alternativa B: `@Version` optimista + reintentos | Alternativa C: Cálculo sin columna acumulada |
| :--- | :--- | :--- | :--- |
| Integridad bajo concurrencia | Muy alta (serializa escrituras sobre la fila objetivo) | Alta (requiere retry en cliente/servicio) | Muy alta |
| Impacto en migraciones / esquema | **Ninguno** (sin cambios DDL ni columnas nuevas) | Requiere columna `version` (nueva migración) | Requiere alterar esquema y DTOs/consultas |
| Riesgo de deadlocks | Mínimo (un único lock por `(id, user_id)` antes de modificar aportes) | Nulo (falla con `OptimisticLockException`) | Nulo |
| Compatibilidad con Fase 05 | **Total** | Media (409 en concurrencia legítima) | Baja |

## 3. Decisión

Se adopta la **Alternativa A (`@Lock(LockModeType.PESSIMISTIC_WRITE)`)** mediante `SavingGoalRepository.findByIdAndUserIdForUpdate(id, userId)` dentro de transacciones `@Transactional` cortas en `updateGoal`, `deleteGoal`, `addContribution` y `deleteContribution`, acompañado de `flush()` antes de `recalculateGoalAmount`.

## 4. Garantías y Límites

- **Orden consistente de bloqueos:** Siempre se adquiere primero el lock sobre la fila `saving_goals` (filtrada por `id` y `user_id`) antes de insertar/eliminar en `goal_contributions` y recalcular `current_amount`.
- **Presupuestos:** La unicidad concurrente en `budgets` se respalda por los índices únicos parciales `uq_budgets_global_month` y `uq_budgets_category_month` en PostgreSQL, mapeados a `409 Conflict` / `400 Bad Request` sin errores `500`.

