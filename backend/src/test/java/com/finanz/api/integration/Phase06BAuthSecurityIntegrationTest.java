package com.finanz.api.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.repository.RevokedTokenRepository;
import com.finanz.api.security.AuthRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Phase06BAuthSecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @SpyBean
    private RevokedTokenRepository revokedTokenRepository;

    @BeforeEach
    void setup() {
        authRateLimiter.resetAll();
        reset(revokedTokenRepository);
    }

    @Test
    void shouldRevokeTokenOnLogoutKeepOtherSessionActiveAndFailClosedOnStoreOutage() throws Exception {
        String email = "phase06b.multi@finanz.app";
        String regBody = """
                {
                  "fullName": "Usuario MultiSesion",
                  "email": "%s",
                  "password": "Password123!"
                }
                """.formatted(email);

        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenA = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("token").asText();

        String loginBody = """
                {
                  "email": "%s",
                  "password": "Password123!"
                }
                """.formatted(email);
        MvcResult loginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andReturn();
        String tokenB = objectMapper.readTree(loginRes.getResponse().getContentAsString()).get("token").asText();

        assertThat(tokenA).isNotEqualTo(tokenB);

        // Logout revokes tokenA
        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk());

        // tokenA is now rejected with 401
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isUnauthorized());

        // tokenB remains valid (multi-session independence)
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk());

        // Fail-Closed: if revocation store throws DataAccessException, return 503
        doThrow(new QueryTimeoutException("Simulated DB outage"))
                .when(revokedTokenRepository).existsByTokenJti(anyString());

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void shouldEnforceRateLimitingWith429AndRejectOver72BytePassword() throws Exception {
        // Password > 72 bytes rejected on register
        String longPass = "a".repeat(73);
        String badReg = """
                {
                  "fullName": "Long Password User",
                  "email": "longpass@finanz.app",
                  "password": "%s"
                }
                """.formatted(longPass);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badReg))
                .andExpect(status().isBadRequest());

        // 5 failed logins -> 6th returns 429 + Retry-After
        String badLogin = """
                {
                  "email": "ratelimit@finanz.app",
                  "password": "WrongPassword1!"
                }
                """;
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(badLogin))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badLogin))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }
}

