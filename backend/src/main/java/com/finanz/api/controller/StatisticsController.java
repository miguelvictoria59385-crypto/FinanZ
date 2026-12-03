package com.finanz.api.controller;

import com.finanz.api.dto.dashboard.DashboardSummaryResponse;
import com.finanz.api.dto.dashboard.MonthlyTrendResponse;
import com.finanz.api.dto.dashboard.StatisticsResponse;
import com.finanz.api.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/statistics")
@Tag(name = "Estadísticas", description = "Análisis financiero por categorías y evolución temporal")
public class StatisticsController {

    private final DashboardService dashboardService;

    public StatisticsController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    @Operation(summary = "Resumen estadístico financiero")
    public ResponseEntity<DashboardSummaryResponse> getSummary(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year
    ) {
        return ResponseEntity.ok(dashboardService.getSummary(month, year));
    }

    @GetMapping("/categories")
    @Operation(summary = "Distribución de gastos e ingresos por categoría")
    public ResponseEntity<StatisticsResponse> getCategories(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year,
            @RequestParam(defaultValue = "6") int months
    ) {
        return ResponseEntity.ok(dashboardService.getStatistics(month, year, months));
    }

    @GetMapping("/evolution")
    @Operation(summary = "Evolución mensual de ingresos y gastos")
    public ResponseEntity<List<MonthlyTrendResponse>> getEvolution(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year,
            @RequestParam(defaultValue = "6") int months
    ) {
        return ResponseEntity.ok(dashboardService.getStatistics(month, year, months).monthlyTrend());
    }
}

