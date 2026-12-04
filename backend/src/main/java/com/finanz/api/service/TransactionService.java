package com.finanz.api.service;

import com.finanz.api.dto.transaction.PageResponse;
import com.finanz.api.dto.transaction.TransactionRequest;
import com.finanz.api.dto.transaction.TransactionResponse;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.Transaction;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.exception.BusinessRuleException;
import com.finanz.api.exception.ResourceNotFoundException;
import com.finanz.api.mapper.FinanzMapper;
import com.finanz.api.repository.CategoryRepository;
import com.finanz.api.repository.TransactionRepository;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.SecurityUtils;
import com.finanz.api.util.MoneyUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Service
public class TransactionService {

    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final FinanzMapper mapper;

    public TransactionService(
            TransactionRepository transactionRepository,
            CategoryRepository categoryRepository,
            UserRepository userRepository,
            FinanzMapper mapper
    ) {
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public PageResponse<TransactionResponse> getTransactions(
            TransactionType type,
            Long categoryId,
            LocalDate startDate,
            LocalDate endDate,
            String search,
            int page,
            int size
    ) {
        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new BusinessRuleException("La fecha inicial no puede ser posterior a la fecha final.");
        }

        Long userId = SecurityUtils.getCurrentUserId();
        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Order.desc("transactionDate"), Sort.Order.desc("id"))
        );

        String searchPattern = (search != null && !search.isBlank())
                ? "%" + search.trim().toLowerCase() + "%"
                : "";

        Page<Transaction> result = transactionRepository.findFilteredByUser(
                userId, type, categoryId, startDate, endDate, searchPattern, pageable
        );

        return new PageResponse<>(
                result.getContent().stream().map(mapper::toTransactionResponse).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public TransactionResponse getById(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        Transaction transaction = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transacción no encontrada."));
        return mapper.toTransactionResponse(transaction);
    }

    @Transactional
    public TransactionResponse create(TransactionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        Category category = resolveAccessibleCategory(request.categoryId(), userId, request.type());
        User user = userRepository.getReferenceById(userId);

        Transaction transaction = new Transaction();
        transaction.setUser(user);
        transaction.setCategory(category);
        transaction.setType(request.type());
        transaction.setAmount(MoneyUtils.normalize(request.amount()));
        transaction.setDescription(request.description() != null ? request.description().trim() : null);
        transaction.setTransactionDate(request.transactionDate());

        return mapper.toTransactionResponse(transactionRepository.save(transaction));
    }

    @Transactional
    public TransactionResponse update(Long id, TransactionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        Transaction transaction = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transacción no encontrada."));

        Category category = resolveAccessibleCategory(request.categoryId(), userId, request.type());

        transaction.setCategory(category);
        transaction.setType(request.type());
        transaction.setAmount(MoneyUtils.normalize(request.amount()));
        transaction.setDescription(request.description() != null ? request.description().trim() : null);
        transaction.setTransactionDate(request.transactionDate());

        return mapper.toTransactionResponse(transactionRepository.save(transaction));
    }

    @Transactional
    public void delete(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        Transaction transaction = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transacción no encontrada."));
        transactionRepository.delete(transaction);
    }

    private Category resolveAccessibleCategory(Long categoryId, Long userId, TransactionType expectedType) {
        Category category = categoryRepository.findAccessibleById(categoryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada o no disponible."));
        if (category.getType() != expectedType) {
            throw new BusinessRuleException("El tipo de la transacción no coincide con el tipo de la categoría seleccionada.");
        }
        return category;
    }
}
