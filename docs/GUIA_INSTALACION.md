# Guía de Instalación desde Cero — FinanZ V1.0.0

Esta guía describe el procedimiento reproducible para instalar y ejecutar **FinanZ V1.0.0** desde cero en un equipo local usando **Docker Compose** y roles PostgreSQL de mínimo privilegio.

> **Advertencia de seguridad:** Nunca utilices contraseñas de ejemplo en `.env` ni ejecutes comandos destructivos sobre volúmenes existentes (`docker volume rm` o `down -v`) en entornos con datos persistidos.

---

## 1. Prerrequisitos

- **Git** instalado y disponible en consola.
- **Docker Desktop** (Windows/macOS) o **Docker Engine + Docker Compose v2** (Linux) en ejecución.
- **OpenSSL** o PowerShell (`System.Security.Cryptography.RandomNumberGenerator`) para generar secretos aleatorios.

---

## 2. Clonación del Repositorio

```bash
git clone https://github.com/miguelvictoria59385-crypto/FinanZ.git
cd FinanZ
```

---

## 3. Configuración del Archivo `.env` y Generación Segura de Secretos

1. Copia la plantilla oficial `.env.example`:
   ```bash
   cp .env.example .env
   ```
   *(En Windows PowerShell: `Copy-Item .env.example .env`)*

2. Genera un secreto `JWT_SECRET` criptográficamente seguro de al menos 64 bytes para HS512:
   ```bash
   openssl rand -hex 64
   ```
   *(En Windows PowerShell, puedes generar 64 bytes hexadecimales con `[System.BitConverter]::ToString((1..32 | ForEach-Object { Get-Random -Maximum 256 })).Replace('-','')` o `openssl rand -hex 64` si tienes Git Bash).*

3. Edita `.env` y reemplaza **todos** los marcadores `REPLACE_WITH_*` con valores únicos y fuertes:
   - `POSTGRES_PASSWORD`: contraseña de administrador PostgreSQL (`finanz_user`).
   - `DB_APP_USER=finanz_app` y `DB_APP_PASSWORD`: credenciales de runtime del backend.
   - `DB_MIGRATION_USER=finanz_migration` y `DB_MIGRATION_PASSWORD`: credenciales de migraciones Flyway/DDL.
   - `SPRING_FLYWAY_ENABLED=false`: deshabilita DDL automático en el contenedor de runtime.
   - `JWT_SECRET`: secreto HS512 de >= 64 bytes generado en el paso anterior.
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`: credenciales del usuario administrador inicial.

---

## 4. Aprovisionamiento PostgreSQL (`finanz_migration` y `finanz_app`) y Migraciones Flyway

1. Inicia primero el contenedor de base de datos:
   ```bash
   docker compose up -d db
   ```
2. Espera a que `finanz-db` reporte estado `(healthy)`:
   ```bash
   docker compose ps
   ```
3. Ejecuta el script oficial [`infra/postgres/01-provision-roles.sql`](../infra/postgres/01-provision-roles.sql) pasando las contraseñas definidas en tu `.env` (sin guardarlas en archivos):
   ```bash
   docker exec -i finanz-db psql -U finanz_user -d finanz_db \
     -v migration_password="'<TU_DB_MIGRATION_PASSWORD>'" \
     -v app_password="'<TU_DB_APP_PASSWORD>'" \
     < infra/postgres/01-provision-roles.sql
   ```
4. Ejecuta las migraciones Flyway (`V1`..`V6`) usando el perfil de migración (`finanz_migration`, con `SPRING_FLYWAY_ENABLED=true`):
   ```bash
   docker compose run --rm --no-deps \
     -e DB_APP_USER=finanz_migration \
     -e DB_APP_PASSWORD="<TU_DB_MIGRATION_PASSWORD>" \
     -e SPRING_FLYWAY_ENABLED=true \
     backend --spring.main.web-application-type=none
   ```
   *(Alternativamente, en primer arranque controlado puedes iniciar el backend una vez con `DB_APP_USER=finanz_migration` y `SPRING_FLYWAY_ENABLED=true` para aplicar Flyway `V1`..`V6` y luego volver a `finanz_app` + `SPRING_FLYWAY_ENABLED=false`).*

---

## 5. Inicio del Stack Completo

Con los roles aprovisionados y Flyway aplicado, levanta el stack con `finanz_app` y `SPRING_FLYWAY_ENABLED=false` (valores por defecto de `.env`):

```bash
docker compose up -d --build
```

Verifica que los tres servicios estén arriba:
```bash
docker compose ps
```
Deberás ver `finanz-db (healthy)`, `finanz-backend` y `finanz-frontend` (`0.0.0.0:5173->80/tcp`).

---

## 6. Acceso y Primer Usuario

1. Abre en tu navegador **`http://localhost:5173`**.
2. Para crear tu primer usuario regular (`USER`), haz clic en **Crear cuenta** (`/register`) e ingresa nombre, correo y contraseña.
3. Para ingresar como administrador, utiliza el `ADMIN_EMAIL` y `ADMIN_PASSWORD` configurados en tu `.env`.

---

## 7. Diagnóstico Básico

- Revisar estado de contenedores: `docker compose ps`
- Revisar logs del backend: `docker compose logs --tail=80 backend`
- Revisar logs de Nginx: `docker compose logs --tail=80 frontend`
- Verificar proxy API desde host: `curl -i http://localhost:5173/api/health` (debe responder HTTP `401 Unauthorized` si el backend está activo sin token).

---

## 8. Detención Segura de Servicios

Para detener los contenedores **conservando intactos los datos persistidos en PostgreSQL**:

```bash
docker compose stop
```
*(o `docker compose down` sin la bandera `-v`, preservando el volumen `postgres_data`).*
