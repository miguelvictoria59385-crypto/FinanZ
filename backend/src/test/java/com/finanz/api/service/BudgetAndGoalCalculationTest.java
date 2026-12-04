package com.finanz.api.service;

import com.finanz.api.dto.budget.BudgetAlertResponse;
import com.finanz.api.dto.budget.BudgetResponse;
import com.finanz.api.dto.goal.ContributionRequest;
import com.finanz.api.dto.goal.SavingGoalResponse;
import com.finanz.api.entity.Budget;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.GoalContribution;
import com.finanz.api.entity.SavingGoal;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.GoalStatus;
import com.finanz.api.entity.enums.Role;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.repository.*;
import com.finanz.api.security.CustomUserDetails;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BudgetAndGoalCalculationTest {

    @Mock
    private BudgetRepository budgetRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private TransactionRepository transactionRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private SavingGoalRepository savingGoalRepository;
    @Mock
    private GoalContributionRepository contributionRepository;

    private BudgetService budgetService;
    private SavingGoalService savingGoalService;
    private User testUser;

    @BeforeEach
    void setUp() {
        budgetService = new BudgetService(budgetRepository, categoryRepository, transactionRepository, userRepository);
        savingGoalService = new SavingGoalService(savingGoalRepository, contributionRepository, userRepository);

        testUser = new User();
        testUser.setId(1L);
        testUser.setFullName("Estudiante FinanZ");
        testUser.setEmail("student@finanz.app");
        testUser.setPasswordHash("hashed");
        testUser.setRole(Role.USER);
        testUser.setCurrency("COP");
        testUser.setActive(true);

        CustomUserDetails principal = new CustomUserDetails(testUser);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities())
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void budgetAlerts_shouldDetectWarningCriticalAndExceededWithBigDecimalPrecision() {
        Category food = new Category();
        food.setId(10L);
        food.setName("Alimentación");
        food.setType(TransactionType.EXPENSE);

        Category study = new Category();
        study.setId(11L);
        study.setName("Estudio");
        study.setType(TransactionType.EXPENSE);

        Budget warningBudget = new Budget();
        warningBudget.setId(100L);
        warningBudget.setUser(testUser);
        warningBudget.setCategory(food);
        warningBudget.setMonth(12);
        warningBudget.setYear(2026);
        warningBudget.setLimitAmount(new BigDecimal("200.00"));
        warningBudget.setAlertThresholdPct(75);

        Budget criticalBudget = new Budget();
        criticalBudget.setId(102L);
        criticalBudget.setUser(testUser);
        criticalBudget.setCategory(study);
        criticalBudget.setMonth(12);
        criticalBudget.setYear(2026);
        criticalBudget.setLimitAmount(new BigDecimal("200.00"));
        criticalBudget.setAlertThresholdPct(75);

        Budget exceededBudget = new Budget();
        exceededBudget.setId(101L);
        exceededBudget.setUser(testUser);
        exceededBudget.setCategory(null);
        exceededBudget.setMonth(12);
        exceededBudget.setYear(2026);
        exceededBudget.setLimitAmount(new BigDecimal("500.00"));
        exceededBudget.setAlertThresholdPct(75);

        when(budgetRepository.findByUserAndMonthAndYear(1L, 12, 2026))
                .thenReturn(List.of(exceededBudget, warningBudget, criticalBudget));
        when(transactionRepository.sumAmountByUserAndCategoryAndTypeAndDateBetween(
                eq(1L), eq(10L), eq(TransactionType.EXPENSE), any(), any()
        )).thenReturn(new BigDecimal("170.00")); // 85.00% -> WARNING
        when(transactionRepository.sumAmountByUserAndCategoryAndTypeAndDateBetween(
                eq(1L), eq(11L), eq(TransactionType.EXPENSE), any(), any()
        )).thenReturn(new BigDecimal("185.00")); // 92.50% -> CRITICAL
        when(transactionRepository.sumAmountByUserAndTypeAndDateBetween(
                eq(1L), eq(TransactionType.EXPENSE), any(), any()
        )).thenReturn(new BigDecimal("525.50")); // 105.10% -> EXCEEDED

        List<BudgetResponse> budgets = budgetService.getBudgets(12, 2026);
        assertThat(budgets).hasSize(3);
        assertThat(budgets.get(0).alertStatus()).isEqualTo("EXCEEDED");
        assertThat(budgets.get(1).alertStatus()).isEqualTo("WARNING");
        assertThat(budgets.get(2).alertStatus()).isEqualTo("CRITICAL");

        List<BudgetAlertResponse> alerts = budgetService.getActiveAlerts(12, 2026);
        assertThat(alerts).hasSize(3);
    }

    @Test
    void addContribution_shouldMarkGoalCompletedAndRejectFurtherContributions() {
        SavingGoal goal = new SavingGoal();
        goal.setId(5L);
        goal.setUser(testUser);
        goal.setName("Laptop universitaria");
        goal.setTargetAmount(new BigDecimal("1000.00"));
        goal.setCurrentAmount(new BigDecimal("800.00"));
        goal.setStatus(GoalStatus.IN_PROGRESS);

        when(savingGoalRepository.findByIdAndUserIdForUpdate(5L, 1L)).thenReturn(Optional.of(goal));
        when(userRepository.getReferenceById(1L)).thenReturn(testUser);
        when(contributionRepository.saveAndFlush(any(GoalContribution.class))).thenAnswer(inv -> {
            GoalContribution c = inv.getArgument(0);
            c.setId(99L);
            return c;
        });
        when(contributionRepository.sumBySavingGoalId(5L)).thenReturn(new BigDecimal("1000.00"));
        when(savingGoalRepository.save(any(SavingGoal.class))).thenAnswer(inv -> inv.getArgument(0));
        when(savingGoalRepository.findAllByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(goal));

        savingGoalService.addContribution(5L, new ContributionRequest(
                new BigDecimal("200.00"),
                LocalDate.of(2026, 12, 3),
                "Bono"
        ));

        List<SavingGoalResponse> goals = savingGoalService.getGoals();
        assertThat(goals).hasSize(1);
        assertThat(goals.get(0).status()).isEqualTo(GoalStatus.COMPLETED);
        assertThat(goals.get(0).percentageCompleted()).isEqualByComparingTo("100.00");

        assertThatThrownBy(() -> savingGoalService.addContribution(5L, new ContributionRequest(
                new BigDecimal("50.00"),
                LocalDate.of(2026, 12, 4),
                "Extra"
        ))).isInstanceOf(BusinessRuleException.class);
    }
}
