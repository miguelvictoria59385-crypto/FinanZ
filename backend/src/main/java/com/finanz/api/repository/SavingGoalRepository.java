package com.finanz.api.repository;

import com.finanz.api.entity.SavingGoal;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface SavingGoalRepository extends JpaRepository<SavingGoal, Long> {

    List<SavingGoal> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<SavingGoal> findByIdAndUserId(Long id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT g FROM SavingGoal g WHERE g.id = :id AND g.user.id = :userId")
    Optional<SavingGoal> findByIdAndUserIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);

    @Query("SELECT COALESCE(SUM(g.currentAmount), 0) FROM SavingGoal g WHERE g.user.id = :userId")
    BigDecimal sumCurrentAmountByUserId(@Param("userId") Long userId);
}
