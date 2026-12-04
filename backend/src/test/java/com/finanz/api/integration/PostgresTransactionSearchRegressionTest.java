package com.finanz.api.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.entity.Category;
import com.finanz.api.entity.enums.TransactionType;
import com.finanz.api.repository.CategoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Prueba de regresión contra PostgreSQL real (Flyway + Hibernate 6) para FIN-05-009:
 * verifica que el parámetro opcional search no provoque ERROR: function lower(bytea) does not exist.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("postgres-test")
@EnabledIfEnvironmentVariable(named = "PG_TEST_URL", matches = ".+")
class PostgresTransactionSearchRegressionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CategoryRepository categoryRepository;

    @Test
    void transactionSearchAndDashboard_shouldWorkOnRealPostgresWithNullEmptyAndMixedCaseSearch() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String tokenA = registerAndGetToken("PG User A " + suffix, "pg_a_" + suffix + "@finanz.app", "Password123!");
        String tokenB = registerAndGetToken("PG User B " + suffix, "pg_b_" + suffix + "@finanz.app", "Password123!");

        Category expenseCat = categoryRepository.findAllByUserIsNullOrderByTypeAscNameAsc()
                .stream()
                .filter(c -> c.getType() == TransactionType.EXPENSE)
                .findFirst()
                .orElseThrow();

        Category incomeCat = categoryRepository.findAllByUserIsNullOrderByTypeAscNameAsc()
                .stream()
                .filter(c -> c.getType() == TransactionType.INCOME)
                .findFirst()
                .orElseThrow();

        // Create records for User A
        createTx(tokenA, incomeCat.getId(), "INCOME", 3000000, "Salario Mensual", "2026-12-01");
        createTx(tokenA, expenseCat.getId(), "EXPENSE", 750000, "Mercado Semanal", "2026-12-03");

        // Create isolated record for User B with similar description
        createTx(tokenB, expenseCat.getId(), "EXPENSE", 99000, "Mercado Privado B", "2026-12-03");

        // 1. search = null (omitted) -> previously threw lower(bytea) in PostgreSQL
        mockMvc.perform(get("/api/transactions")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        // 2. search = "" (empty)
        mockMvc.perform(get("/api/transactions?search=")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        // 3. search by existing text (exact case)
        mockMvc.perform(get("/api/transactions?search=Mercado")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].description").value("Mercado Semanal"));

        // 4. search case-insensitive
        mockMvc.perform(get("/api/transactions?search=mErCaDo")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        // 5. search with no matches
        mockMvc.perform(get("/api/transactions?search=InexistenteXYZ")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        // 6. Combined search + type + categoryId + pagination
        mockMvc.perform(get("/api/transactions")
                        .param("type", "EXPENSE")
                        .param("categoryId", String.valueOf(expenseCat.getId()))
                        .param("search", "mercado")
                        .param("page", "0")
                        .param("size", "1")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.size").value(1));

        // 7. User isolation: User B only sees their own 1 record
        mockMvc.perform(get("/api/transactions?search=Mercado")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].description").value("Mercado Privado B"));

        // 8. Dashboard summary without search parameter
        mockMvc.perform(get("/api/dashboard/summary?month=12&year=2026")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalBalance").value(2250000.0))
                .andExpect(jsonPath("$.recentTransactions.length()").value(2));
    }

    private void createTx(String token, Long categoryId, String type, int amount, String desc, String date) throws Exception {
        String body = String.format(
                "{\"categoryId\":%d,\"type\":\"%s\",\"amount\":%d,\"description\":\"%s\",\"transactionDate\":\"%s\"}",
                categoryId, type, amount, desc, date
        );
        mockMvc.perform(post("/api/transactions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }

    private String registerAndGetToken(String name, String email, String password) throws Exception {
        String payload = String.format("{\"fullName\":\"%s\",\"email\":\"%s\",\"password\":\"%s\"}", name, email, password);
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }
}

