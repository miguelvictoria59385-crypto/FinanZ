package com.finanz.api.mapper;

import com.finanz.api.dto.auth.UserProfileResponse;
import com.finanz.api.dto.category.CategoryResponse;
import com.finanz.api.dto.goal.ContributionResponse;
import com.finanz.api.dto.goal.SavingGoalResponse;
import com.finanz.api.dto.transaction.TransactionResponse;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.GoalContribution;
import com.finanz.api.entity.SavingGoal;
import com.finanz.api.entity.Transaction;
import com.finanz.api.entity.User;
import com.finanz.api.util.MoneyUtils;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
public class FinanzMapper {

    public UserProfileResponse toUserProfile(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getCurrency()
        );
    }

    public CategoryResponse toCategoryResponse(Category category) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getType(),
                category.getColor(),
                category.getIcon(),
                category.isDefault()
        );
    }

    public TransactionResponse toTransactionResponse(Transaction transaction) {
        return new TransactionResponse(
                transaction.getId(),
                transaction.getCategory().getId(),
                transaction.getCategory().getName(),
                transaction.getCategory().getColor(),
                transaction.getType(),
                MoneyUtils.normalize(transaction.getAmount()),
                transaction.getDescription(),
                transaction.getTransactionDate(),
                transaction.getCreatedAt()
        );
    }

    public SavingGoalResponse toSavingGoalResponse(SavingGoal goal) {
        BigDecimal current = MoneyUtils.normalize(goal.getCurrentAmount());
        BigDecimal target = MoneyUtils.normalize(goal.getTargetAmount());
        BigDecimal pct = MoneyUtils.percentage(current, target).min(MoneyUtils.HUNDRED);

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

    public ContributionResponse toContributionResponse(GoalContribution contribution) {
        return new ContributionResponse(
                contribution.getId(),
                contribution.getSavingGoal().getId(),
                MoneyUtils.normalize(contribution.getAmount()),
                contribution.getContributionDate(),
                contribution.getNote()
        );
    }
}

