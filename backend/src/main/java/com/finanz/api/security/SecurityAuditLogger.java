package com.finanz.api.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

@Component
public class SecurityAuditLogger {

    private static final Logger AUDIT_LOG = LoggerFactory.getLogger("FINANZ_SECURITY_AUDIT");
    private static final String CORRELATION_KEY = "correlationId";

    public void logEvent(
            String eventType,
            String outcome,
            String clientIp,
            String path,
            Long userId,
            String subject,
            String jti,
            String detail
    ) {
        String correlationId = MDC.get(CORRELATION_KEY);
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString();
        }

        AUDIT_LOG.info(
                "ts={} event={} outcome={} correlationId={} ip={} path={} userId={} subject={} jti={} detail={}",
                Instant.now().toString(),
                sanitize(eventType, 64),
                sanitize(outcome, 32),
                sanitize(correlationId, 64),
                sanitize(clientIp, 64),
                sanitize(path, 128),
                userId != null ? userId : "-",
                maskSubject(subject),
                sanitizeJti(jti),
                sanitize(detail, 200)
        );
    }

    private String sanitizeJti(String jti) {
        if (jti == null || jti.isBlank()) {
            return "-";
        }
        String clean = sanitize(jti, 64);
        return clean.length() > 12 ? clean.substring(0, 12) + "..." : clean;
    }

    private String maskSubject(String subject) {
        if (subject == null || subject.isBlank()) {
            return "-";
        }
        String clean = sanitize(subject, 160);
        int atIndex = clean.indexOf('@');
        if (atIndex <= 1) {
            return "***";
        }
        return clean.charAt(0) + "***" + clean.substring(atIndex);
    }

    private String sanitize(String value, int maxLength) {
        if (value == null || value.isBlank()) {
            return "-";
        }
        String cleaned = value.replaceAll("[\\r\\n\\t\\p{Cntrl}]", "_").trim();
        if (cleaned.length() > maxLength) {
            return cleaned.substring(0, maxLength);
        }
        return cleaned;
    }
}

