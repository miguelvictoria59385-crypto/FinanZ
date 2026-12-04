# Checklist de PreparaciÃ³n Productiva (Pre-Fase 07) â€” FinanZ V1.0

Fecha: 2026-12-03
Rama: `feature/phase-06-d-quality-assurance`

---

| Ãtem | Control | Estado Actual (06-D) | AcciÃ³n en Fase 07 / Despliegue |
|---|---|---|---|
| 1 | Cobertura Backend JaCoCo (`>=80%` lÃ­neas, `>=70%` ramas) | **PASS** (90.55% / 70.18%) | Mantener gate en CI |
| 2 | Cobertura Frontend V8 (`>=80%` L/F/S, `>=70%` B) | **PASS** (84.73% / 80.56% / 84.73% / 72.76%) | Mantener gate en CI |
| 3 | Playwright E2E navegador real + CSP | **PASS** (`finanz.e2e.spec.ts` 1/1) | Resolver observaciÃ³n menor mÃ³vil (`scrollWidth`) si aplica |
| 4 | LÃ­mites de recursos Docker y rotaciÃ³n de logs (`INF-06-004`) | **PASS** (`docker-compose.yml` validado) | Ajustar cuotas segÃºn tamaÃ±o del servidor destino |
| 5 | Respaldos `pg_dump -Fc` + SHA-256 + DR probado | **PASS** (`DR-001`..`DR-015`) | Programar cron/Task Scheduler diario fuera del host |
| 6 | Runtime PostgreSQL con mÃ­nimo privilegio (`finanz_app`) | **PASS** (Fase 06-C.1) | Verificar `.env` productivo antes de arranque |
| 7 | TLS / HTTPS en Nginx o Reverse Proxy externo | **PENDIENTE (Fase 07)** | Configurar certificado TLS y HSTS en proxy pÃºblico |
| 8 | MigraciÃ³n `react-router-dom` v6 -> v7 | **DIFERIDO controlado** | Planificar en ventana aprobada tras cierre de V1.0 |
| 9 | EjecuciÃ³n remota de `.github/workflows/ci.yml` | **PENDIENTE de push/PR** | Ejecutar al aprobar publicaciÃ³n de rama |

