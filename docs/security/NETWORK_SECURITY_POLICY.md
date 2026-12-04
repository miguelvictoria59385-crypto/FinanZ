# NETWORK SECURITY POLICY — FinanZ Fase 06-C

- **Fecha:** 2026-12-03
- **Hallazgos atendidos:** `INF-06-003` (Exposición de servicios internos), `SEC-06-004` (Confianza explícita del proxy)

## 1. Topología de Red y Exposición de Puertos

| Servicio | Desarrollo (`docker-compose.yml`) | Producción (`docker-compose.prod.yml`) | Justificación |
| :--- | :--- | :--- | :--- |
| `frontend` (Nginx) | Puerto `5173->80` | Puerto `5173->80` (o `80/443` tras TLS) | Único punto de entrada HTTP autorizado |
| `backend` (Spring Boot) | Enlazado únicamente a `127.0.0.1:8080` | **Sin puertos publicados** (`ports: !reset []`) | Accesible exclusivamente por Nginx vía `finanz-network` |
| `db` (PostgreSQL 16) | Enlazado únicamente a `127.0.0.1:55432` | **Sin puertos publicados** (`ports: !reset []`) | Accesible exclusivamente desde `backend` / contenedor de migración |

- **Acceso administrativo y `psql`:** `docker exec -it finanz-db psql -U <POSTGRES_USER> -d finanz_db` sin exponer el puerto 5432 en interfaces públicas.

## 2. Política Explícita de Confianza del Proxy (`ClientIpResolver.java`)

- `ClientIpResolver` sustituye la aceptación amplia de `isSiteLocalAddress()` por una lista CIDR explícita configurable mediante `app.security.trusted-proxies` (por defecto: `127.0.0.1/32,::1/128,172.16.0.0/12`, correspondiente a loopback y subred bridge de Docker).
- `frontend/nginx.conf` establece `proxy_set_header X-Real-IP $remote_addr;` y `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`.
- Las peticiones directas desde orígenes fuera de `trusted-proxies` (incluyendo redes `10.x` o `192.168.x` no autorizadas o IPs públicas) no pueden alterar la IP contabilizada por `AuthRateLimiter`.
- **Limitaciones documentadas:** En despliegues detrás de balanceadores externos (ALB/Cloudflare/NAT corporativo), deberá añadirse el rango CIDR exacto del balanceador a `TRUSTED_PROXIES` y considerarse que usuarios detrás de un mismo NAT comparten cuota por IP.

