# Reporte de Pruebas E2E en Navegador Real (Playwright) â€” FinanZ V1.0

Fecha: 2026-12-03
Suite: `tests/e2e-browser/specs/finanz.e2e.spec.ts`
Navegador: Chromium (`@playwright/test ^1.49.1`)
Entorno: Stack aislado `docker-compose.qa.yml` (`http://localhost:15173`, `prod` profile + Nginx CSP + PostgreSQL 16 efÃ­mero)
Resultado: **PASS (`1 passed`, 14.9s)**

---

## Matriz de Escenarios UI-001 a UI-020

| ID | Escenario | Resultado | Evidencia |
|---|---|---|---|
| UI-001 | Registro real de usuario desde UI (`/register`) | **PASS** | RedirecciÃ³n a `/dashboard` y sesiÃ³n activa |
| UI-002 | Login real desde UI (`/login`) | **PASS** | Usuario A reingresa tras logout y visualiza sus datos |
| UI-003 | Dashboard inicial con datos reales (COP, sin mocks) | **PASS** | `01-dashboard-desktop.png` |
| UI-004 | CreaciÃ³n, ediciÃ³n y eliminaciÃ³n de transacciones | **PASS** | Ingreso `Salario E2E`, gasto `Mercado E2E` -> editado -> eliminado -> `Arriendo E2E` |
| UI-005 | CreaciÃ³n, ediciÃ³n y eliminaciÃ³n de categorÃ­a personalizada | **PASS** | `Mascotas E2E` -> `Mascotas Editada E2E` -> eliminada |
| UI-006 | Presupuesto global y detecciÃ³n de estado `Excedido` | **PASS** | LÃ­mite 500.000 COP vs gasto 800.000 COP -> badge `Excedido` |
| UI-007 | Meta de ahorro y registro de aporte | **PASS** | `Fondo Viaje E2E` (1.000.000 COP) + aporte 250.000 COP -> `25%` |
| UI-008 | VisualizaciÃ³n de estadÃ­sticas con datos reales | **PASS** | `02-statistics-desktop.png` |
| UI-009 | EdiciÃ³n de perfil (`/profile`) | **PASS** | ActualizaciÃ³n de programa acadÃ©mico -> alerta `Perfil actualizado` |
| UI-010 | ConfiguraciÃ³n COP-only (sin USD/EUR) | **PASS** | `option[value="COP"] = 1`, `USD = 0`, `EUR = 0` |
| UI-011 | RecuperaciÃ³n de contraseÃ±a honesta (`/forgot-password`) | **PASS** | Mensaje `Funcionalidad aÃºn no disponible` + enlace a `/login` |
| UI-012 | Logout y verificaciÃ³n de token revocado (401) | **PASS** | `GET /api/auth/me` con token previo retorna `401` |
| UI-013 | ExpiraciÃ³n/limpieza de sesiÃ³n tras logout | **PASS** | RedirecciÃ³n a `/login` y limpieza de `sessionStorage` |
| UI-014 | Aislamiento multiusuario (User A vs User B) | **PASS** | Contexto independiente para User B con 0 datos de User A |
| UI-015 | Recarga (`page.reload()`) conservando sesiÃ³n y persistencia | **PASS** | SesiÃ³n y datos PostgreSQL preservados tras recarga |
| UI-016 | Responsive Desktop (`1440x900`) y Mobile (`390x844`) | **PASS (observaciÃ³n menor)** | `Periodo mÃ³vil` visible y `03-dashboard-mobile.png` capturado; se observÃ³ `scrollWidth > innerWidth` menor en vista mÃ³vil (tablas/grÃ¡ficos), registrado como mejora visual no bloqueante para Fase 07 |
| UI-017 | Estados vacÃ­os y validaciones de formulario | **PASS** | Verificado en dashboard inicial y formularios |
| UI-018 | Ausencia de `console.error`, `pageerror` y violaciones CSP | **PASS** | `consoleErrors = []` con header `Content-Security-Policy` activo |
| UI-019 | Accesibilidad bÃ¡sica (foco de teclado, labels) | **PASS** | Foco verificado en campo `Correo electrÃ³nico` y selectores accesibles |
| UI-020 | Capturas sintÃ©ticas fuera de Git | **PASS** | 3 PNGs en `C:\Users\Miguel\.finanz-backups\screenshots\` (`01-dashboard-desktop.png`, `02-statistics-desktop.png`, `03-dashboard-mobile.png`) |

