# SECURITY BASELINE — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`feature/phase-05-integration` / rama local `audit/phase-06-a`)
- **Estado:** Auditoría completada (solo lectura / sin cambios productivos)

## 1. Control de Repositorio y Divergencia de Baseline

| Referencia | Hash observado | Estado |
| :--- | :--- | :--- |
| `origin/main` | `612933d` | Baseline previo (Fases 01–04) |
| `origin/feature/phase-05-integration` | `5389f6d` | Baseline real de Fase 05-C.1 |
| `audit/phase-06-a` (local) | `5389f6d` | Rama independiente de auditoría |

> **Nota:** `main` remoto (`612933d`) aún no incorpora `feature/phase-05-integration` (`5389f6d`). La auditoría se ejecutó sobre `5389f6d`.

## 2. Arquitectura Real Auditada

- **Frontend:** React `18.3.1`, TypeScript `5.6.3`, Vite `5.4.21`, Tailwind CSS `3.4.15`, React Router `6.28.0`, Axios `1.7.7`, Recharts `2.15.4`, Lucide React `0.460.0`. Servido por `nginx:alpine` (`nginx/1.31.10`) en puerto `5173->80`.
- **Backend:** Java `17`, Spring Boot `3.3.5`, Spring Security, Spring Data JPA / Hibernate `6.5.3.Final`, Flyway `10.10.0`, JJWT `0.12.6`, Springdoc OpenAPI `2.6.0`. Ejecutado en `eclipse-temurin:17-jre-alpine` (usuario no-root `spring`) en puerto `8080`.
- **Base de Datos:** PostgreSQL `16.16` (`postgres:16-alpine`), puerto `55432->5432` en entorno local, volumen persistente `finanz_postgres_data`.

## 3. Limitaciones y Referencias

- **Limitaciones:** Herramientas externas `OWASP Dependency-Check`, `OSV-Scanner`, `Trivy`, `JaCoCo` y `chrome_devtools` no disponibles en el entorno; se usaron `npm audit --json`, `mvn dependency:tree` y consultas `psql` de solo lectura.
- **Referencias:** `docker-compose.yml`, `backend/pom.xml`, `frontend/package.json`, `backend/src/main/resources/application.yml`.

## 4. Conclusiones

El baseline `5389f6d` fue endurecido en Fase 06-B/06-B.1 (`e878a14`) y en Fase 06-C/06-C.1 (`feature/phase-06-c-data-security`) con separación efectiva de roles PostgreSQL en `finanz-db` (`finanz_app` `NOSUPERUSER` en runtime), autorización/IDOR verificada (`ACL-001..020`), concurrencia pesimista en metas (`ADR-008`), aislamiento de redes `finanz-edge`/`finanz-data` (`internal: true`) sin puertos `8080`/`5432`/`55432` en `docker-compose.prod.yml` y proxy confiable explícito (`127.0.0.1/32,::1/128,frontend`). Quedan para Fase 06-D: `SEC-06-007`, `INF-06-004`, `QA-06-001` y `FIN-05-007`.
