package com.finanz.api.repository;

import com.finanz.api.entity.GoalContribution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface GoalContributionRepository extends JpaRepository<GoalContribution, Long> {

    List<GoalContribution> findAllBySavingGoalIdAndUserIdOrderByContributionDateDescIdDesc(Long savingGoalId, Long userId);

    Optional<GoalContribution> findByIdAndSavingGoalIdAndUserId(Long id, Long savingGoalId, Long userId);

    @Query("SELECT COALESCE(SUM(c.amount), 0) FROM GoalContribution c WHERE c.savingGoal.id = :goalId")
    BigDecimal sumBySavingGoalId(@Param("goalId") Long goalId);
}

