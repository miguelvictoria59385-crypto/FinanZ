# SECURITY ROADMAP (FASE 06-B, 06-C, 06-D) — FinanZ

- **Fecha de auditoría:** 2026-12-03
- **Commit auditado:** `5389f6d` (`audit/phase-06-a`)
- **Estado:** Planificación técnica pendiente de aprobación de Dirección Técnica

---

## 1. Fase 06-B — Autenticación, Sesiones y Endurecimiento Perimetral

1. **Objetivo:** Resolver `SEC-06-001`, `SEC-06-003`, `SEC-06-004`, `SEC-06-006` e `INF-06-001`.
2. **Alcance:** JWT corto con `jti` + tabla de revocación en PostgreSQL, rate limiting en `/api/auth/**`, eliminación de fallbacks de secretos en perfil `prod`, logging de seguridad y cabeceras HTTP en `nginx.conf`.
3. **Dependencias:** Aprobación de Alternativa A en `AUTH_SESSION_OPTIONS.md`.
4. **Archivos afectados:** `JwtService.java`, `JwtAuthenticationFilter.java`, `AuthController.java`, `AuthService.java`, `SecurityConfig.java`, `application.yml`, `application-prod.yml`, `V4__token_revocation.sql`, `frontend/nginx.conf`.
5. **Riesgos:** Expiración anticipada si el cliente no maneja re-login tras 401 (mitigado por interceptor `apiClient.ts`).
6. **Orden:** (1) Migración `V4` y `RevokedToken`; (2) `jti` y revocación en logout; (3) Rate limiting y audit logs; (4) `application-prod.yml` sin fallbacks; (5) Cabeceras Nginx.
7. **Pruebas:** Reutilización de JWT post-logout devuelve `401`; rate limit devuelve `429`; headers verificados en `/` y `/api`.
8. **Criterios de aceptación:** Token revocado rechazado inmediatamente; cero secretos por defecto en `prod`.
9. **Rollback:** Revertir migración/filtro manteniendo JWT stateless temporal si falla en staging.
10. **Finalización:** Todas las pruebas de seguridad y regresión aprobadas.

---

## 2. Fase 06-C — Autorización, PostgreSQL e Integridad Financiera

1. **Objetivo:** Resolver `FIN-06-001`, `INF-06-002` e `INF-06-003`.
2. **Alcance:** Bloqueo pesimista/optimista en `SavingGoal`, separación de rol PostgreSQL (`finanz_migrator` vs `finanz_app` con mínimos privilegios DML), deshabilitar Swagger y puertos internos en compose de producción.
3. **Dependencias:** Cierre de Fase 06-B.
4. **Archivos afectados:** `SavingGoal.java`, `SavingGoalRepository.java`, `SavingGoalService.java`, `SecurityConfig.java`, `docker-compose.prod.yml`, script/migración de roles PostgreSQL.
5. **Riesgos:** Posibles deadlocks si no se ordenan locks en transacciones complejas (acotado a una fila de `saving_goals`).
6. **Orden:** (1) `@Lock(PESSIMISTIC_WRITE)` / `@Version` en `SavingGoal`; (2) Roles PostgreSQL mínimos privilegios; (3) Perfilamiento de Swagger y `docker-compose.prod.yml`.
7. **Pruebas:** Prueba de concurrencia con `ExecutorService` sobre aportes simultáneos; verificación de privilegios de `finanz_app`.
8. **Criterios de aceptación:** Cero pérdida de actualizaciones bajo concurrencia; runtime sin `Superuser`.
9. **Rollback:** Restaurar compose previo y snapshot de BD.
10. **Finalización:** Regresión PostgreSQL real 100% verde.

---

## 3. Fase 06-D — Quality Assurance, Cobertura y Auditoría Final

1. **Objetivo:** Resolver `SEC-06-007`, `INF-06-004`, `FIN-05-007` y `QA-06-001`.
2. **Alcance:** Actualizar `react-router-dom`, incorporar `JaCoCo` y `@vitest/coverage-v8`, ejecutar `Trivy`/`Dependency-Check`, definir estrategia de backup `pg_dump`, límites Docker y validación E2E en navegador real.
3. **Dependencias:** Cierre de Fase 06-C.
4. **Archivos afectados:** `backend/pom.xml`, `frontend/package.json`, `docker-compose.yml`, scripts de backup y CI.
5. **Riesgos:** Cambios menores en `react-router-dom` si se sube a v7 (preferir parche 6.x compatible).
6. **Orden:** (1) Parche dependencias; (2) Cobertura `JaCoCo`/`Vitest`; (3) Escaneo `Trivy`/SCA; (4) Validación visual navegador y E2E final.
7. **Pruebas:** `npm audit` limpio en producción, reportes de cobertura generados, E2E + visual aprobados.
8. **Criterios de aceptación:** Cero bloqueantes críticos o altos abiertos para producción.
9. **Rollback:** Pinning de versiones previas en `package-lock.json`/`pom.xml`.
10. **Finalización:** Dictamen de liberación a producción por Dirección Técnica.
