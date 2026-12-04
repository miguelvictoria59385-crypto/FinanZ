# SECURITY LOGGING SPEC — FinanZ Fase 06-B

- **Fecha:** 2026-12-03
- **Hallazgo atendido:** `SEC-06-006`
- **Implementación:** `SecurityAuditLogger.java` (`FINANZ_SECURITY_AUDIT` vía SLF4J)

## 1. Formato y Campos

Cada evento de seguridad se registra en formato estructurado clave-valor con:
- `ts`: marca temporal UTC (`Instant.now().toString()`).
- `event`: tipo de evento (`AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILURE`, `AUTH_REGISTER_SUCCESS`, `AUTH_REGISTER_FAILURE`, `AUTH_LOGOUT_SUCCESS`, `AUTH_LOGOUT_FAILURE`, `JWT_INVALID_OR_EXPIRED`, `JWT_REVOKED_REJECTED`, `REVOCATION_STORE_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`).
- `outcome`: `SUCCESS`, `FAILURE`, `BLOCKED` o `ERROR`.
- `correlationId`: UUID por petición gestionado en `MDC` por `JwtAuthenticationFilter`.
- `ip`: IP resuelta mediante `ClientIpResolver`.
- `path`: URI de la petición.
- `userId`: identificador numérico del usuario (o `-`).
- `subject`: correo enmascarado (`a***@dominio`).
- `jti`: prefijo de 12 caracteres del UUID `jti` (nunca el JWT completo).

## 2. Controles Anti-Fuga y Anti-Inyección

- Todos los campos dinámicos se sanitizan eliminando caracteres de control (`\r`, `\n`, `\t`, `\p{Cntrl}`) y truncando longitud máxima para prevenir log injection.
- **Prohibido registrar:** contraseñas, hashes BCrypt, tokens JWT completos, `JWT_SECRET`, credenciales de base de datos o datos bancarios.

