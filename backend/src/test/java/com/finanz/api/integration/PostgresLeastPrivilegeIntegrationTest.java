package com.finanz.api.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.finanz.api.security.AuthRateLimiter;
import com.finanz.api.security.JwtService;
import com.finanz.api.service.TokenRevocationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("postgres-test")
@EnabledIfEnvironmentVariable(named = "PG_LEAST_PRIV_TEST", matches = "true")
class PostgresLeastPrivilegeIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TokenRevocationService tokenRevocationService;

    @Autowired
    private AuthRateLimiter authRateLimiter;

    @BeforeEach
    void resetRateLimiter() {
        authRateLimiter.resetAll();
    }

    @Test
    void shouldVerifyLeastPrivilegeRoleAttributesAndDeniedDdlOperations() {
        // DB-PERM-001..006: runtime role attributes
        String currentUser = jdbcTemplate.queryForObject("SELECT current_user", String.class);
        assertThat(currentUser).isEqualTo("finanz_app");

        Map<String, Object> roleAttrs = jdbcTemplate.queryForMap(
                "SELECT rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls FROM pg_roles WHERE rolname = 'finanz_app'"
        );
        assertThat(roleAttrs.get("rolsuper")).isEqualTo(false);
        assertThat(roleAttrs.get("rolcreaterole")).isEqualTo(false);
        assertThat(roleAttrs.get("rolcreatedb")).isEqualTo(false);
        assertThat(roleAttrs.get("rolreplication")).isEqualTo(false);
        assertThat(roleAttrs.get("rolbypassrls")).isEqualTo(false);

        // DB-PERM-007: no privileged role memberships
        Integer privMemberships = jdbcTemplate.queryForObject(
                """
                SELECT count(*) FROM pg_auth_members m
                JOIN pg_roles r ON m.roleid = r.oid
                JOIN pg_roles u ON m.member = u.oid
                WHERE u.rolname = 'finanz_app'
                  AND (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolbypassrls)
                """,
                Integer.class
        );
        assertThat(privMemberships).isZero();

        // DB-PERM-009..013: DDL, role creation, privilege grant, and flyway history denied
        assertThatThrownBy(() -> jdbcTemplate.execute("CREATE TABLE synthetic_evil_table (id int)"))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbcTemplate.execute("ALTER TABLE users ADD COLUMN synthetic_col int"))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbcTemplate.execute("DROP TABLE revoked_tokens"))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbcTemplate.execute("CREATE ROLE synthetic_evil_role"))
                .isInstanceOf(DataAccessException.class);
        // GRANT without ownership/grant-option emits a PostgreSQL warning and grants 0 privileges
        jdbcTemplate.execute("GRANT ALL ON TABLE users TO PUBLIC");
        Integer publicGrants = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name = 'users' AND grantee = 'PUBLIC'",
                Integer.class
        );
        assertThat(publicGrants).isZero();
    }

    @Test
    void shouldAllowAuthorizedCrudSequencesRevocationAndPurgeAsLeastPrivilegeAppRole() throws Exception {
        // DB-PERM-008, 014, 018, 019, 020
        String email = "lp." + UUID.randomUUID() + "@finanz.app";
        String regBody = """
                {
                  "fullName": "Least Privilege User",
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

        mockMvc.perform(get("/api/categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized());

        int purged = tokenRevocationService.purgeExpiredRevocations();
        assertThat(purged).isGreaterThanOrEqualTo(0);
    }
}

