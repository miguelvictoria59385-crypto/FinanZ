package com.finanz.api.service;

import com.finanz.api.dto.admin.AdminMetricsResponse;
import com.finanz.api.dto.admin.TopCategoryMetric;
import com.finanz.api.entity.enums.Role;
import com.finanz.api.repository.CategoryRepository;
import com.finanz.api.repository.SavingGoalRepository;
import com.finanz.api.repository.TransactionRepository;
import com.finanz.api.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminMetricsService {

    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final SavingGoalRepository savingGoalRepository;

    public AdminMetricsService(
            UserRepository userRepository,
            CategoryRepository categoryRepository,
            TransactionRepository transactionRepository,
            SavingGoalRepository savingGoalRepository
    ) {
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.savingGoalRepository = savingGoalRepository;
    }

    @Transactional(readOnly = true)
    public AdminMetricsResponse getPlatformMetrics() {
        long totalUsers = userRepository.countByRole(Role.USER);
        long activeUsers = userRepository.countByRoleAndActiveTrue(Role.USER);
        long totalBaseCategories = categoryRepository.countByUserIsNull();
        long totalTransactions = transactionRepository.count();
        long totalSavingGoals = savingGoalRepository.count();

        List<TopCategoryMetric> topCategories = transactionRepository
                .findTopUsedCategories(PageRequest.of(0, 5))
                .stream()
                .map(row -> new TopCategoryMetric((String) row[0], ((Number) row[1]).longValue()))
                .toList();

        return new AdminMetricsResponse(
                totalUsers,
                activeUsers,
                totalBaseCategories,
                totalTransactions,
                totalSavingGoals,
                topCategories
        );
    }
}

