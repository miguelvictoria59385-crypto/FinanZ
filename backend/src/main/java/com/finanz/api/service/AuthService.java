package com.finanz.api.service;

import com.finanz.api.dto.auth.AuthResponse;
import com.finanz.api.dto.auth.LoginRequest;
import com.finanz.api.dto.auth.RegisterRequest;
import com.finanz.api.dto.auth.UpdateProfileRequest;
import com.finanz.api.dto.auth.UserProfileResponse;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.Role;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.exception.RateLimitExceededException;
import com.finanz.api.exception.ResourceNotFoundException;
import com.finanz.api.exception.UnauthorizedAccessException;
import com.finanz.api.mapper.FinanzMapper;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.AuthRateLimiter;
import com.finanz.api.security.CustomUserDetails;
import com.finanz.api.security.JwtService;
import com.finanz.api.security.SecurityAuditLogger;
import com.finanz.api.security.SecurityUtils;
import io.jsonwebtoken.Claims;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Objects;

@Service
public class AuthService {

    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final TokenRevocationService tokenRevocationService;
    private final AuthRateLimiter authRateLimiter;
    private final SecurityAuditLogger auditLogger;
    private final FinanzMapper mapper;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            TokenRevocationService tokenRevocationService,
            AuthRateLimiter authRateLimiter,
            SecurityAuditLogger auditLogger,
            FinanzMapper mapper
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.tokenRevocationService = tokenRevocationService;
        this.authRateLimiter = authRateLimiter;
        this.auditLogger = auditLogger;
        this.mapper = mapper;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String clientIp) {
        String normalizedEmail = request.email().trim().toLowerCase();
        try {
            authRateLimiter.checkRegisterAllowed(clientIp);
        } catch (RateLimitExceededException ex) {
            auditLogger.logEvent("RATE_LIMIT_EXCEEDED", "BLOCKED", clientIp, "/api/auth/register", null, normalizedEmail, null, "Límite de registro excedido");
            throw ex;
        }

        if (request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            auditLogger.logEvent("AUTH_REGISTER_FAILURE", "FAILURE", clientIp, "/api/auth/register", null, normalizedEmail, null, "Contraseña excede 72 bytes UTF-8");
            throw new BusinessRuleException("La contraseña no puede superar los 72 bytes UTF-8.");
        }

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            auditLogger.logEvent("AUTH_REGISTER_FAILURE", "FAILURE", clientIp, "/api/auth/register", null, normalizedEmail, null, "Correo ya registrado");
            throw new BusinessRuleException("Ya existe una cuenta registrada con ese correo electrónico.");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.USER);
        user.setCurrency("COP");
        user.setActive(true);

        User saved = userRepository.save(user);
        CustomUserDetails userDetails = new CustomUserDetails(saved);
        String token = jwtService.generateToken(userDetails);
        String jti = jwtService.extractJti(token);

        auditLogger.logEvent("AUTH_REGISTER_SUCCESS", "SUCCESS", clientIp, "/api/auth/register", saved.getId(), normalizedEmail, jti, "Usuario registrado");
        return new AuthResponse(token, mapper.toUserProfile(saved));
    }

    public AuthResponse login(LoginRequest request, String clientIp) {
        String normalizedEmail = request.email().trim().toLowerCase();
        try {
            authRateLimiter.checkLoginAllowed(normalizedEmail, clientIp);
        } catch (RateLimitExceededException ex) {
            auditLogger.logEvent("RATE_LIMIT_EXCEEDED", "BLOCKED", clientIp, "/api/auth/login", null, normalizedEmail, null, "Límite de login excedido");
            throw ex;
        }

        if (request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            authRateLimiter.recordLoginFailure(normalizedEmail, clientIp);
            auditLogger.logEvent("AUTH_LOGIN_FAILURE", "FAILURE", clientIp, "/api/auth/login", null, normalizedEmail, null, "Credenciales inválidas");
            throw new BadCredentialsException("Credenciales inválidas.");
        }

        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
            );
            CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
            authRateLimiter.recordLoginSuccess(normalizedEmail, clientIp);

            String token = jwtService.generateToken(userDetails);
            String jti = jwtService.extractJti(token);
            auditLogger.logEvent("AUTH_LOGIN_SUCCESS", "SUCCESS", clientIp, "/api/auth/login", userDetails.getId(), normalizedEmail, jti, "Inicio de sesión exitoso");
            return new AuthResponse(token, toProfile(userDetails));
        } catch (AuthenticationException ex) {
            authRateLimiter.recordLoginFailure(normalizedEmail, clientIp);
            auditLogger.logEvent("AUTH_LOGIN_FAILURE", "FAILURE", clientIp, "/api/auth/login", null, normalizedEmail, null, "Credenciales inválidas");
            throw new BadCredentialsException("Credenciales inválidas.", ex);
        }
    }

    @Transactional
    public void logout(String rawToken, String clientIp) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new UnauthorizedAccessException("Token de sesión requerido para cerrar sesión.");
        }

        CustomUserDetails currentUser = SecurityUtils.getCurrentUser();
        Claims claims = jwtService.parseAndValidateClaims(rawToken);
        String jti = claims.getId();
        Long tokenUserId = ((Number) claims.get("userId")).longValue();
        Instant expiresAt = claims.getExpiration().toInstant();

        if (!Objects.equals(currentUser.getId(), tokenUserId)) {
            auditLogger.logEvent("AUTH_LOGOUT_FAILURE", "FAILURE", clientIp, "/api/auth/logout", currentUser.getId(), currentUser.getUsername(), jti, "Token no pertenece al usuario autenticado");
            throw new UnauthorizedAccessException("No tienes permisos para revocar este token.");
        }

        try {
            tokenRevocationService.revokeToken(jti, currentUser.getId(), expiresAt, "LOGOUT");
            auditLogger.logEvent("AUTH_LOGOUT_SUCCESS", "SUCCESS", clientIp, "/api/auth/logout", currentUser.getId(), currentUser.getUsername(), jti, "Token revocado");
        } catch (RuntimeException ex) {
            auditLogger.logEvent("AUTH_LOGOUT_FAILURE", "ERROR", clientIp, "/api/auth/logout", currentUser.getId(), currentUser.getUsername(), jti, "Fallo al persistir revocación");
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getCurrentProfile() {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado."));
        return mapper.toUserProfile(user);
    }

    @Transactional
    public UserProfileResponse updateCurrentProfile(UpdateProfileRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado."));
        user.setFullName(request.fullName().trim());
        user.setCurrency(request.currency().trim().toUpperCase());
        return mapper.toUserProfile(userRepository.save(user));
    }

    private UserProfileResponse toProfile(CustomUserDetails userDetails) {
        return new UserProfileResponse(
                userDetails.getId(),
                userDetails.getFullName(),
                userDetails.getUsername(),
                userDetails.getRole(),
                userDetails.getCurrency()
        );
    }
}
