package com.finanz.api.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.entity.User;
import com.finanz.api.entity.enums.Role;
import com.finanz.api.repository.UserRepository;
import com.finanz.api.security.AuthRateLimiter;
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

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthorizationAclIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @Value("${app.admin.email}")
    private String adminEmail;

    @Value("${app.admin.password}")
    private String adminPassword;

    @BeforeEach
    void resetLimiter() {
        authRateLimiter.resetAll();
    }

    private String registerUserAndGetToken(String email) throws Exception {
        // Includes mass-assignment fields (role/userId/active) to verify ACL-014 & ACL-016
        String body = """
                {
                  "fullName": "ACL Test User",
                  "email": "%s",
                  "password": "Password123!",
                  "role": "ADMIN",
                  "userId": 1,
                  "active": false
                }
                """.formatted(email);
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        assertThat(json.get("user").get("role").asText()).isEqualTo("USER");
        assertThat(json.get("user").has("passwordHash")).isFalse();
        assertThat(json.get("user").has("password")).isFalse();
        return json.get("token").asText();
    }

    @Test
    void shouldEnforceAllAclIdorBolaRbacAndMassAssignmentControls() throws Exception {
        // ACL-001: Anonymous rejected
        mockMvc.perform(get("/api/transactions")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/goals")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/metrics")).andExpect(status().isUnauthorized());

        String tokenA = registerUserAndGetToken("acl.a." + UUID.randomUUID() + "@finanz.app");
        String tokenB = registerUserAndGetToken("acl.b." + UUID.randomUUID() + "@finanz.app");

        // Admin login
        String adminLoginBody = """
                { "email": "%s", "password": "%s" }
                """.formatted(adminEmail, adminPassword);
        MvcResult adminRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(adminLoginBody))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminRes.getResponse().getContentAsString()).get("token").asText();

        // ACL-013: USER blocked from /api/admin/**, ADMIN allowed; ADMIN blocked from USER financial endpoints
        mockMvc.perform(get("/api/admin/metrics").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/metrics").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/transactions").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // ACL-015: Profile update cannot escalate role
        mockMvc.perform(put("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "fullName": "ACL A Updated", "currency": "COP", "role": "ADMIN" }
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/metrics").header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isForbidden());

        // Categories: create base category as ADMIN, then test USER cannot delete it
        MvcResult baseCatRes = mockMvc.perform(post("/api/admin/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Base Alimentacion", "type": "EXPENSE", "color": "#F59E0B", "icon": "utensils" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Long baseExpenseCatId = objectMapper.readTree(baseCatRes.getResponse().getContentAsString()).get("id").asLong();

        // ACL-008: USER cannot update or delete base category
        mockMvc.perform(delete("/api/categories/" + baseExpenseCatId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        // ACL-007: Private category isolated from User B
        MvcResult privCatRes = mockMvc.perform(post("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Privada A", "type": "EXPENSE", "color": "#10B981", "icon": "tag" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long privCatIdA = objectMapper.readTree(privCatRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/categories/" + privCatIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // ACL-006: User B cannot create transaction or budget using User A's private category
        String today = LocalDate.now().toString();
        mockMvc.perform(post("/api/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "EXPENSE", "amount": 50000, "description": "IDOR Cat", "transactionDate": "%s" }
                                """.formatted(privCatIdA, today)))
                .andExpect(status().isNotFound());

        int month = LocalDate.now().getMonthValue();
        int year = LocalDate.now().getYear();
        mockMvc.perform(post("/api/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "month": %d, "year": %d, "limitAmount": 300000, "alertThresholdPct": 80 }
                                """.formatted(privCatIdA, month, year)))
                .andExpect(status().isNotFound());

        // ACL-002..005, ACL-017: Transaction isolation
        MvcResult txRes = mockMvc.perform(post("/api/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "EXPENSE", "amount": 120000, "description": "SecretoA", "transactionDate": "%s", "userId": 999 }
                                """.formatted(privCatIdA, today)))
                .andExpect(status().isCreated())
                .andReturn();
        long txIdA = objectMapper.readTree(txRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/transactions/" + txIdA).header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/transactions/" + txIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "type": "EXPENSE", "amount": 1000, "description": "Hack", "transactionDate": "%s" }
                                """.formatted(baseExpenseCatId, today)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/transactions/" + txIdA).header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        MvcResult searchB = mockMvc.perform(get("/api/transactions?search=SecretoA")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(searchB.getResponse().getContentAsString()).get("totalElements").asInt()).isZero();

        // ACL-009: Budget isolation
        MvcResult budRes = mockMvc.perform(post("/api/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "categoryId": %d, "month": %d, "year": %d, "limitAmount": 500000, "alertThresholdPct": 80 }
                                """.formatted(privCatIdA, month, year)))
                .andExpect(status().isCreated())
                .andReturn();
        long budgetIdA = objectMapper.readTree(budRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/budgets/" + budgetIdA).header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // ACL-010..012: Goal + contribution + mismatched nested IDs
        MvcResult goalARes = mockMvc.perform(post("/api/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Meta A", "targetAmount": 1000000, "deadline": "2027-06-30" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long goalIdA = objectMapper.readTree(goalARes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult goalBRes = mockMvc.perform(post("/api/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "name": "Meta B", "targetAmount": 1000000, "deadline": "2027-06-30" }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long goalIdB = objectMapper.readTree(goalBRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult contribARes = mockMvc.perform(post("/api/goals/" + goalIdA + "/contributions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 200000, "contributionDate": "%s", "note": "Aporte A" }
                                """.formatted(today)))
                .andExpect(status().isCreated())
                .andReturn();
        long contribIdA = objectMapper.readTree(contribARes.getResponse().getContentAsString()).get("id").asLong();

        // Mismatched nested IDs (goalIdB with contribIdA) rejected with 404
        mockMvc.perform(delete("/api/goals/" + goalIdB + "/contributions/" + contribIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/goals/" + goalIdB + "/contributions/" + contribIdA)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        // ACL-018, ACL-019: Dashboard & Statistics isolated for User B
        MvcResult dashB = mockMvc.perform(get("/api/dashboard/summary?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(dashB.getResponse().getContentAsString()).get("monthlyExpense").decimalValue())
                .isZero();

        MvcResult statsB = mockMvc.perform(get("/api/statistics/summary?month=%d&year=%d".formatted(month, year))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(objectMapper.readTree(statsB.getResponse().getContentAsString()).get("totalSavedInGoals").decimalValue())
                .isZero();

        // ACL-020: Changing role/active in DB immediately affects active JWT session
        String tempEmail = "acl.rolechange." + UUID.randomUUID() + "@finanz.app";
        String tempToken = registerUserAndGetToken(tempEmail);
        User tempUser = userRepository.findByEmailIgnoreCase(tempEmail).orElseThrow();
        tempUser.setRole(Role.ADMIN);
        userRepository.save(tempUser);

        mockMvc.perform(get("/api/transactions").header(HttpHeaders.AUTHORIZATION, "Bearer " + tempToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/metrics").header(HttpHeaders.AUTHORIZATION, "Bearer " + tempToken))
                .andExpect(status().isOk());
    }
}

