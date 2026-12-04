# NGINX SECURITY HEADERS — FinanZ Fase 06-B

- **Fecha:** 2026-12-03
- **Hallazgo atendido:** `INF-06-001`
- **Archivo:** `frontend/nginx.conf`

## 1. Cabeceras Aplicadas

| Cabecera | Valor | Alcance |
| :--- | :--- | :--- |
| `X-Content-Type-Options` | `nosniff` | Todo el sitio y `/api/` |
| `X-Frame-Options` | `DENY` | Todo el sitio y `/api/` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Todo el sitio y `/api/` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` | Frontend SPA |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` | Frontend SPA |
| `Cache-Control` | `no-store, no-cache, must-revalidate, private` | Proxy `/api/` |
| `Pragma` | `no-cache` | Proxy `/api/` |

## 2. Notas de Compatibilidad

- `server_tokens off;` oculta la versión exacta de Nginx.
- No se incluye `Strict-Transport-Security` (HSTS) en el entorno HTTP local (`localhost:5173`) para no romper pruebas locales sin TLS; deberá habilitarse únicamente cuando se despliegue detrás de TLS/HTTPS en producción.
- `style-src 'self' 'unsafe-inline'` se mantiene para compatibilidad con estilos inline generados por Recharts sin habilitar `'unsafe-eval'` en scripts.

