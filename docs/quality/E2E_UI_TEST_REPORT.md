# Reporte de Pruebas E2E en Navegador Real (Playwright) — FinanZ V1.0 (Fase 06-D.1)

Fecha: 2026-12-03
Suite: `tests/e2e-browser/specs/finanz.e2e.spec.ts`
Navegador: Chromium (`@playwright/test ^1.49.1`)
Entorno: Stack aislado `docker-compose.qa.yml` (`http://localhost:15173`, perfil `prod` + Nginx CSP + PostgreSQL 16 efímero en `tmpfs`)
Resultado: **PASS (`1 passed`, 17.3s)**

---

## Matriz UI-001 a UI-020

| ID | Criterio original | Aserción | Evidencia | Resultado |
|---|---|---|---|---|
| UI-001 | Registro real desde UI | Redirección a `/dashboard` con sesión | `finanz.e2e.spec.ts` (`/register`) | **PASS** |
| UI-002 | Login real desde UI | Usuario A reingresa tras logout | `finanz.e2e.spec.ts` (`/login`) | **PASS** |
| UI-003 | Dashboard inicial real sin mocks | Saludo, KPIs COP y landmarks visibles | `01-dashboard-desktop.png` | **PASS** |
| UI-004 | CRUD transacciones | Ingreso 3.000.000, gasto 400.000 -> editado -> eliminado -> gasto 750.000 | `04-transactions-desktop.png` | **PASS** |
| UI-005 | CRUD categorías | Crear `Mascotas E2E`, editar, eliminar | `finanz.e2e.spec.ts` (`/categories`) | **PASS** |
| UI-006 | Presupuestos y alertas | Límite 500.000 vs 750.000 -> `Excedido` | `05-budgets-desktop.png` | **PASS** |
| UI-007 | Metas y aportes | Meta 1.000.000 + aporte 200.000 -> `20%` | `06-goals-desktop.png` | **PASS** |
| UI-008 | Estadísticas reales | Gráficos cargados con datos PostgreSQL | `02-statistics-desktop.png` | **PASS** |
| UI-009 | Edición de perfil | Actualización programa académico -> `Perfil actualizado` | `finanz.e2e.spec.ts` (`/profile`) | **PASS** |
| UI-010 | Configuración COP-only | `COP=1`, `USD=0`, `EUR=0` | `finanz.e2e.spec.ts` (`/settings`) | **PASS** |
| UI-011 | Recuperación contraseña honesta | `Funcionalidad aún no disponible` + link `/login` | `finanz.e2e.spec.ts` (`/forgot-password`) | **PASS** |
| UI-012 | Logout y revocación servidor | `GET /api/auth/me` con token previo -> `401` | `finanz.e2e.spec.ts` | **PASS** |
| UI-013 | Limpieza de sesión tras logout | Redirección `/login` y limpieza de token | `finanz.e2e.spec.ts` | **PASS** |
| UI-014 | Expiración / token inválido | Token manipulado en `sessionStorage` al visitar `/dashboard` -> `401`, limpia `sessionStorage`, redirige `/login` | `finanz.e2e.spec.ts` (`contextExp`) | **PASS** |
| UI-015 | Persistencia tras `reload()` | Sesión y datos PostgreSQL intactos | `finanz.e2e.spec.ts` | **PASS** |
| UI-016 | Aislamiento multiusuario | Contexto independiente Usuario B con 0 datos de Usuario A | `finanz.e2e.spec.ts` (`contextB`) | **PASS** |
| UI-017 | Responsive (`1440x900`, `768x1024`, `390x844`) | `scrollWidth <= innerWidth + 2` en los 3 viewports tras fix `min-w-0` + `overflow-x-auto` | `01/07/03-dashboard-*.png` | **PASS** |
| UI-018 | Estados de error (400/401 reales; 403/429/503 simulados) | `401` login inválido y `400` categoría duplicada en navegador real; `403`/`429`/`503` cubiertos en `Phase06BSecurity.test.tsx` y backend MockMvc | `finanz.e2e.spec.ts` + Vitest | **PASS (real 400/401 + simulado 403/429/503)** |
| UI-019 | CSP sin violaciones | Headers `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`; `securitypolicyviolation=[]` y `consoleErrors=[]` | `finanz.e2e.spec.ts` | **PASS** |
| UI-020 | Accesibilidad básica | Landmarks `main`/`header`, `h1`, labels asociados, foco teclado en correo | `finanz.e2e.spec.ts` | **PASS (básica; sin certificación WCAG completa)** |
