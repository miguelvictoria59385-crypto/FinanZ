package com.finanz.api.service;

import com.finanz.api.entity.RevokedToken;
import com.finanz.api.exception.RevocationStoreUnavailableException;
import com.finanz.api.repository.RevokedTokenRepository;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class TokenRevocationService {

    private final RevokedTokenRepository revokedTokenRepository;

    public TokenRevocationService(RevokedTokenRepository revokedTokenRepository) {
        this.revokedTokenRepository = revokedTokenRepository;
    }

    @Transactional
    public void revokeToken(String jti, Long userId, Instant expiresAt, String reason) {
        if (jti == null || jti.isBlank() || userId == null || expiresAt == null) {
            throw new IllegalArgumentException("Datos de revocación inválidos.");
        }
        try {
            if (revokedTokenRepository.existsByTokenJti(jti)) {
                return;
            }
            RevokedToken revoked = new RevokedToken();
            revoked.setTokenJti(jti);
            revoked.setUserId(userId);
            revoked.setExpiresAt(expiresAt);
            revoked.setRevokedAt(Instant.now());
            revoked.setReason(reason != null && !reason.isBlank() ? reason : "LOGOUT");
            revokedTokenRepository.save(revoked);
        } catch (DataIntegrityViolationException ex) {
            // Idempotent under concurrent logout for the same jti
            if (!revokedTokenRepository.existsByTokenJti(jti)) {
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

