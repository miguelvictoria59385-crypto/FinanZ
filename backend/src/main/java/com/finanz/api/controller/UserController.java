package com.finanz.api.controller;

import com.finanz.api.dto.auth.UpdateProfileRequest;
import com.finanz.api.dto.auth.UserProfileResponse;
import com.finanz.api.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Perfil de Usuario", description = "Consulta y actualización del perfil autenticado")
public class UserController {

    private final AuthService authService;

    public UserController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/me")
    @Operation(summary = "Consultar perfil del usuario actual")
    public ResponseEntity<UserProfileResponse> getProfile() {
        return ResponseEntity.ok(authService.getCurrentProfile());
    }

    @PutMapping("/me")
    @Operation(summary = "Actualizar nombre y moneda del usuario actual")
    public ResponseEntity<UserProfileResponse> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(authService.updateCurrentProfile(request));
    }
}

