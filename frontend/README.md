# FinanZ — Frontend (Fase 02: Diseño UI/UX y Sistema Visual)

Interfaz web **Dark Mode Premium Fintech** construida con **React + TypeScript + Vite + Tailwind CSS + Recharts + Lucide React**.

## Requisitos previos

- Node.js 18+ (probado con Node 24)
- npm 9+

## Ejecución local

```bash
cd frontend
npm install
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`.

## Scripts disponibles

- `npm run dev` — Inicia el servidor de desarrollo Vite.
- `npm run typecheck` — Verifica tipado estricto con TypeScript (`tsc --noEmit`).
- `npm test` — Ejecuta la suite de pruebas con Vitest y React Testing Library.
- `npm run build` — Compila TypeScript y genera el bundle de producción en `dist/`.

## Datos de demostración

En esta fase los datos están centralizados en `src/mocks/financeMock.ts` (usuario **Alex Rivera**, moneda **COP**) y el cliente HTTP en `src/services/apiClient.ts` queda preparado para conectarse al backend Spring Boot en la siguiente fase.

