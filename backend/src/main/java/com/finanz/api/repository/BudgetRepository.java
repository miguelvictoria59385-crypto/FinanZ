package com.finanz.api.repository;

import com.finanz.api.entity.Budget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BudgetRepository extends JpaRepository<Budget, Long> {

    @Query("""
            SELECT b FROM Budget b
            LEFT JOIN FETCH b.category c
            WHERE b.user.id = :userId
              AND b.month = :month
              AND b.year = :year
            ORDER BY CASE WHEN c IS NULL THEN 0 ELSE 1 END, c.name ASC
            """)
    List<Budget> findByUserAndMonthAndYear(
            @Param("userId") Long userId,
            @Param("month") Integer month,
            @Param("year") Integer year
    );

    Optional<Budget> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndCategoryIsNullAndMonthAndYear(Long userId, Integer month, Integer year);

    boolean existsByUserIdAndCategoryIdAndMonthAndYear(Long userId, Long categoryId, Integer month, Integer year);

    boolean existsByCategoryId(Long categoryId);
}

