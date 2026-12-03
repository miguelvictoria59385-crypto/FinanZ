package com.finanz.api.controller;

import com.finanz.api.dto.goal.ContributionRequest;
import com.finanz.api.dto.goal.ContributionResponse;
import com.finanz.api.dto.goal.SavingGoalRequest;
import com.finanz.api.dto.goal.SavingGoalResponse;
import com.finanz.api.service.SavingGoalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/goals")
@Tag(name = "Metas de Ahorro", description = "Gestión de metas de ahorro y aportes")
public class SavingGoalController {

    private final SavingGoalService savingGoalService;

    public SavingGoalController(SavingGoalService savingGoalService) {
        this.savingGoalService = savingGoalService;
    }

    @GetMapping
    @Operation(summary = "Listar metas de ahorro del usuario")
    public ResponseEntity<List<SavingGoalResponse>> getGoals() {
        return ResponseEntity.ok(savingGoalService.getGoals());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar detalle de una meta propia")
    public ResponseEntity<SavingGoalResponse> getGoalById(@PathVariable Long id) {
        return ResponseEntity.ok(savingGoalService.getGoalById(id));
    }

    @PostMapping
    @Operation(summary = "Crear una nueva meta de ahorro")
    public ResponseEntity<SavingGoalResponse> createGoal(@Valid @RequestBody SavingGoalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(savingGoalService.createGoal(request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Actualizar una meta propia")
    public ResponseEntity<SavingGoalResponse> updateGoal(
            @PathVariable Long id,
            @Valid @RequestBody SavingGoalRequest request
    ) {
        return ResponseEntity.ok(savingGoalService.updateGoal(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar una meta propia")
    public ResponseEntity<Void> deleteGoal(@PathVariable Long id) {
        savingGoalService.deleteGoal(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/contributions")
    @Operation(summary = "Listar historial de aportes de una meta propia")
    public ResponseEntity<List<ContributionResponse>> getContributions(@PathVariable Long id) {
        return ResponseEntity.ok(savingGoalService.getContributions(id));
    }

    @PostMapping("/{id}/contributions")
    @Operation(summary = "Registrar un aporte a una meta propia")
    public ResponseEntity<ContributionResponse> addContribution(
            @PathVariable Long id,
            @Valid @RequestBody ContributionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(savingGoalService.addContribution(id, request));
    }

    @DeleteMapping("/{goalId}/contributions/{contributionId}")
    @Operation(summary = "Eliminar un aporte propio")
    public ResponseEntity<Void> deleteContribution(
            @PathVariable Long goalId,
            @PathVariable Long contributionId
    ) {
        savingGoalService.deleteContribution(goalId, contributionId);
        return ResponseEntity.noContent().build();
    }
}
