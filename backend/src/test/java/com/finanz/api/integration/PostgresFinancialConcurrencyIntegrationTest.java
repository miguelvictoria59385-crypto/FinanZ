package com.finanz.api.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.repository.GoalContributionRepository;
import com.finanz.api.security.AuthRateLimiter;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("postgres-test")
@EnabledIfEnvironmentVariable(named = "PG_TEST_URL", matches = ".+")
class PostgresFinancialConcurrencyIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private GoalContributionRepository contributionRepository;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @BeforeEach
    void resetRateLimiter() {
        authRateLimiter.resetAll();
    }

    private String registerAndGetToken() throws Exception {
        String email = "fincon." + UUID.randomUUID() + "@finanz.app";
        String body = """
                {
                  "fullName": "FinCon User",
                  "email": "%s",
                  "password": "Password123!"
                }
                """.formatted(email);
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void shouldPreserveExactGoalBalanceUnderConcurrentContributionsDeletionsAndUpdates() throws Exception {
        String token = registerAndGetToken();
        String today = LocalDate.now().toString();

        // FIN-CON-001: Meta inicial 1.000.000 COP, aporte inicial 200.000 COP
        MvcResult goalRes = mockMvc.perform(post("/api/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Meta Concurrencia", "targetAmount": 1000000, "deadline": "2027-12-31" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long goalId = objectMapper.readTree(goalRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/goals/" + goalId + "/contributions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 200000, "contributionDate": "%s", "note": "Inicial" }
                                """.formatted(today)))
                .andExpect(status().isCreated());

        // FIN-CON-002: Dos aportes concurrentes 100.000 + 150.000 -> total 450.000 (45%)
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(2);
        List<Integer> statuses = new CopyOnWriteArrayList<>();

        for (int amount : new int[]{100000, 150000}) {
            pool.submit(() -> {
                try {
                    start.await();
                    int code = mockMvc.perform(post("/api/goals/" + goalId + "/contributions")
                                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("""
                                            { "amount": %d, "contributionDate": "%s", "note": "Concurrente" }
                                            """.formatted(amount, today)))
                            .andReturn().getResponse().getStatus();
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

        assertThat(statuses).containsExactlyInAnyOrder(201, 201);

        // FIN-CON-007 & FIN-CON-015: Verificar API, BD y Dashboard consistentes
        MvcResult goalAfter = mockMvc.perform(get("/api/goals/" + goalId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode goalJson = objectMapper.readTree(goalAfter.getResponse().getContentAsString());
        assertThat(goalJson.get("currentAmount").decimalValue()).isEqualByComparingTo("450000.00");
        assertThat(goalJson.get("percentageCompleted").decimalValue()).isEqualByComparingTo("45.00");
        assertThat(contributionRepository.sumBySavingGoalId(goalId)).isEqualByComparingTo("450000.00");

        int month = LocalDate.now().getMonthValue();
        int year = LocalDate.now().getYear();
        MvcResult dashRes = mockMvc.perform(get("/api/dashboard/summary?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(dashRes.getResponse().getContentAsString()).get("totalSavedInGoals").decimalValue())
                .isEqualByComparingTo("450000.00");

        // FIN-CON-003 & FIN-CON-004: Alta y eliminación simultánea sin pérdida
        MvcResult listRes = mockMvc.perform(get("/api/goals/" + goalId + "/contributions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        long contribToDeleteId = objectMapper.readTree(listRes.getResponse().getContentAsString()).get(0).get("id").asLong();
        BigDecimal deletedAmount = objectMapper.readTree(listRes.getResponse().getContentAsString()).get(0).get("amount").decimalValue();

        ExecutorService pool2 = Executors.newFixedThreadPool(2);
        CountDownLatch start2 = new CountDownLatch(1);
        CountDownLatch done2 = new CountDownLatch(2);
        List<Integer> mixStatuses = new CopyOnWriteArrayList<>();

        pool2.submit(() -> {
            try {
                start2.await();
                int code = mockMvc.perform(delete("/api/goals/" + goalId + "/contributions/" + contribToDeleteId)
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                        .andReturn().getResponse().getStatus();
                mixStatuses.add(code);
            } catch (Exception e) {
                mixStatuses.add(500);
            } finally {
                done2.countDown();
            }
        });
        pool2.submit(() -> {
            try {
                start2.await();
                int code = mockMvc.perform(post("/api/goals/" + goalId + "/contributions")
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        { "amount": 50000, "contributionDate": "%s", "note": "Simultaneo" }
                                        """.formatted(today)))
                        .andReturn().getResponse().getStatus();
                mixStatuses.add(code);
            } catch (Exception e) {
                mixStatuses.add(500);
            } finally {
                done2.countDown();
            }
        });
        start2.countDown();
        done2.await();
        pool2.shutdown();

        assertThat(mixStatuses).doesNotContain(500).containsExactlyInAnyOrder(204, 201);
        BigDecimal expectedTotal = new BigDecimal("450000.00").subtract(deletedAmount).add(new BigDecimal("50000.00"));
        assertThat(contributionRepository.sumBySavingGoalId(goalId)).isEqualByComparingTo(expectedTotal);

        MvcResult goalFinal = mockMvc.perform(get("/api/goals/" + goalId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(goalFinal.getResponse().getContentAsString()).get("currentAmount").decimalValue())
                .isEqualByComparingTo(expectedTotal);
    }

    @Test
    void shouldControlConcurrentDuplicateBudgetsAndRejectCrossUserAccess() throws Exception {
        String tokenA = registerAndGetToken();
        String tokenB = registerAndGetToken();
        int month = LocalDate.now().getMonthValue();
        int year = LocalDate.now().getYear();

        // FIN-CON-008: Presupuesto global concurrente duplicado (1 creado, 1 rechazado sin 500)
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(2);
        List<Integer> statuses = new CopyOnWriteArrayList<>();

        for (int i = 0; i < 2; i++) {
            pool.submit(() -> {
                try {
                    start.await();
                    int code = mockMvc.perform(post("/api/budgets")
                                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("""
                                            { "categoryId": null, "month": %d, "year": %d, "limitAmount": 800000, "alertThresholdPct": 80 }
                                            """.formatted(month, year)))
                            .andReturn().getResponse().getStatus();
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

        assertThat(statuses).hasSize(2).doesNotContain(500);
        assertThat(statuses).contains(201);
        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
        assertThat(statuses.stream().filter(s -> s == 400 || s == 409).count()).isEqualTo(1);

        // FIN-CON-010: Usuario B no puede aportar a meta de A
        MvcResult goalRes = mockMvc.perform(post("/api/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Meta Privada", "targetAmount": 500000, "deadline": "2027-12-31" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long goalIdA = objectMapper.readTree(goalRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/goals/" + goalIdA + "/contributions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 50000, "contributionDate": "%s", "note": "Ajeno" }
                                """.formatted(LocalDate.now().toString())))
                .andExpect(status().isNotFound());
    }
}

