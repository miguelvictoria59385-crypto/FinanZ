# RATE LIMITING POLICY — FinanZ Fase 06-B

- **Fecha:** 2026-12-03
- **Hallazgo atendido:** `SEC-06-004`
- **Implementación:** `AuthRateLimiter.java` + `ClientIpResolver.java` (en memoria acotada, sin Redis)

## 1. Reglas Vigentes

| Endpoint | Alcance | Límite | Ventana | Respuesta al exceder |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/auth/login` | Por cuenta normalizada (`email`, independiente de IP) | 5 intentos fallidos | 5 minutos | `429 Too Many Requests` + `Retry-After` |
| `POST /api/auth/login` | Por cuenta + IP (`email` + IP cliente) | 5 intentos fallidos | 5 minutos | `429 Too Many Requests` + `Retry-After` |
| `POST /api/auth/login` | Por IP cliente | 20 solicitudes | 5 minutos | `429 Too Many Requests` + `Retry-After` |
| `POST /api/auth/register` | Por IP cliente | 5 solicitudes | 15 minutos | `429 Too Many Requests` + `Retry-After` |

- Un inicio de sesión exitoso limpia el contador de fallos por cuenta/IP.
- El mapa en memoria está acotado a `10.000` entradas (`MAX_ENTRIES`) con evicción de ventanas expiradas para prevenir agotamiento de memoria.

## 2. Resolución Segura de IP (`ClientIpResolver.java`)

- Solo se confía en `X-Real-IP` o `X-Forwarded-For` cuando `request.getRemoteAddr()` pertenece a una red de proxy confiable (loopback, site-local / red interna Docker, link-local).
- Las cabeceras `X-Forwarded-For` o `X-Real-IP` enviadas directamente desde direcciones públicas no confiables son ignoradas para evitar bypass del rate limiting.

