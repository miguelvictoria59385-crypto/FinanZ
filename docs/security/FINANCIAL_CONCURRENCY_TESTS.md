# FINANCIAL CONCURRENCY TESTS — FinanZ Fase 06-C

- **Fecha:** 2026-12-03
- **Suite:** `backend/src/test/java/com/finanz/api/integration/PostgresFinancialConcurrencyIntegrationTest.java`
- **Motor:** PostgreSQL 16.16 real (`postgres-test` + Flyway v4)
- **Control validado:** `@Lock(LockModeType.PESSIMISTIC_WRITE)` selectivo (`SavingGoalRepository.findByIdAndUserIdForUpdate`) + índices únicos parciales en `budgets`

## 1. Escenarios Validados

1. **Aportes concurrentes a una misma meta (`FIN-CON-002`):**
   - Meta inicial: `1.000.000,00 COP`, aporte inicial: `200.000,00 COP`.
   - Dos hilos sincronizados (`CountDownLatch`) envían `100.000,00 COP` y `150.000,00 COP`.
   - Resultado observado: ambos `201 Created`, `currentAmount = 450.000,00 COP`, `percentageCompleted = 45.00%`, `SUM(goal_contributions.amount) = 450.000,00 COP`, y `dashboard.totalSavedInGoals = 450.000,00 COP`.
2. **Alta y eliminación simultánea en una misma meta (`FIN-CON-003`, `FIN-CON-004`):**
   - Hilo 1 elimina un aporte existente (`204 No Content`) mientras Hilo 2 registra un aporte de `50.000,00 COP` (`201 Created`).
   - Resultado observado: `0` errores `500`, saldo final en API idéntico a `SUM(amount)` en PostgreSQL.
3. **Presupuesto mensual duplicado concurrente (`FIN-CON-008`):**
   - Dos hilos crean simultáneamente el presupuesto global del mismo mes/año.
   - Resultado observado: exactamente `1` respuesta `201 Created`, `1` rechazo controlado (`400`/`409`), `0` errores `500`.
4. **Aislamiento concurrente entre usuarios (`FIN-CON-010`):**
   - Usuario B intenta aportar a la meta de Usuario A -> `404 Not Found`.
