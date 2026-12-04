# PolÃ­tica de Cobertura de Pruebas â€” FinanZ V1.0 (Fase 06-D)

Fecha: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`

---

## 1. Umbrales Obligatorios

| Capa | Herramienta | MÃ©trica | Umbral MÃ­nimo | MediciÃ³n Inicial (06-D) | MediciÃ³n Final (06-D) | Estado |
|---|---|---|---:|---:|---:|---|
| Backend (`finanz-api`) | JaCoCo `0.8.12` (`mvn verify`) | `LINE` | **80.00%** | 80.04% (1143/1428) | **90.55% (1293/1428)** | **APROBADO** |
| Backend (`finanz-api`) | JaCoCo `0.8.12` (`mvn verify`) | `BRANCH` | **70.00%** | 51.67% (201/389) | **70.18% (273/389)** | **APROBADO** |
| Backend (`finanz-api`) | JaCoCo `0.8.12` (`mvn verify`) | `INSTRUCTION` (informativo) | â€” | 78.31% (4936/6303) | **89.70% (5654/6303)** | Informativo |
| Frontend (`finanz-frontend`) | `@vitest/coverage-v8@2.1.9` | `lines` | **80.00%** | 73.62% | **84.73%** | **APROBADO** |
| Frontend (`finanz-frontend`) | `@vitest/coverage-v8@2.1.9` | `statements` | **80.00%** | 73.62% | **84.73%** | **APROBADO** |
| Frontend (`finanz-frontend`) | `@vitest/coverage-v8@2.1.9` | `functions` | **80.00%** | 60.07% | **80.56%** | **APROBADO** |
| Frontend (`finanz-frontend`) | `@vitest/coverage-v8@2.1.9` | `branches` | **70.00%** | 57.86% | **72.76%** | **APROBADO** |

---

## 2. Exclusiones Justificadas

- **Frontend (`frontend/vite.config.ts`):**
  - `src/**/*.test.{ts,tsx}` (archivos de prueba)
  - `src/setupTests.ts`, `src/main.tsx`, `src/vite-env.d.ts` (arranque/entorno)
  - `src/types/**` (interfaces y tipos TypeScript puros sin cÃ³digo ejecutable en runtime)
- **Backend (`backend/pom.xml`):** Sin exclusiones artificiales; JaCoCo evalÃºa las 75 clases del bundle `finanz-api` en `jacoco:check` durante `mvn verify`.

---

## 3. Reglas de Gobernanza

1. Todo PR hacia `main` debe ejecutar `mvn verify` (JaCoCo `check`) y `npm run test:coverage` sin relajar umbrales.
2. Las pruebas aÃ±adidas deben validar comportamiento funcional, validaciones de negocio, manejo de errores o controles de seguridad â€” nunca getters/setters triviales para inflar porcentajes.

