package com.finanz.api.repository;

import com.finanz.api.entity.Category;
import com.finanz.api.entity.enums.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    @Query("""
            SELECT c FROM Category c
            WHERE (c.user IS NULL OR c.user.id = :userId)
              AND (:type IS NULL OR c.type = :type)
            ORDER BY c.isDefault DESC, c.name ASC
            """)
    List<Category> findAllAvailableForUser(@Param("userId") Long userId, @Param("type") TransactionType type);

    @Query("""
            SELECT c FROM Category c
            WHERE c.id = :categoryId
              AND (c.user IS NULL OR c.user.id = :userId)
            """)
    Optional<Category> findAccessibleById(@Param("categoryId") Long categoryId, @Param("userId") Long userId);

    Optional<Category> findByIdAndUserId(Long id, Long userId);

    Optional<Category> findByIdAndUserIsNull(Long id);

    List<Category> findAllByUserIsNullOrderByTypeAscNameAsc();

    boolean existsByUserIdAndNameIgnoreCaseAndType(Long userId, String name, TransactionType type);

    boolean existsByUserIsNullAndNameIgnoreCaseAndType(String name, TransactionType type);

    long countByUserIsNull();
}

