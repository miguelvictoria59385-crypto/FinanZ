package com.finanz.api.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.exception.ApiErrorResponse;
import com.finanz.api.exception.RevocationStoreUnavailableException;
import com.finanz.api.service.TokenRevocationService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final TokenRevocationService tokenRevocationService;
    private final SecurityAuditLogger auditLogger;
    private final ClientIpResolver clientIpResolver;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            CustomUserDetailsService userDetailsService,
            TokenRevocationService tokenRevocationService,
            SecurityAuditLogger auditLogger,
            ClientIpResolver clientIpResolver,
            ObjectMapper objectMapper
    ) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.tokenRevocationService = tokenRevocationService;
        this.auditLogger = auditLogger;
        this.clientIpResolver = clientIpResolver;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        MDC.put("correlationId", UUID.randomUUID().toString());
        try {
            String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
            if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
                filterChain.doFilter(request, response);
                return;
            }

            String token = authHeader.substring(BEARER_PREFIX.length()).trim();
            if (token.isEmpty()) {
                filterChain.doFilter(request, response);
                return;
            }

            String clientIp = clientIpResolver.resolveClientIp(request);
            String path = request.getRequestURI();

            Claims claims;
            try {
                claims = jwtService.parseAndValidateClaims(token);
            } catch (Exception ex) {
                SecurityContextHolder.clearContext();
                auditLogger.logEvent("JWT_INVALID_OR_EXPIRED", "FAILURE", clientIp, path, null, null, null, "Token inválido o expirado");
                filterChain.doFilter(request, response);
                return;
            }

            String jti = claims.getId();
            String username = claims.getSubject();

            boolean revoked;
            try {
                revoked = tokenRevocationService.isTokenRevoked(jti);
            } catch (RevocationStoreUnavailableException ex) {
                SecurityContextHolder.clearContext();
                auditLogger.logEvent("REVOCATION_STORE_UNAVAILABLE", "ERROR", clientIp, path, null, username, jti, "Fail-Closed 503");
                writeError(response, HttpStatus.SERVICE_UNAVAILABLE, "Servicio de verificación de sesión temporalmente no disponible.", path);
                return;
            }

            if (revoked) {
                SecurityContextHolder.clearContext();
                auditLogger.logEvent("JWT_REVOKED_REJECTED", "FAILURE", clientIp, path, null, username, jti, "Token revocado");
                writeError(response, HttpStatus.UNAUTHORIZED, "La sesión ha sido cerrada o revocada.", path);
                return;
            }

            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                try {
                    UserDetails userDetails = userDetailsService.loadUserByUsername(username);
                    if (jwtService.isTokenValid(token, userDetails)) {
                        UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                                userDetails,
                                null,
                                userDetails.getAuthorities()
                        );
                        authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(authToken);
                    }
                } catch (org.springframework.security.core.userdetails.UsernameNotFoundException ex) {
                    SecurityContextHolder.clearContext();
                    auditLogger.logEvent("JWT_IDENTITY_NOT_FOUND", "FAILURE", clientIp, path, null, username, jti, "Identidad inexistente");
                }
            }

            filterChain.doFilter(request, response);
        } finally {
            MDC.remove("correlationId");
        }
    }

    private void writeError(HttpServletResponse response, HttpStatus status, String message, String path) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ApiErrorResponse error = new ApiErrorResponse(
                status.value(),
                status.getReasonPhrase(),
                message,
                path
        );
        objectMapper.writeValue(response.getOutputStream(), error);
    }
}
