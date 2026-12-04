# SECRETS MANAGEMENT — FinanZ Fase 06-B

- **Fecha:** 2026-12-03
- **Hallazgo atendido:** `SEC-06-003`

## 1. Eliminación de Fallbacks Inseguros

- `backend/src/main/resources/application.yml` ya no define valores por defecto para:
  - `SPRING_DATASOURCE_PASSWORD`
  - `JWT_SECRET`
  - `ADMIN_PASSWORD`
- `JWT_EXPIRATION_MS` adopta `1800000` ms (30 minutos) por defecto.
- `docker-compose.yml` exige `POSTGRES_PASSWORD`, `JWT_SECRET` y `ADMIN_PASSWORD` desde entorno/archivo `.env` (sin `Admin12345!` como fallback).
- `.env.example` documenta `JWT_EXPIRATION_MS=1800000`, requisitos de clave `>=64` bytes para `HS512` (generación con `openssl rand -hex 32`) y marcadores no utilizables (`REPLACE_WITH_*`).
- `backend/src/main/resources/application-prod.yml` desactiva `springdoc.api-docs` y `springdoc.swagger-ui`, y oculta stacktraces/mensajes internos de error HTTP (`include-stacktrace: never`, `include-message: never`).

## 2. Perfiles de Prueba Aislados

- Los perfiles `test` (`application-test.yml`, H2) y `postgres-test` (`application-postgres-test.yml`, PostgreSQL de prueba) mantienen configuración sintética aislada exclusivamente bajo `src/test/resources/`.

