# FinanZ — Gestión de Finanzas Personales

Aplicación web Full Stack para la gestión de finanzas personales dirigida a estudiantes y jóvenes.

## Stack Tecnológico

- **Frontend:** React 18, Vite, React Router, Axios, Nginx.
- **Backend:** Java 17, Spring Boot 3.3, Spring Security (JWT), Spring Data JPA, Hibernate, Flyway.
- **Base de Datos:** PostgreSQL 16.
- **Infraestructura:** Docker & Docker Compose.

## Ejecución rápida con Docker Compose

1. Copia `.env.example` a `.env` (ya se incluye un `.env` configurado para desarrollo local):
   ```bash
   cp .env.example .env
   ```
2. Inicia todos los servicios (`db`, `backend`, `frontend`):
   ```bash
   docker compose up --build
   ```
3. Accede a la aplicación en:
   - **Frontend:** `http://localhost:5173`
   - **Backend API:** `http://localhost:8080/api`
   - **Swagger UI:** `http://localhost:8080/swagger-ui.html`

## Credenciales iniciales de Administrador

Configuradas mediante variables de entorno en `.env`:
- **Email:** `admin@finanz.app`
- **Contraseña:** `Admin12345!`

> Los usuarios regulares (`USER`) pueden registrarse directamente desde `/register`.

