package com.finanz.api.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.entity.RevokedToken;
import com.finanz.api.repository.RevokedTokenRepository;
import com.finanz.api.security.AuthRateLimiter;
import com.finanz.api.security.JwtService;
import com.finanz.api.service.TokenRevocationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("postgres-test")
@EnabledIfEnvironmentVariable(named = "PG_TEST_URL", matches = ".+")
class PostgresTokenRevocationRegressionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private RevokedTokenRepository revokedTokenRepository;

    @Autowired
    private TokenRevocationService tokenRevocationService;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @BeforeEach
    void resetRateLimiter() {
        authRateLimiter.resetAll();
    }

    @Test
    void shouldPersistRevokedTokenInPostgresRejectReplayAndPurgeExpired() throws Exception {
        String email = "pg.revocation." + UUID.randomUUID() + "@finanz.app";
        String regBody = """
                {
                  "fullName": "Postgres Revocation User",
                  "email": "%s",
                  "password": "Password123!"
                }
                """.formatted(email);

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();

        String token = objectMapper.readTree(regResult.getResponse().getContentAsString()).get("token").asText();
        String jti = jwtService.extractJti(token);
        Long userId = jwtService.extractUserId(token);

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        assertThat(revokedTokenRepository.existsByTokenJti(jti)).isTrue();

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized());

        // Verify purgeExpiredRevocations removes expired rows without deleting active ones
        String expiredJti = UUID.randomUUID().toString();
        RevokedToken expired = new RevokedToken();
        expired.setTokenJti(expiredJti);
        expired.setUserId(userId);
        expired.setExpiresAt(Instant.now().minusSeconds(120));
        expired.setRevokedAt(Instant.now().minusSeconds(180));
        expired.setReason("TEST_EXPIRED");
        revokedTokenRepository.save(expired);

        int deleted = tokenRevocationService.purgeExpiredRevocations();
        assertThat(deleted).isGreaterThanOrEqualTo(1);
        assertThat(revokedTokenRepository.existsByTokenJti(expiredJti)).isFalse();
        assertThat(revokedTokenRepository.existsByTokenJti(jti)).isTrue();
    }
}

