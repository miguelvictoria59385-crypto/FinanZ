# Documento de Entrega Final — FinanZ V1.0.0

- **Proyecto:** FinanZ — Plataforma Full Stack de Gestión Financiera Personal
- **Versión:** `V1.0.0`
- **Autores:** Miguel Ángel Victoria Orozco y Santiago Cruz
- **Repositorio:** `https://github.com/miguelvictoria59385-crypto/FinanZ`
- **Fecha:** 2026-12-04

---

## 1. Presentación y Alcance

**FinanZ V1.0.0** es una aplicación web Full Stack orientada a la administración financiera personal en **pesos colombianos (COP)**. El alcance de entrega académica comprende autenticación segura, control de ingresos y gastos, clasificación por categorías, presupuestos mensuales con alertas, metas de ahorro con aportes atómicos, tablero de indicadores y estadísticas, además de panel administrativo (`ADMIN`) y endurecimiento integral en base de datos, red y proxy HTTP.

## 2. Objetivos Cumplidos

1. Implementar arquitectura por capas desacoplada entre SPA React (`frontend`), API REST Spring Boot (`backend`) y base relacional PostgreSQL 16 (`db`).
2. Garantizar integridad monetaria exclusiva en **COP** (`BigDecimal`, escala 2, redondeo `HALF_UP`) y consistencia transaccional ante concurrencia (`ADR-008`).
3. Endurecer autenticación JWT HS512 con revocación persistente (`ADR-006`), aislamiento multiusuario por `userId` y mínimo privilegio en PostgreSQL (`ADR-007`).
4. Validar calidad mediante pruebas automatizadas unitarias, de integración sobre PostgreSQL real, E2E en navegador real (Playwright) y análisis SCA/SBOM.

## 3. Funcionalidades Implementadas

- Registro e inicio/cierre de sesión con JWT HS512 y revocación en servidor.
- Dashboard consolidado con resumen mensual, balance y alertas presupuestarias.
- Gestión de transacciones (`INCOME` / `EXPENSE`) con filtros y búsqueda.
- Categorías del sistema y personalizadas.
- Presupuestos mensuales con seguimiento porcentual y estados de alerta.
- Metas de ahorro con aportes concurrentes seguros.
- Estadísticas gráficas mensuales y por categoría.
- Perfil de usuario y panel administrativo (`/admin`).

## 4. Arquitectura y Tecnologías

- **Frontend:** React 18, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4, React Router 6.30.6, Axios, Recharts, Lucide React, Nginx Alpine.
- **Backend:** Java 17, Spring Boot 3.3.5, Spring Security, Spring Data JPA, Hibernate, Flyway.
- **Base de Datos:** PostgreSQL 16 Alpine (`finanz_migration` para DDL, `finanz_app` para DML).
- **Contenedores y CI/CD:** Docker Compose, GitHub Actions, JaCoCo, Vitest, Playwright, Trivy `0.77.0`, OSV-Scanner, Gitleaks.

## 5. Seguridad, Calidad, Cobertura y Resultados de Pruebas

| Dimensión | Resultado Verificado |
|---|---|
| Backend Unit & Integration (H2 + JaCoCo) | **28/28** aprobadas — **90.55% líneas**, **70.18% ramas** |
| PostgreSQL 16 Real (Mínimo Privilegio) | **7/7** aprobadas (`5` `finanz_migration` + `2` `finanz_app`, `0` omitidas) |
| Frontend (Vitest + V8) | **28/28** aprobadas — **84.73% líneas**, **80.56% funciones**, **84.73% sentencias**, **72.76% ramas** |
| E2E Navegador Real (Playwright) | **1/1** suite integral (`UI-001`..`UI-020`, `1440x900`, `768x1024`, `390x844`, CSP `0` violaciones) |
| Continuidad y Respaldos | `DR-001`..`DR-015` verificados; guarda `RESTORE-LIVE-FINANZ-CONFIRMED` activa |
| GitHub Actions (Run `47443372987`) | **SUCCESS** en Frontend, Backend, PostgreSQL 16 y Security SCA/Secrets (`Trivy 0.77.0` + `Gitleaks`); ajuste puntual aplicado a healthcheck de Playwright |

**Dictamen de Seguridad (Fase 06):** *Fase 06 cerrada para entrega académica, con observaciones y sin autorización de producción pública.*

## 6. Limitaciones y Trabajo Futuro

- **TLS/HTTPS público:** No habilitado en proxy local (`http://localhost:5173`); requerido antes de despliegue en Internet.
- **Recuperación de contraseña:** Flujo de envío por correo no implementado en V1.0.0.
- **Upgrades mayores diferidos (`SEC-06-007`):** Migración de `Spring Boot 3.3.5 -> 3.4+/3.5+`, `react-router-dom 6.30.6 -> 7.18.7`, imágenes base y `nginx-unprivileged` (`DS-0002`) planificadas para ventana controlada previa a producción pública.
- **Programación de backups en host:** Script `infra/postgres/register-backup-task.ps1` listo para registro autorizado por el propietario.

## 7. Instrucciones de Ejecución

Consultar [`GUIA_INSTALACION.md`](GUIA_INSTALACION.md) para instalación desde cero o ejecutar `docker compose up -d --build` tras configurar `.env` y acceder a `http://localhost:5173`.
