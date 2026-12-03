package com.finanz.api.controller;

import com.finanz.api.dto.admin.AdminMetricsResponse;
import com.finanz.api.dto.category.CategoryRequest;
import com.finanz.api.dto.category.CategoryResponse;
import com.finanz.api.service.AdminMetricsService;
import com.finanz.api.service.CategoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final CategoryService categoryService;
    private final AdminMetricsService adminMetricsService;

    public AdminController(CategoryService categoryService, AdminMetricsService adminMetricsService) {
        this.categoryService = categoryService;
        this.adminMetricsService = adminMetricsService;
    }

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryResponse>> getBaseCategories() {
        return ResponseEntity.ok(categoryService.getBaseCategories());
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryResponse> createBaseCategory(@Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.createBaseCategory(request));
    }

    @PutMapping("/categories/{id}")
    public ResponseEntity<CategoryResponse> updateBaseCategory(
            @PathVariable Long id,
            @Valid @RequestBody CategoryRequest request
    ) {
        return ResponseEntity.ok(categoryService.updateBaseCategory(id, request));
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<Void> deleteBaseCategory(@PathVariable Long id) {
        categoryService.deleteBaseCategory(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/metrics")
    public ResponseEntity<AdminMetricsResponse> getMetrics() {
        return ResponseEntity.ok(adminMetricsService.getPlatformMetrics());
    }
}

