package com.finanz.api.service;

import com.finanz.api.dto.category.CategoryRequest;
import com.finanz.api.dto.category.CategoryResponse;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.exception.ResourceNotFoundException;
import com.finanz.api.repository.CategoryRepository;
import com.finanz.api.repository.TransactionRepository;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final com.finanz.api.repository.BudgetRepository budgetRepository;

    public CategoryService(
            CategoryRepository categoryRepository,
            UserRepository userRepository,
            TransactionRepository transactionRepository,
            com.finanz.api.repository.BudgetRepository budgetRepository
    ) {
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.transactionRepository = transactionRepository;
        this.budgetRepository = budgetRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAvailableCategories(TransactionType type) {
        Long userId = SecurityUtils.getCurrentUserId();
        return categoryRepository.findAllAvailableForUser(userId, type)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CategoryResponse createUserCategory(CategoryRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        String trimmedName = request.name().trim();

        if (categoryRepository.existsByUserIdAndNameIgnoreCaseAndType(userId, trimmedName, request.type())
                || categoryRepository.existsByUserIsNullAndNameIgnoreCaseAndType(trimmedName, request.type())) {
            throw new BusinessRuleException("Ya existe una categoría con ese nombre y tipo.");
        }

        User owner = userRepository.getReferenceById(userId);
        Category category = new Category();
        category.setName(trimmedName);
        category.setType(request.type());
        category.setColor(defaultIfBlank(request.color(), "#6366F1"));
        category.setIcon(defaultIfBlank(request.icon(), "tag"));
        category.setDefault(false);
        category.setUser(owner);

        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse updateUserCategory(Long id, CategoryRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        Category category = categoryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría personalizada no encontrada."));

        String trimmedName = request.name().trim();
        boolean nameOrTypeChanged = !category.getName().equalsIgnoreCase(trimmedName) || category.getType() != request.type();
        if (nameOrTypeChanged && (categoryRepository.existsByUserIdAndNameIgnoreCaseAndType(userId, trimmedName, request.type())
                || categoryRepository.existsByUserIsNullAndNameIgnoreCaseAndType(trimmedName, request.type()))) {
            throw new BusinessRuleException("Ya existe una categoría con ese nombre y tipo.");
        }

        if (category.getType() != request.type() && transactionRepository.existsByCategoryId(category.getId())) {
            throw new BusinessRuleException("No puedes cambiar el tipo de una categoría que ya tiene transacciones registradas.");
        }

        category.setName(trimmedName);
        category.setType(request.type());
        category.setColor(defaultIfBlank(request.color(), category.getColor()));
        category.setIcon(defaultIfBlank(request.icon(), category.getIcon()));

        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public void deleteUserCategory(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        Category category = categoryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría personalizada no encontrada."));

        if (transactionRepository.existsByCategoryId(category.getId()) || budgetRepository.existsByCategoryId(category.getId())) {
            throw new BusinessRuleException("No puedes eliminar una categoría con transacciones o presupuestos asociados.");
        }

        categoryRepository.delete(category);
    }

    // --- ADMIN Base Categories ---

    @Transactional(readOnly = true)
    public List<CategoryResponse> getBaseCategories() {
        return categoryRepository.findAllByUserIsNullOrderByTypeAscNameAsc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CategoryResponse createBaseCategory(CategoryRequest request) {
        String trimmedName = request.name().trim();
        if (categoryRepository.existsByUserIsNullAndNameIgnoreCaseAndType(trimmedName, request.type())) {
            throw new BusinessRuleException("Ya existe una categoría base con ese nombre y tipo.");
        }

        Category category = new Category();
        category.setName(trimmedName);
        category.setType(request.type());
        category.setColor(defaultIfBlank(request.color(), "#0EA5E9"));
        category.setIcon(defaultIfBlank(request.icon(), "tag"));
        category.setDefault(true);
        category.setUser(null);

        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse updateBaseCategory(Long id, CategoryRequest request) {
        Category category = categoryRepository.findByIdAndUserIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría base no encontrada."));

        String trimmedName = request.name().trim();
        boolean nameOrTypeChanged = !category.getName().equalsIgnoreCase(trimmedName) || category.getType() != request.type();
        if (nameOrTypeChanged && categoryRepository.existsByUserIsNullAndNameIgnoreCaseAndType(trimmedName, request.type())) {
            throw new BusinessRuleException("Ya existe una categoría base con ese nombre y tipo.");
        }

        if (category.getType() != request.type() && transactionRepository.existsByCategoryId(category.getId())) {
            throw new BusinessRuleException("No puedes cambiar el tipo de una categoría base que ya está en uso.");
        }

        category.setName(trimmedName);
        category.setType(request.type());
        category.setColor(defaultIfBlank(request.color(), category.getColor()));
        category.setIcon(defaultIfBlank(request.icon(), category.getIcon()));

        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public void deleteBaseCategory(Long id) {
        Category category = categoryRepository.findByIdAndUserIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría base no encontrada."));

        if (transactionRepository.existsByCategoryId(category.getId())) {
            throw new BusinessRuleException("No puedes eliminar una categoría base que ya tiene transacciones asociadas.");
        }

        categoryRepository.delete(category);
    }

    private CategoryResponse toResponse(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getType(),
                category.getColor(),
                category.getIcon(),
                category.isDefault()
        );
    }

    private String defaultIfBlank(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }
}

