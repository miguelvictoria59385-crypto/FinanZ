# NETWORK SECURITY POLICY — FinanZ Fase 06-C

- **Fecha:** 2026-12-03
- **Hallazgos atendidos:** `INF-06-003` (Exposición de servicios internos), `SEC-06-004` (Confianza explícita del proxy)

## 1. Topología de Red y Exposición de Puertos

| Servicio | Desarrollo (`docker-compose.yml`) | Producción (`docker-compose.prod.yml`) | Redes | Justificación |
| :--- | :--- | :--- | :--- | :--- |
| `frontend` (Nginx) | Puerto `5173->80` | Puerto `5173->80` | `finanz-edge` | Único punto de entrada HTTP autorizado; sin conectividad a `db` |
| `backend` (Spring Boot) | Enlazado a `127.0.0.1:8080` | **Sin puertos publicados** (`ports: !reset []`) | `finanz-edge`, `finanz-data` | Accesible exclusivamente por Nginx vía `finanz-edge` |
| `db` (PostgreSQL 16) | Enlazado a `127.0.0.1:55432` | **Sin puertos publicados** (`ports: !reset []`) | `finanz-data` (`internal: true`) | Red interna aislada sin enrutamiento externo ni acceso desde Nginx |

- **Requisito de Docker Compose:** `docker-compose.prod.yml` utiliza `!reset []`, soportado en Docker Compose **v2.20.0+** (verificado en Docker Compose `v5.5.1`).
- **Acceso administrativo y `psql`:** `docker exec -it finanz-db psql -U <POSTGRES_USER> -d finanz_db` sin exponer el puerto 5432 en interfaces públicas.

## 2. Política Explícita de Confianza del Proxy (`ClientIpResolver.java`)

- `ClientIpResolver` **no** confía en `172.16.0.0/12` ni en redes privadas amplias. Su configuración por defecto es `app.security.trusted-proxies=127.0.0.1/32,::1/128,frontend`, resolviendo dinámicamente el hostname `frontend` (Nginx en `finanz-edge`) con caché TTL de 10 s para sobrevivir a reinicios/recreaciones de contenedores.
- `frontend/nginx.conf` sobrescribe explícitamente `proxy_set_header X-Real-IP $remote_addr;` y `proxy_set_header X-Forwarded-For $remote_addr;`.
- Peticiones directas desde otro contenedor en `finanz-edge` con cabeceras manipuladas (`X-Real-IP` / `X-Forwarded-For`) son ignoradas y contabilizadas por la IP real del contenedor origen.
- **Limitaciones documentadas:** En despliegues detrás de balanceadores externos (ALB/Cloudflare/NAT corporativo), deberá añadirse el rango CIDR exacto del balanceador a `TRUSTED_PROXIES` y considerarse que usuarios detrás de un mismo NAT comparten cuota por IP.

