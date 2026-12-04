# FINANZ — REPORTE TÉCNICO FASE 05-C.1
## Cierre Definitivo de Integración y Restricción Monetaria (`DEC-05-001`)

---

## 1. Decisión Técnica Registrada

### `DEC-05-001 — FinanZ V1.0 monomoneda COP`

- **Justificación:** La V1.0 de FinanZ está dirigida a estudiantes y jóvenes en Colombia y no incluye modelo de tasas de cambio (FX) ni conversión de divisas. Permitir cambiar la moneda de visualización entre `COP`, `USD` y `EUR` sin conversión alteraba el símbolo de importes históricos existentes.
- **Alcance:** Frontend (`ProfilePage.tsx`, `SettingsPage.tsx`, `FinanzContext.tsx`) y Backend (`RegisterRequest.java`, `UpdateProfileRequest.java`).
- **Validaciones implementadas:**
  - **Frontend:** Selectores de moneda restringidos exclusivamente a `COP — Peso Colombiano (Moneda única V1.0)` en `ProfilePage` y `SettingsPage`; `FinanzContext.updateUser` rechaza cualquier moneda distinta de `COP`. Se conservan las utilidades reutilizables de `money.ts` sin eliminarlas.
  - **Backend:** `RegisterRequest` (campo opcional `currency` validado con `@Pattern(regexp = "COP")`; si se omite o es `null`, se asigna `COP` por defecto) y `UpdateProfileRequest` (`@NotBlank` + `@Pattern(regexp = "COP")`) rechazan `USD`, `EUR`, cadenas vacías o monedas inválidas con HTTP `400 Bad Request` y `validationErrors.currency`.
- **Impacto sobre datos existentes:** Consulta de solo lectura sobre PostgreSQL (`SELECT currency, COUNT(*) FROM users GROUP BY currency`) confirmó `COP = 7` (0 usuarios con monedas distintas a `COP`). No se modificaron registros ni saldos históricos.
- **Consideraciones para soporte multimoneda futuro:** Requerirá entidad/tabla de tasas de cambio o moneda por cuenta/transacción para evitar reinterpretación de saldos históricos.

---

## 2. Resultados de Validación sobre el Estado Final

- **Frontend:** `tsc --noEmit` (0 errores), `vitest run` (**18/18 pruebas aprobadas** incluyendo prueba #18 de restricción COP; 4 reales en `money.test.ts` y 14 con adaptador Axios mockeado en `App.test.tsx`), `vite build` exitoso.
- **Backend (`mvn test`):** `SecurityAndIsolationIntegrationTest` (1/1 en H2 incluyendo registro/perfil `COP`, `USD`, `EUR`, `XYZ`, vacío) + `BudgetAndGoalCalculationTest` (2/2 con Mockito).
- **Regresión PostgreSQL 16 real (`PostgresTransactionSearchRegressionTest`):** `1/1` aprobada con Flyway `v1`–`v3`.
- **Docker Compose + E2E (`tests/e2e/e2e_verify.ps1`):** `finanz-db` (`healthy`), `finanz-backend` (`8080`), `finanz-frontend` (`5173`); matriz **PF-001 a PF-008**, umbrales exactos `75%` (`WARNING`), `90%` (`CRITICAL`), `100%` (`CRITICAL`), `>100%` (`EXCEEDED`), suma y resta de aportes (`200.000 + 150.000 = 350.000`, tras eliminar `= 200.000`), aislamiento multiusuario y rechazo de `USD`/`EUR` aprobados.

---

## 3. Validación Visual Manual (`FIN-05-007`)

- **Estado:** Pendiente de aceptación manual por el propietario (sin herramienta de automatización Chrome DevTools disponible sin alterar configuración del sistema).
- **URL local operativa:** `http://localhost:5173`
- **Checklist manual:**
  1. Verificar `/login`, `/register` y `/forgot-password` (sin simulación de envío de correo).
  2. Crear cuenta sintética o iniciar sesión en `http://localhost:5173`.
  3. Confirmar en `/profile` y `/settings` que únicamente aparece `COP` sin opciones `USD`/`EUR`.
  4. Verificar `/dashboard`, `/transactions`, `/categories`, `/budgets`, `/saving-goals` y `/statistics` en Dark Mode sin errores de consola.

---

## 4. Requisitos Trasladados a Fase 06

- **`SEC-06-001 — Invalidación efectiva de sesiones y revocación JWT`** (obligatorio).
