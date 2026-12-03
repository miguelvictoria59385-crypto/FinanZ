package com.finanz.api.service;

import com.finanz.api.dto.budget.BudgetAlertResponse;
import com.finanz.api.dto.budget.BudgetRequest;
import com.finanz.api.dto.budget.BudgetResponse;
import com.finanz.api.entity.Budget;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.exception.ResourceNotFoundException;
import com.finanz.api.repository.BudgetRepository;
import com.finanz.api.repository.CategoryRepository;
import com.finanz.api.repository.TransactionRepository;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class BudgetService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final BudgetRepository budgetRepository;
    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;

    public BudgetService(
            BudgetRepository budgetRepository,
            CategoryRepository categoryRepository,
            TransactionRepository transactionRepository,
            UserRepository userRepository
    ) {
        this.budgetRepository = budgetRepository;
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<BudgetResponse> getBudgets(Integer month, Integer year) {
        Long userId = SecurityUtils.getCurrentUserId();
        LocalDate now = LocalDate.now();
        int targetMonth = month != null ? month : now.getMonthValue();
        int targetYear = year != null ? year : now.getYear();

        return budgetRepository.findByUserAndMonthAndYear(userId, targetMonth, targetYear)
                .stream()
                .map(b -> toResponse(b, userId))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<BudgetAlertResponse> getActiveAlerts(Integer month, Integer year) {
        return getBudgets(month, year).stream()
                .filter(b -> !"NORMAL".equals(b.alertStatus()))
                .map(b -> {
                    String label = b.categoryName() != null ? b.categoryName() : "Presupuesto Mensual Global";
                    String message = switch (b.alertStatus()) {
                        case "EXCEEDED" -> String.format("Has superado el límite de \"%s\" (%s%%).", label, b.percentageUsed());
                        case "CRITICAL" -> String.format("Estado crítico en \"%s\" (%s%% consumido).", label, b.percentageUsed());
                        default -> String.format("Te acercas al límite de \"%s\" (%s%% consumido).", label, b.percentageUsed());
                    };
                    return new BudgetAlertResponse(
                            b.id(),
                            label,
                            b.limitAmount(),
                            b.spentAmount(),
                            b.percentageUsed(),
                            b.alertThresholdPct(),
                            b.alertStatus(),
                            message
                    );
                })
                .toList();
    }

    @Transactional
    public BudgetResponse create(BudgetRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        Category category = resolveExpenseCategory(request.categoryId(), userId);

        if (category == null) {
            if (budgetRepository.existsByUserIdAndCategoryIsNullAndMonthAndYear(userId, request.month(), request.year())) {
                throw new BusinessRuleException("Ya existe un presupuesto mensual global para ese mes y año.");
            }
        } else {
            if (budgetRepository.existsByUserIdAndCategoryIdAndMonthAndYear(userId, category.getId(), request.month(), request.year())) {
                throw new BusinessRuleException("Ya existe un presupuesto para esa categoría en el mes y año seleccionados.");
            }
        }

        User user = userRepository.getReferenceById(userId);
        Budget budget = new Budget();
        budget.setUser(user);
        budget.setCategory(category);
        budget.setMonth(request.month());
        budget.setYear(request.year());
        budget.setLimitAmount(request.limitAmount().setScale(2, RoundingMode.HALF_UP));
        budget.setAlertThresholdPct(request.alertThresholdPct() != null ? request.alertThresholdPct() : 80);

        return toResponse(budgetRepository.save(budget), userId);
    }

    @Transactional
    public BudgetResponse update(Long id, BudgetRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        Budget budget = budgetRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Presupuesto no encontrado."));

        Category category = resolveExpenseCategory(request.categoryId(), userId);
        Long newCatId = category != null ? category.getId() : null;
        Long oldCatId = budget.getCategory() != null ? budget.getCategory().getId() : null;

        boolean keyChanged = !java.util.Objects.equals(newCatId, oldCatId)
                || !budget.getMonth().equals(request.month())
                || !budget.getYear().equals(request.year());

        if (keyChanged) {
            if (category == null && budgetRepository.existsByUserIdAndCategoryIsNullAndMonthAndYear(userId, request.month(), request.year())) {
                throw new BusinessRuleException("Ya existe un presupuesto mensual global para ese mes y año.");
            }
            if (category != null && budgetRepository.existsByUserIdAndCategoryIdAndMonthAndYear(userId, category.getId(), request.month(), request.year())) {
                throw new BusinessRuleException("Ya existe un presupuesto para esa categoría en el mes y año seleccionados.");
            }
        }

        budget.setCategory(category);
        budget.setMonth(request.month());
        budget.setYear(request.year());
        budget.setLimitAmount(request.limitAmount().setScale(2, RoundingMode.HALF_UP));
        if (request.alertThresholdPct() != null) {
            budget.setAlertThresholdPct(request.alertThresholdPct());
        }

        return toResponse(budgetRepository.save(budget), userId);
    }

    @Transactional
    public void delete(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        Budget budget = budgetRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Presupuesto no encontrado."));
        budgetRepository.delete(budget);
    }

    private Category resolveExpenseCategory(Long categoryId, Long userId) {
        if (categoryId == null) {
            return null;
        }
        Category category = categoryRepository.findAccessibleById(categoryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada o no disponible."));
        if (category.getType() != TransactionType.EXPENSE) {
            throw new BusinessRuleException("Los presupuestos por categoría solo aplican a categorías de gasto (EXPENSE).");
        }
        return category;
    }

    private BudgetResponse toResponse(Budget budget, Long userId) {
        YearMonth ym = YearMonth.of(budget.getYear(), budget.getMonth());
        LocalDate startDate = ym.atDay(1);
        LocalDate endDate = ym.atEndOfMonth();

        BigDecimal spent = budget.getCategory() == null
                ? transactionRepository.sumAmountByUserAndTypeAndDateBetween(userId, TransactionType.EXPENSE, startDate, endDate)
                : transactionRepository.sumAmountByUserAndCategoryAndTypeAndDateBetween(
                        userId, budget.getCategory().getId(), TransactionType.EXPENSE, startDate, endDate
                );

        spent = spent.setScale(2, RoundingMode.HALF_UP);
        BigDecimal limit = budget.getLimitAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = limit.subtract(spent).setScale(2, RoundingMode.HALF_UP);

        BigDecimal percentageUsed = com.finanz.api.util.MoneyUtils.percentage(spent, limit);

        String alertStatus = "NORMAL";
        if (percentageUsed.compareTo(HUNDRED) > 0) {
            alertStatus = "EXCEEDED";
        } else if (percentageUsed.compareTo(new BigDecimal("90")) >= 0) {
            alertStatus = "CRITICAL";
        } else if (percentageUsed.compareTo(BigDecimal.valueOf(budget.getAlertThresholdPct())) >= 0) {
            alertStatus = "WARNING";
        }

        return new BudgetResponse(
                budget.getId(),
                budget.getCategory() != null ? budget.getCategory().getId() : null,
                budget.getCategory() != null ? budget.getCategory().getName() : null,
                budget.getCategory() != null ? budget.getCategory().getColor() : null,
                budget.getMonth(),
                budget.getYear(),
                limit,
                spent,
                remaining,
                percentageUsed,
                budget.getAlertThresholdPct(),
                alertStatus
        );
    }
}

