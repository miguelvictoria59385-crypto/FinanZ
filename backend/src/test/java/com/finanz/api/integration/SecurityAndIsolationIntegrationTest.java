package com.finanz.api.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.repository.CategoryRepository;
import com.finanz.api.security.AuthRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityAndIsolationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    private Long baseExpenseCategoryId;
    private Long baseIncomeCategoryId;

    @BeforeEach
    void ensureBaseCategories() {
        authRateLimiter.resetAll();
        baseExpenseCategoryId = categoryRepository.findAllByUserIsNullOrderByTypeAscNameAsc()
                .stream()
                .filter(c -> c.getType() == TransactionType.EXPENSE)
                .map(Category::getId)
                .findFirst()
                .orElseGet(() -> {
                    Category cat = new Category();
                    cat.setName("Alimentación Test");
                    cat.setType(TransactionType.EXPENSE);
                    cat.setDefault(true);
                    return categoryRepository.save(cat).getId();
                });

        baseIncomeCategoryId = categoryRepository.findAllByUserIsNullOrderByTypeAscNameAsc()
                .stream()
                .filter(c -> c.getType() == TransactionType.INCOME)
                .map(Category::getId)
                .findFirst()
                .orElseGet(() -> {
                    Category cat = new Category();
                    cat.setName("Beca Test");
                    cat.setType(TransactionType.INCOME);
                    cat.setDefault(true);
                    return categoryRepository.save(cat).getId();
                });
    }

    @Test
    void fullSecurityIsolationAndFinancialFlows_shouldWorkEndToEnd() throws Exception {
        String tokenA = registerAndGetToken("Usuario A", "usera@finanz.app", "Password123!");
        String tokenB = registerAndGetToken("Usuario B", "userb@finanz.app", "Password123!");
        String adminToken = loginAndGetToken("admin@finanz.app", "Admin12345!");

        // 1. Unauthenticated request is rejected
        mockMvc.perform(get("/api/transactions")).andExpect(status().isUnauthorized());

        // 2. Profile GET & PUT
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currency").value("COP"));

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Alex Rivera\",\"currency\":\"COP\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Alex Rivera"))
                .andExpect(jsonPath("$.currency").value("COP"));

        // 2b. DEC-05-001 COP-only monetary policy validation on register and profile update
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"User COP\",\"email\":\"cop_ok@finanz.app\",\"password\":\"Password123!\",\"currency\":\"COP\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.currency").value("COP"));

        for (String invalidCurrency : new String[]{"USD", "EUR", "XYZ"}) {
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(String.format("{\"fullName\":\"User Bad\",\"email\":\"bad_%s@finanz.app\",\"password\":\"Password123!\",\"currency\":\"%s\"}", invalidCurrency, invalidCurrency)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.validationErrors.currency").exists());

            mockMvc.perform(put("/api/users/me")
                            .header("Authorization", "Bearer " + tokenA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(String.format("{\"fullName\":\"Alex Rivera\",\"currency\":\"%s\"}", invalidCurrency)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.validationErrors.currency").exists());
        }

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Alex Rivera\",\"currency\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.currency").exists());

        // 3. Monetary validation (amount <= 0 rejected)
        String invalidTx = String.format("""
                {"categoryId":%d,"type":"EXPENSE","amount":0,"description":"Inválido","transactionDate":"2026-12-03"}
                """, baseExpenseCategoryId);
        mockMvc.perform(post("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidTx))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.amount").exists());

        // 4. User A creates income & expense
        String incomeBody = String.format("""
                {"categoryId":%d,"type":"INCOME","amount":2500000,"description":"Beca","transactionDate":"2026-12-01"}
                """, baseIncomeCategoryId);
        mockMvc.perform(post("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(incomeBody))
                .andExpect(status().isCreated());

        String expenseBody = String.format("""
                {"categoryId":%d,"type":"EXPENSE","amount":1250000,"description":"Mercado","transactionDate":"2026-12-03"}
                """, baseExpenseCategoryId);
        MvcResult createRes = mockMvc.perform(post("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(expenseBody))
                .andExpect(status().isCreated())
                .andReturn();
        Long txId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // 5. User B cannot read, update or delete User A's transaction
        mockMvc.perform(get("/api/transactions/" + txId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/transactions/" + txId)
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(expenseBody))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/transactions/" + txId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // 6. Budgets & duplicate prevention
        String budgetBody = String.format("""
                {"categoryId":%d,"month":12,"year":2026,"limitAmount":1500000,"alertThresholdPct":75}
                """, baseExpenseCategoryId);
        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(budgetBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.alertStatus").value("WARNING"));

        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(budgetBody))
                .andExpect(status().isBadRequest());

        // 7. Goals & contributions + User B isolation
        MvcResult goalRes = mockMvc.perform(post("/api/goals")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Laptop\",\"targetAmount\":2000000,\"deadline\":\"2027-03-15\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        Long goalId = objectMapper.readTree(goalRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/goals/" + goalId + "/contributions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":500000,\"contributionDate\":\"2026-12-03\",\"note\":\"Inicial\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/goals/" + goalId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // 8. Dashboard & Statistics + Search regression checks (null, empty, mixed-case, no-match, pagination)
        mockMvc.perform(get("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        mockMvc.perform(get("/api/transactions?search=")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        mockMvc.perform(get("/api/transactions?search=mErCaDo&type=EXPENSE&page=0&size=5")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(get("/api/transactions?search=SinResultadosXYZ")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get("/api/dashboard/summary?month=12&year=2026")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalBalance").value(1250000.0));

        mockMvc.perform(get("/api/statistics/evolution?month=12&year=2026")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        // 9. Role boundaries: USER cannot access ADMIN; ADMIN cannot access private USER endpoints
        mockMvc.perform(get("/api/admin/metrics")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/metrics")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").exists());

        mockMvc.perform(get("/api/transactions")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }

    private String registerAndGetToken(String name, String email, String password) throws Exception {
        String payload = String.format("""
                {"fullName":"%s","email":"%s","password":"%s"}
                """, name, email, password);

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        String payload = String.format("""
                {"email":"%s","password":"%s"}
                """, email, password);

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }
}
