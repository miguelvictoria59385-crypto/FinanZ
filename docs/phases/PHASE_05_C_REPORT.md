# FINANZ — REPORTE TÉCNICO FASE 05-C
## Correcciones Finales, Regresión y Consolidación de la Integración

---

## 1. Resumen Ejecutivo

Se consolidaron las correcciones autorizadas por la Dirección Técnica sobre la rama `feature/phase-05-integration`:
1. **FIN-05-009 (PostgreSQL `lower(bytea)`):** Consolidada la corrección en `TransactionRepository.java` y `TransactionService.java` y validada mediante una nueva prueba de regresión JUnit 5 ejecutada contra **PostgreSQL 16 real** (`PostgresTransactionSearchRegressionTest`).
2. **FIN-05-008 (Recuperación de contraseña):** Eliminada la simulación engañosa de envío de correo en modo real en `ForgotPasswordPage.tsx` y agregada prueba automatizada en `App.test.tsx` (`17/17` pruebas frontend aprobadas).
3. **Script E2E (`tests/e2e/e2e_verify.ps1`):** Endurecido con aserciones estrictas (`exit != 0` ante fallos), sin credenciales productivas, ejecutado y aprobado contra Docker Compose (`PF-001` a `PF-008`, aislamiento multiusuario y validaciones monetarias).
4. **Auditoría de precisión monetaria (`FIN-05-006`) y seguridad JWT (`FIN-05-005`):** Documentadas sin alterar reglas de negocio ni arquitectura JWT; registrado el requisito **`SEC-06-001`** para Fase 06.
5. **Inspección visual (`FIN-05-007`):** Permanece bloqueada por ausencia de `DevToolsActivePort` en Chrome; se entrega checklist de verificación manual para Chrome/Edge.

---

## 2. FIN-05-009 — Causa Raíz y Corrección PostgreSQL

- **Causa raíz exacta:** En PostgreSQL + Hibernate 6, al pasar un parámetro `String` con valor `null` (`:search`) dentro de `LOWER(CONCAT('%', :search, '%'))`, el driver JDBC infiere el tipo `bytea` para el parámetro nulo y PostgreSQL falla con `ERROR: function lower(bytea) does not exist`. H2 en memoria no reprodujo este fallo por tolerancia implícita de tipos.
- **Consulta original (`TransactionRepository.java`):**
  ```sql
  AND (:search IS NULL OR LOWER(COALESCE(t.description, '')) LIKE LOWER(CONCAT('%', :search, '%'))
       OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%')))
  ```
- **Consulta corregida:**
  ```sql
  AND (:searchPattern = '' OR LOWER(COALESCE(t.description, '')) LIKE :searchPattern
       OR LOWER(c.name) LIKE :searchPattern)
  ```
- **Justificación e impacto:** `TransactionService.java` construye siempre un `String` no nulo (`""` cuando está vacío/nulo o `"%" + search.trim().toLowerCase() + "%"`). Así PostgreSQL siempre infiere `varchar`/`text`, manteniendo intactos los filtros, paginación y aislamiento por `userId`.

---

## 3. Pruebas de Regresión Agregadas

1. **PostgreSQL real (`PostgresTransactionSearchRegressionTest.java`):** Ejecutada con perfil `postgres-test` sobre contenedor aislado `postgres:16-alpine` con Flyway (`v1`–`v3`), cubriendo `search = null`, `search = ""`, coincidencia exacta, búsqueda insensible a mayúsculas/minúsculas (`mErCaDo`), sin coincidencias, combinación `type + categoryId + search + page/size`, aislamiento entre Usuario A y Usuario B, y `/api/dashboard/summary` sin `search`. Resultado: **`1/1` aprobada (`BUILD SUCCESS`)**.
2. **H2 + Mockito (`mvn test`):** `SecurityAndIsolationIntegrationTest` (incluye aserciones de `search`) + `BudgetAndGoalCalculationTest`: **`3/3` ejecutadas y aprobadas** (`PostgresTransactionSearchRegressionTest` omitida cuando `PG_TEST_URL` no está definida).
3. **Frontend (`App.test.tsx`):** Agregada prueba #17 verificando que `/forgot-password` en modo real muestra *"Funcionalidad aún no disponible"* y no *"Enlace enviado"*. Resultado: **`17/17` aprobadas**, `tsc --noEmit` con **0 errores**, `vite build` exitoso.
4. **E2E (`tests/e2e/e2e_verify.ps1`):** Ejecutado sobre Docker Compose reconstruido (`finanz-db`, `finanz-backend`, `finanz-frontend`), aprobando **PF-001 a PF-008**, aislamiento multiusuario y validaciones monetarias.

