package com.finanz.api.service;

import com.finanz.api.entity.RevokedToken;
import com.finanz.api.exception.RevocationStoreUnavailableException;
import com.finanz.api.repository.RevokedTokenRepository;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;

@Service
public class TokenRevocationService {

    private final RevokedTokenRepository revokedTokenRepository;
    private final TransactionTemplate writeTxTemplate;

    public TokenRevocationService(
            RevokedTokenRepository revokedTokenRepository,
            PlatformTransactionManager transactionManager
    ) {
        this.revokedTokenRepository = revokedTokenRepository;
        this.writeTxTemplate = new TransactionTemplate(transactionManager);
        this.writeTxTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public void revokeToken(String jti, Long userId, Instant expiresAt, String reason) {
        if (jti == null || jti.isBlank() || userId == null || expiresAt == null) {
            throw new IllegalArgumentException("Datos de revocación inválidos.");
        }
        try {
            if (revokedTokenRepository.existsByTokenJti(jti)) {
                return;
            }
            writeTxTemplate.executeWithoutResult(status -> {
                RevokedToken revoked = new RevokedToken();
                revoked.setTokenJti(jti);
                revoked.setUserId(userId);
                revoked.setExpiresAt(expiresAt);
                revoked.setRevokedAt(Instant.now());
                revoked.setReason(reason != null && !reason.isBlank() ? reason : "LOGOUT");
                revokedTokenRepository.saveAndFlush(revoked);
            });
        } catch (DataIntegrityViolationException ex) {
            // Concurrent logout already persisted the same jti; verify cleanly outside the aborted transaction
            if (!isTokenRevoked(jti)) {
                throw new RevocationStoreUnavailableException("No se pudo confirmar la revocación del token.", ex);
            }
        } catch (DataAccessException ex) {
            throw new RevocationStoreUnavailableException("Almacén de revocación no disponible.", ex);
        }
    }

    @Transactional(readOnly = true)
    public boolean isTokenRevoked(String jti) {
        if (jti == null || jti.isBlank()) {
            return true;
        }
        try {
            return revokedTokenRepository.existsByTokenJti(jti);
        } catch (DataAccessException ex) {
            throw new RevocationStoreUnavailableException("Almacén de revocación no disponible.", ex);
        }
    }

    @Scheduled(fixedDelayString = "${app.security.revocation-cleanup-ms:900000}")
    @Transactional
    public int purgeExpiredRevocations() {
        return revokedTokenRepository.deleteExpiredBefore(Instant.now());
    }
}
