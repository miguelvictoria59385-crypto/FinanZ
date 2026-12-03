package com.finanz.api.service;

import com.finanz.api.dto.auth.AuthResponse;
import com.finanz.api.dto.auth.LoginRequest;
import com.finanz.api.dto.auth.RegisterRequest;
import com.finanz.api.dto.auth.UpdateProfileRequest;
import com.finanz.api.dto.auth.UserProfileResponse;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.Role;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.exception.ResourceNotFoundException;
import com.finanz.api.mapper.FinanzMapper;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.CustomUserDetails;
import com.finanz.api.security.JwtService;
import com.finanz.api.security.SecurityUtils;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final FinanzMapper mapper;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            FinanzMapper mapper
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.mapper = mapper;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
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

        return new AuthResponse(token, mapper.toUserProfile(saved));
    }

    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.email().trim().toLowerCase(),
                        request.password()
                )
        );
        CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
        String token = jwtService.generateToken(userDetails);
        return new AuthResponse(token, toProfile(userDetails));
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
