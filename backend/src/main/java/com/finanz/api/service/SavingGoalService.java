package com.finanz.api.service;

import com.finanz.api.dto.goal.ContributionRequest;
import com.finanz.api.dto.goal.ContributionResponse;
import com.finanz.api.dto.goal.SavingGoalRequest;
import com.finanz.api.dto.goal.SavingGoalResponse;
import com.finanz.api.entity.GoalContribution;
import com.finanz.api.entity.SavingGoal;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.GoalStatus;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.exception.ResourceNotFoundException;
import com.finanz.api.repository.GoalContributionRepository;
import com.finanz.api.repository.SavingGoalRepository;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class SavingGoalService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final SavingGoalRepository savingGoalRepository;
    private final GoalContributionRepository contributionRepository;
    private final UserRepository userRepository;

    public SavingGoalService(
            SavingGoalRepository savingGoalRepository,
            GoalContributionRepository contributionRepository,
            UserRepository userRepository
    ) {
        this.savingGoalRepository = savingGoalRepository;
        this.contributionRepository = contributionRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<SavingGoalResponse> getGoals() {
        Long userId = SecurityUtils.getCurrentUserId();
        return savingGoalRepository.findAllByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toGoalResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SavingGoalResponse getGoalById(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        SavingGoal goal = savingGoalRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta de ahorro no encontrada."));
        return toGoalResponse(goal);
    }

    @Transactional
    public SavingGoalResponse createGoal(SavingGoalRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = userRepository.getReferenceById(userId);

        SavingGoal goal = new SavingGoal();
        goal.setUser(user);
        goal.setName(request.name().trim());
        goal.setTargetAmount(request.targetAmount().setScale(2, RoundingMode.HALF_UP));
        goal.setCurrentAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        goal.setDeadline(request.deadline());
        goal.setStatus(GoalStatus.IN_PROGRESS);

        return toGoalResponse(savingGoalRepository.save(goal));
    }

    @Transactional
    public SavingGoalResponse updateGoal(Long id, SavingGoalRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        SavingGoal goal = savingGoalRepository.findByIdAndUserIdForUpdate(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta de ahorro no encontrada."));

        goal.setName(request.name().trim());
        goal.setTargetAmount(request.targetAmount().setScale(2, RoundingMode.HALF_UP));
        goal.setDeadline(request.deadline());
        refreshGoalStatus(goal);

        return toGoalResponse(savingGoalRepository.save(goal));
    }

    @Transactional
    public void deleteGoal(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        SavingGoal goal = savingGoalRepository.findByIdAndUserIdForUpdate(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta de ahorro no encontrada."));
        savingGoalRepository.delete(goal);
    }

    @Transactional(readOnly = true)
    public List<ContributionResponse> getContributions(Long goalId) {
        Long userId = SecurityUtils.getCurrentUserId();
        savingGoalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta de ahorro no encontrada."));

        return contributionRepository.findAllBySavingGoalIdAndUserIdOrderByContributionDateDescIdDesc(goalId, userId)
                .stream()
                .map(this::toContributionResponse)
                .toList();
    }

    @Transactional
    public ContributionResponse addContribution(Long goalId, ContributionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        SavingGoal goal = savingGoalRepository.findByIdAndUserIdForUpdate(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta de ahorro no encontrada."));

        if (goal.getStatus() == GoalStatus.COMPLETED) {
            throw new BusinessRuleException("No puedes registrar aportes en una meta ya completada.");
        }
        if (goal.getStatus() == GoalStatus.CANCELLED) {
            throw new BusinessRuleException("No puedes registrar aportes en una meta cancelada.");
        }

        User user = userRepository.getReferenceById(userId);
        GoalContribution contribution = new GoalContribution();
        contribution.setSavingGoal(goal);
        contribution.setUser(user);
        contribution.setAmount(request.amount().setScale(2, RoundingMode.HALF_UP));
        contribution.setContributionDate(request.contributionDate());
        contribution.setNote(request.note() != null ? request.note().trim() : null);

        GoalContribution saved = contributionRepository.saveAndFlush(contribution);
        recalculateGoalAmount(goal);

        return toContributionResponse(saved);
    }

    @Transactional
    public void deleteContribution(Long goalId, Long contributionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        SavingGoal goal = savingGoalRepository.findByIdAndUserIdForUpdate(goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta de ahorro no encontrada."));

        GoalContribution contribution = contributionRepository.findByIdAndSavingGoalIdAndUserId(contributionId, goalId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Aporte no encontrado."));

        contributionRepository.delete(contribution);
        contributionRepository.flush();
        recalculateGoalAmount(goal);
    }

    private void recalculateGoalAmount(SavingGoal goal) {
        BigDecimal total = contributionRepository.sumBySavingGoalId(goal.getId())
                .setScale(2, RoundingMode.HALF_UP);
        goal.setCurrentAmount(total);
        refreshGoalStatus(goal);
        savingGoalRepository.save(goal);
    }

    private void refreshGoalStatus(SavingGoal goal) {
        if (goal.getStatus() == GoalStatus.CANCELLED) {
            return;
        }
        if (goal.getCurrentAmount().compareTo(goal.getTargetAmount()) >= 0) {
            goal.setStatus(GoalStatus.COMPLETED);
        } else {
            goal.setStatus(GoalStatus.IN_PROGRESS);
        }
    }

    private SavingGoalResponse toGoalResponse(SavingGoal goal) {
        BigDecimal current = goal.getCurrentAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal target = goal.getTargetAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal pct = target.compareTo(BigDecimal.ZERO) > 0
                ? current.multiply(HUNDRED).divide(target, 2, RoundingMode.HALF_UP).min(HUNDRED)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        return new SavingGoalResponse(
                goal.getId(),
                goal.getName(),
                target,
                current,
                pct,
                goal.getDeadline(),
                goal.getStatus()
        );
    }

    private ContributionResponse toContributionResponse(GoalContribution contribution) {
        return new ContributionResponse(
                contribution.getId(),
                contribution.getSavingGoal().getId(),
                contribution.getAmount(),
                contribution.getContributionDate(),
                contribution.getNote()
        );
    }
}

