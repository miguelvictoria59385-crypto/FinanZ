# ADR-006 — Endurecimiento de JWT y Revocación Persistente de Sesiones

- **Estado:** Aprobado (Fase 06-B — Dirección Técnica FinanZ)
- **Fecha:** 2026-12-03
- **Contexto:** Hallazgos `SEC-06-001` (JWT sigue siendo válido tras `logout` hasta su expiración) y `SEC-06-002` (JWT sin `jti`, `iss`, `aud` y TTL de 24h) identificados en la auditoría Fase 06-A (`09ac632`).

## 1. Decisión Arquitectónica

Se adopta la **Alternativa A: JWT de corta duración + identificador único (`jti`) + revocación persistente en PostgreSQL (`revoked_tokens`)**, bajo política **Fail-Closed** en el filtro de autenticación.

### Parámetros Obligatorios

| Aspecto | Especificación |
| :--- | :--- |
| Algoritmo de firma | `HS512` (HMAC-SHA512) verificado explícitamente; se rechaza `alg=none` o algoritmos distintos |
| Clave de firma | Secreto configurado vía entorno (`JWT_SECRET`, mínimo 64 bytes UTF-8 para HS512, validación de entropía en arranque; sin fallback inseguro en `prod`) |
| TTL por defecto | `1800000` ms (30 minutos), configurable vía `JWT_EXPIRATION_MS` |
| Claims estándar | `sub` (email normalizado), `jti` (UUID criptográfico único por emisión), `iss` (`finanz-api`), `aud` (`finanz-web`), `iat`, `exp` |
| Claims de autorización | `userId`, `role` (`USER` / `ADMIN`) |
| Almacén de revocación | Tabla `revoked_tokens` en PostgreSQL 16 (migración Flyway `V4__create_revoked_tokens.sql`), **sin Redis** |
| Política ante fallo del almacén | **Fail-Closed**: si la consulta a `revoked_tokens` falla en una ruta autenticada, el servidor responde `503 Service Unavailable` y no autentica la petición |
| Soporte multi-sesión | Cada login emite un `jti` independiente; `/api/auth/logout` revoca únicamente el `jti` del token presentado en la petición |
| Idempotencia de logout | `POST /api/auth/logout` es transaccional e idempotente; revocar un `jti` ya revocado no falla ni duplica filas |
| Limpieza de expirados | Tarea `@Scheduled` periódica elimina registros con `expires_at < now()` |

## 2. Alternativas Descartadas

- **Alternativa B (Refresh Token rotativo en cookie `HttpOnly`):** Introduciría cambios mayores en contratos REST, CORS con credenciales y protección CSRF obligatoria, fuera del alcance autorizado para Fase 06-B.
- **Alternativa C (Sesiones stateful con cookie):** Reemplazaría la arquitectura Bearer JWT validada en Fase 05.
- **Redis para blacklist:** Prohibido por restricción de infraestructura para FinanZ V1.0; PostgreSQL con índice único en `token_jti` e índice en `expires_at` cubre ampliamente el volumen esperado.

## 3. Riesgos Residuales y Mitigaciones Complementarias

- **XSS en navegador:** `sessionStorage` sigue siendo accesible desde JavaScript en caso de XSS; se mitiga mediante CSP estricta y cabeceras de seguridad en `frontend/nginx.conf` (`INF-06-001`).
- **Expiración sin renovación silenciosa:** Al vencer los 30 minutos el usuario debe iniciar sesión nuevamente; el frontend maneja `401` limpiando el estado local sin bucles de reintento.

