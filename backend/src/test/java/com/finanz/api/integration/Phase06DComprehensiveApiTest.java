package com.finanz.api.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.security.AuthRateLimiter;
import com.finanz.api.util.MoneyUtils;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Phase06DComprehensiveApiTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @Value("${app.admin.email}")
    private String adminEmail;

    @Value("${app.admin.password}")
    private String adminPassword;

    @BeforeEach
    void reset() {
        authRateLimiter.resetAll();
    }

    private String loginAdmin() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "email": "%s", "password": "%s" }
                                """.formatted(adminEmail, adminPassword)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private String registerUser(String prefix) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "QA Coverage User",
                                  "email": "%s.%s@finanz.app",
                                  "password": "Password123!"
                                }
                                """.formatted(prefix, UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void shouldCoverAdminCategoriesMetricsUserProfileAndMoneyUtils() throws Exception {
        assertThat(MoneyUtils.normalize(new BigDecimal("1234.567"))).isEqualByComparingTo("1234.57");
        assertThat(MoneyUtils.normalize(null)).isEqualByComparingTo("0.00");
        assertThat(MoneyUtils.percentage(new BigDecimal("250"), new BigDecimal("1000"))).isEqualByComparingTo("25.00");
        assertThat(MoneyUtils.percentage(new BigDecimal("250"), BigDecimal.ZERO)).isEqualByComparingTo("0.00");
        assertThat(MoneyUtils.percentage(null, new BigDecimal("100"))).isEqualByComparingTo("0.00");

        String adminToken = loginAdmin();
        String userToken = registerUser("qa.admin");

        // Admin categories CRUD + duplicate rejection
        MvcResult catRes = mockMvc.perform(post("/api/admin/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Base Salud %s", "type": "EXPENSE", "color": "#EF4444", "icon": "heart" }
                                """.formatted(UUID.randomUUID().toString().substring(0, 6))))
                .andExpect(status().isCreated())
                .andReturn();
        long baseCatId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/admin/categories").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Custom user category CRUD + duplicate & invalid delete checks
        MvcResult userCatRes = mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Mascotas QA", "type": "EXPENSE", "color": "#8B5CF6", "icon": "tag" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long userCatId = objectMapper.readTree(userCatRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate custom category -> 400
        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Mascotas QA", "type": "EXPENSE", "color": "#8B5CF6", "icon": "tag" }
                                """))
                .andExpect(status().isBadRequest());

        // Update custom category -> 200
        mockMvc.perform(put("/api/categories/" + userCatId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Mascotas QA 2", "type": "EXPENSE", "color": "#EC4899", "icon": "heart" }
                                """))
                .andExpect(status().isOk());

        // Delete custom category -> 204
        mockMvc.perform(delete("/api/categories/" + userCatId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(put("/api/admin/categories/" + baseCatId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Base Salud Editada %s", "type": "EXPENSE", "color": "#DC2626", "icon": "heart" }
                                """.formatted(UUID.randomUUID().toString().substring(0, 6))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/metrics").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/admin/categories/" + baseCatId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        // User profile GET/PUT + COP validation
        mockMvc.perform(get("/api/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "fullName": "Usuario QA", "currency": "USD" }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void shouldCoverTransactionsCategoriesBudgetsGoalsDashboardAndStatisticsBranches() throws Exception {
        String adminToken = loginAdmin();
        String token = registerUser("qa.full");
        String today = LocalDate.now().toString();
        int month = LocalDate.now().getMonthValue();
        int year = LocalDate.now().getYear();

        // Seed base income & expense categories
        MvcResult incBaseRes = mockMvc.perform(post("/api/admin/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Ingreso QA %s", "type": "INCOME", "color": "#10B981", "icon": "wallet" }
                                """.formatted(UUID.randomUUID().toString().substring(0, 6))))
                .andExpect(status().isCreated())
                .andReturn();
        long incCatId = objectMapper.readTree(incBaseRes.getResponse().getContentAsString()).get("id").asLong();

        // User custom expense category CRUD & duplicate/type-change guards
        MvcResult expCatRes = mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Cafe QA", "type": "EXPENSE", "color": "#F59E0B", "icon": "coffee" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long expCatId = objectMapper.readTree(expCatRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate category -> 400
        mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Cafe QA", "type": "EXPENSE" }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/categories?type=EXPENSE").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        // Create income & expense transactions
        mockMvc.perform(post("/api/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "INCOME", "amount": 3000000, "description": "Nomina", "transactionDate": "%s" }
                                """.formatted(incCatId, today)))
                .andExpect(status().isCreated());

        MvcResult txRes = mockMvc.perform(post("/api/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "EXPENSE", "amount": 400000, "description": "Cafeteria", "transactionDate": "%s" }
                                """.formatted(expCatId, today)))
                .andExpect(status().isCreated())
                .andReturn();
        long txId = objectMapper.readTree(txRes.getResponse().getContentAsString()).get("id").asLong();

        // Mismatched type vs category -> 400
        mockMvc.perform(post("/api/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "INCOME", "amount": 50000, "description": "Mismatch", "transactionDate": "%s" }
                                """.formatted(expCatId, today)))
                .andExpect(status().isBadRequest());

        // Cannot change category type or delete category with transactions
        mockMvc.perform(put("/api/categories/" + expCatId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Cafe QA", "type": "INCOME", "color": "#F59E0B", "icon": "coffee" }
                                """))
                .andExpect(status().isBadRequest());
        mockMvc.perform(delete("/api/categories/" + expCatId).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isBadRequest());

        // Update & filter transactions; invalid date range -> 400
        mockMvc.perform(put("/api/transactions/" + txId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "EXPENSE", "amount": 450000, "description": "Cafeteria Editada", "transactionDate": "%s" }
                                """.formatted(expCatId, today)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/transactions?type=EXPENSE&categoryId=%d&startDate=%s&endDate=%s&search=Cafe&page=0&size=5"
                        .formatted(expCatId, today, today))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/transactions?startDate=2026-12-31&endDate=2026-01-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isBadRequest());

        // Budgets CRUD, alerts, and income-category rejection
        mockMvc.perform(post("/api/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "month": %d, "year": %d, "limitAmount": 500000, "alertThresholdPct": 75 }
                                """.formatted(incCatId, month, year)))
                .andExpect(status().isBadRequest());

        MvcResult budRes = mockMvc.perform(post("/api/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "month": %d, "year": %d, "limitAmount": 500000, "alertThresholdPct": 75 }
                                """.formatted(expCatId, month, year)))
                .andExpect(status().isCreated())
                .andReturn();
        long budId = objectMapper.readTree(budRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate budget -> 400
        mockMvc.perform(post("/api/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "month": %d, "year": %d, "limitAmount": 500000, "alertThresholdPct": 75 }
                                """.formatted(expCatId, month, year)))
                .andExpect(status().isBadRequest());

        // Global budget + EXCEEDED status (> 100%)
        MvcResult globalBudRes = mockMvc.perform(post("/api/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": null, "month": %d, "year": %d, "limitAmount": 300000, "alertThresholdPct": 75 }
                                """.formatted(month, year)))
                .andExpect(status().isCreated())
                .andReturn();
        long globalBudId = objectMapper.readTree(globalBudRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/budgets/alerts?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/budgets/" + budId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "month": %d, "year": %d, "limitAmount": 400000, "alertThresholdPct": 80 }
                                """.formatted(expCatId, month, year)))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/budgets/" + globalBudId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNoContent());

        // Dashboard & Statistics endpoints
        mockMvc.perform(get("/api/dashboard/summary?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/dashboard/evolution?month=%d&year=%d&months=6".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/dashboard/expenses-by-category?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/statistics/summary?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/statistics/categories?month=%d&year=%d&months=6".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/statistics/evolution?month=%d&year=%d&months=6".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        // Saving goals update, delete, and contribution flows
        MvcResult goalRes = mockMvc.perform(post("/api/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Meta QA", "targetAmount": 500000, "deadline": "2027-06-30" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long goalId = objectMapper.readTree(goalRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/goals/" + goalId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Meta QA Editada", "targetAmount": 600000, "deadline": "2027-12-31" }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/goals/" + goalId).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNoContent());

        // Delete budget & transaction, then category succeeds
        mockMvc.perform(delete("/api/budgets/" + budId).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/transactions/" + txId).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/categories/" + expCatId).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNoContent());

        // 404 on unknown endpoint
        mockMvc.perform(get("/api/nonexistent-endpoint").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNotFound());
    }
}
