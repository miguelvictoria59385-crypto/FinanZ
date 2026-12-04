# Acta de Aceptación Visual — FinanZ V1.0 (Fase 06-D.1)

Fecha: 2026-12-03
Entorno: `finanz-qa` (`http://localhost:15173`, datos 100% sintéticos, sin secretos ni tokens en pantalla)
Directorio de capturas (fuera de Git): `C:\Users\Miguel\.finanz-backups\screenshots\`

---

| # | Archivo | Pantalla / Viewport | Validación visual |
|---|---|---|---|
| 1 | `08-login-desktop.png` | Login (`1440x900`) | Tema dark fintech, campos con etiquetas accesibles, enlaces a registro y recuperación |
| 2 | `01-dashboard-desktop.png` | Dashboard (`1440x900`) | KPIs en COP, gráficos de evolución y categoría, sin desbordamiento (`scrollWidth <= 1442`) |
| 3 | `04-transactions-desktop.png` | Movimientos (`1440x900`) | Tabla de ingresos/gastos, filtros, acciones editar/eliminar |
| 4 | `05-budgets-desktop.png` | Presupuestos (`1440x900`) | Presupuesto Mensual Global y badge `Excedido` |
| 5 | `06-goals-desktop.png` | Metas de ahorro (`1440x900`) | Meta `Fondo Viaje E2E` con progreso `20%` |
| 6 | `02-statistics-desktop.png` | Estadísticas (`1440x900`) | Evolución histórica y distribución por categoría con datos reales |
| 7 | `07-dashboard-tablet.png` | Dashboard Tablet (`768x1024`) | Adaptación limpia sin desbordamiento (`scrollWidth <= 770`) |
| 8 | `03-dashboard-mobile.png` | Dashboard Móvil (`390x844`) | Navegación inferior fija, selector `Periodo móvil`, `scrollWidth <= 392` tras fix `min-w-0` + `overflow-x-auto` |

Estado: **APROBADO PARA REVISIÓN DE PROPIETARIO**.