---

## 4. Auditoría de Precisión Monetaria (`FIN-05-006`) y Seguridad JWT (`FIN-05-005`)

- **Precisión monetaria:** Backend usa `BigDecimal` (escala 2, `RoundingMode.HALF_UP`) con `NUMERIC(15,2)` en PostgreSQL. Frontend usa centavos enteros (`toCents`/`fromCents`) en `money.ts` sin doble multiplicación/división por 100.
- **Hallazgo multimoneda:** `SettingsPage.tsx` y `ProfilePage.tsx` permiten cambiar entre `COP`, `USD` y `EUR`, lo cual modifica el formato visual y las reglas de entrada sin convertir los montos históricos almacenados. Se recomienda restringir temporalmente la selección a `COP` hasta definir si existirá soporte de tasa de cambio (FX) en una fase posterior.
- **Seguridad JWT (`FIN-05-005`):**
  - Expiración configurada por `JWT_EXPIRATION_MS` (`86400000 ms` = 24 horas).
  - Almacenamiento en memoria + `sessionStorage` (`authTokenStore.ts`).
  - `POST /api/auth/logout` responde `200` y el cliente limpia el token, pero el JWT permanece válido en servidor hasta expirar.
  - Tokens inválidos/expirados retornan `401` y limpian el estado del usuario.
  - **Requisito obligatorio trasladado a Fase 06:** **`SEC-06-001 — Invalidación efectiva de sesiones y revocación JWT`**.

---

## 5. Validación Visual (`FIN-05-007`) — Checklist Manual

La inspección automatizada mediante `chrome_devtools` MCP continuó bloqueada (`DevToolsActivePort` ausente en Chrome).
- **URL local:** `http://localhost:5173`
- **Checklist para verificación manual en Chrome/Edge:**
  1. Verificar redirección a `/login` en Dark Mode (`#0B1120`) y navegación a `/forgot-password` mostrando *"Funcionalidad aún no disponible"*.
  2. Registrar un usuario nuevo desde `/register` o iniciar sesión con un usuario sintético creado en entorno local.
  3. Verificar `/dashboard`, `/transactions`, `/categories`, `/budgets`, `/saving-goals`, `/statistics`, `/profile` y `/settings` en escritorio y móvil sin errores en consola del navegador.

---

## 6. Matriz de Hallazgos FIN-05-001 a FIN-05-009

| ID | Hallazgo | Estado |
| :--- | :--- | :--- |
| **FIN-05-001** | Publicación y sincronización GitHub | **Resuelto** |
| **FIN-05-002** | Ejecución Docker Compose | **Resuelto** |
| **FIN-05-003** | Persistencia PostgreSQL | **Resuelto** |
| **FIN-05-004** | Aislamiento multiusuario | **Resuelto** |
| **FIN-05-005** | Seguridad y revocación JWT | **Parcialmente resuelto** (`SEC-06-001` para Fase 06) |
| **FIN-05-006** | Comportamiento multimoneda | **Parcialmente resuelto** (recomendada restricción a `COP`) |
| **FIN-05-007** | Inspección visual en navegador | **Bloqueado** (entorno Chrome DevTools; checklist manual provisto) |
| **FIN-05-008** | Recuperación de contraseña | **Resuelto** (mensaje honesto en modo real + test #17) |
| **FIN-05-009** | Error PostgreSQL `lower(bytea)` | **Resuelto** (corregido + test real en PostgreSQL 16) |
