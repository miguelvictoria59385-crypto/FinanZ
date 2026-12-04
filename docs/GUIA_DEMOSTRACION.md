# Guía de Demostración Académica (10 Minutos) — FinanZ V1.0.0

**URL de acceso local:** `http://localhost:5173`  
**Moneda única:** Pesos Colombianos (`COP`)  
**Nota:** Utilizar exclusivamente datos sintéticos de demostración; no emplear información financiera privada.

---

## Datos Sintéticos Preparados

- **Usuario demo:** `demo.sustentacion@finanz.local` (Nombre: `Estudiante Demo FinanZ`, Contraseña sintética definida en vivo o pre-registrada en `/register`)
- **Ingreso sintético:** `3.000.000 COP` (Categoría: `Salario` / `Ingresos`)
- **Gasto sintético:** `750.000 COP` (Categoría: `Alimentación`)
- **Balance esperado:** `2.250.000 COP`
- **Presupuesto mensual:** `1.000.000 COP` en `Alimentación` (`75%` consumido)
- **Meta de ahorro:** `Fondo de Emergencia` por `1.000.000 COP`
- **Aporte a meta:** `200.000 COP` (**Progreso: `20%`**)

---

## Guion Paso a Paso (10 Minutos)

| Tiempo | Paso | Acción en Pantalla / Verificación |
|---|---|---|
| `0:00 - 1:00` | **1. Presentación de FinanZ** | Presentar propósito, alcance en moneda `COP`, autores y arquitectura de 3 contenedores (`Nginx + React`, `Spring Boot`, `PostgreSQL 16`). |
| `1:00 - 1:45` | **2. Registro de usuario** | Ir a `/register`, registrar `demo.sustentacion@finanz.local` y mostrar validaciones de formulario. |
| `1:45 - 2:15` | **3. Login** | Iniciar sesión en `/login` y mencionar token JWT HS512 (30 min, `jti`, `iss`, `aud`). |
| `2:15 - 3:15` | **4. Ingreso de `3.000.000 COP`** | En **Transacciones -> Nueva transacción**, registrar ingreso de `3000000` COP y verificar formato `$ 3.000.000`. |
| `3:15 - 4:00` | **5. Gasto de `750.000 COP`** | Registrar gasto de `750000` COP en categoría `Alimentación`. |
| `4:00 - 4:45` | **6. Balance de `2.250.000 COP`** | Volver al **Dashboard** y mostrar el cálculo exacto: Ingresos `3.000.000`, Gastos `750.000`, Balance `2.250.000 COP`. |
| `4:45 - 5:45` | **7. Creación de presupuesto** | En **Presupuestos**, crear presupuesto mensual para `Alimentación` por `1.000.000 COP` y mostrar el avance al `75%`. |
| `5:45 - 6:45` | **8. Creación de meta (`1.000.000 COP`)** | En **Metas**, crear `Fondo de Emergencia` con objetivo `1.000.000 COP`. |
| `6:45 - 7:30` | **9-10. Aporte (`200.000 COP`) y Progreso `20%`** | Registrar aporte de `200.000 COP` y confirmar barra de progreso en `20%` (`200.000 / 1.000.000 COP`). |
| `7:30 - 8:15` | **11. Estadísticas** | Abrir **Estadísticas** y mostrar gráficos comparativos de ingresos/gastos y distribución por categoría. |
| `8:15 - 8:45` | **12. Logout** | Hacer clic en **Cerrar sesión**, confirmar redirección a `/login` e invalidación persistente del JWT en `revoked_tokens`. |
| `8:45 - 10:00` | **13. Arquitectura y Seguridad** | Explicar brevemente roles `finanz_app` vs `finanz_migration`, bloqueo pesimista en metas, red interna `finanz-data`, headers Nginx/CSP y resultados de cobertura/CI. |
