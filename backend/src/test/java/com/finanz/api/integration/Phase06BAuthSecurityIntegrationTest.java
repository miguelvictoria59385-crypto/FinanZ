package com.finanz.api.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.Role;
import com.finanz.api.repository.RevokedTokenRepository;
import com.finanz.api.security.AuthRateLimiter;
import com.finanz.api.security.CustomUserDetails;
import com.finanz.api.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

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
    private JwtService jwtService;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @SpyBean
    private RevokedTokenRepository revokedTokenRepository;

    @BeforeEach
    void setup() {
        authRateLimiter.resetAll();
        reset(revokedTokenRepository);
        SecurityContextHolder.clearContext();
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

        // Fail-Closed: if revocation store throws DataAccessException, return 503 without leaking details
        doThrow(new QueryTimeoutException("Simulated internal SQL timeout"))
                .when(revokedTokenRepository).existsByTokenJti(anyString());

        MvcResult failClosedRes = mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isServiceUnavailable())
                .andReturn();

        String body = failClosedRes.getResponse().getContentAsString();
        assertThat(body).doesNotContain("QueryTimeoutException");
        assertThat(body).doesNotContain("SQL");
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void shouldHandleConcurrentLogoutIdempotentlyAndRejectNonExistentSubjectToken() throws Exception {
        String email = "phase06b.concurrent@finanz.app";
        String regBody = """
                {
                  "fullName": "Usuario Concurrente",
                  "email": "%s",
                  "password": "Password123!"
                }
                """.formatted(email);

        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("token").asText();
        String jti = jwtService.extractJti(token);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(2);
        List<Integer> statuses = new CopyOnWriteArrayList<>();

        for (int i = 0; i < 2; i++) {
            pool.submit(() -> {
                try {
                    start.await();
                    int code = mockMvc.perform(post("/api/auth/logout")
                                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                            .andReturn()
                            .getResponse()
                            .getStatus();
                    statuses.add(code);
                } catch (Exception e) {
                    statuses.add(500);
                } finally {
                    done.countDown();
                }
            });
        }

        start.countDown();
        done.await();
        pool.shutdown();

        assertThat(statuses).hasSize(2);
        assertThat(statuses).doesNotContain(500);
        assertThat(statuses).allMatch(code -> code == 200 || code == 401);
        assertThat(revokedTokenRepository.findByTokenJti(jti)).isPresent();

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized());

        // Token signed with valid key for non-existent user must be rejected with 401
        User ghost = new User();
        ghost.setId(99999L);
        ghost.setFullName("Ghost User");
        ghost.setEmail("ghost.nonexistent@finanz.app");
        ghost.setPasswordHash("x");
        ghost.setRole(Role.USER);
        ghost.setCurrency("COP");
        ghost.setActive(true);
        String ghostToken = jwtService.generateToken(new CustomUserDetails(ghost));

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ghostToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void shouldEnforceRateLimitingWith429AndRejectOver72BytePassword() throws Exception {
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
