package com.nhkhanh.backend;

import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.repository.UserRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "CORS_ALLOWED_ORIGINS=http://localhost:3000")
@AutoConfigureMockMvc
@Transactional
class AuthApiTests {
    private static final String AUTH = "/api/v1/auth";
    private static final String MODELS = "/api/v1/car-models";
    private static final String FEATURES = "/api/v1/features";
    private static final String PASSWORD = "GoRide-Test-2026!";

    @Autowired private MockMvc mvc;
    @Autowired private UserRepository users;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JsonMapper jsonMapper;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private EntityManager entityManager;
    @Value("${app.jwt.secret}") private String jwtSecret;

    @Test
    void registersWithBcryptAndAuthenticatesWithJwt() throws Exception {
        String email = newEmail();
        register("  " + email.toUpperCase(Locale.ROOT) + " ", "RENTER")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.role").value("RENTER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        User user = users.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(user.getPasswordHash()).isNotEqualTo(PASSWORD);
        assertThat(passwordEncoder.matches(PASSWORD, user.getPasswordHash())).isTrue();

        String token = login(email);
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.role").value("RENTER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void rejectsPublicAdminRegistrationAndDuplicateEmail() throws Exception {
        String email = newEmail();
        register(email, "ADMIN").andExpect(status().isBadRequest());
        register(email, "STAFF").andExpect(status().isBadRequest());
        register(email, "HOST").andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("HOST"));
        register(email.toUpperCase(Locale.ROOT), "RENTER").andExpect(status().isConflict());
    }

    @Test
    void rejectsDuplicatePhoneAndDefaultsToRenter() throws Exception {
        String phone = UUID.randomUUID().toString().substring(0, 8);
        register(Map.of("email", newEmail(), "password", PASSWORD, "fullName", "Auth Test", "phone", phone))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("RENTER"));
        register(Map.of("email", newEmail(), "password", PASSWORD, "fullName", "Auth Test", "phone", phone))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsMissingInvalidAndExpiredCredentials() throws Exception {
        User user = createUser(UserRole.RENTER);
        mvc.perform(post(AUTH + "/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("email", user.getEmail(), "password", "wrong-password"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        mvc.perform(get(AUTH + "/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("WWW-Authenticate", "Bearer"));
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer invalid-token"))
                .andExpect(status().isUnauthorized());

        String expiredToken = Jwts.builder()
                .subject(user.getId().toString())
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(Base64.getDecoder().decode(jwtSecret)))
                .compact();
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void suspensionInvalidatesAnAlreadyIssuedToken() throws Exception {
        User user = createUser(UserRole.RENTER);
        String token = login(user.getEmail());
        jdbc.update("UPDATE users SET status = 'SUSPENDED' WHERE id = ?", user.getId());
        entityManager.clear();

        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        loginRequest(user.getEmail()).andExpect(status().isUnauthorized());
    }

    @Test
    void catalogReadsArePublicAndOnlyAdminsCanWrite() throws Exception {
        String renterToken = login(createUser(UserRole.RENTER).getEmail());
        String staffToken = login(createUser(UserRole.STAFF).getEmail());
        String adminToken = login(createUser(UserRole.ADMIN).getEmail());
        String modelName = "Auth Test " + UUID.randomUUID();
        byte[] model = jsonMapper.writeValueAsBytes(Map.of(
                "brandName", "GoRide", "modelName", modelName, "bodyType", "SEDAN",
                "seats", 5, "transmission", "AUTO", "fuelType", "GASOLINE"));

        mvc.perform(get(MODELS)).andExpect(status().isOk());
        mvc.perform(get(FEATURES)).andExpect(status().isOk());

        mvc.perform(post(MODELS).contentType(MediaType.APPLICATION_JSON).content(model))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(MODELS).header("Authorization", "Bearer " + renterToken)
                        .contentType(MediaType.APPLICATION_JSON).content(model))
                .andExpect(status().isForbidden());
        mvc.perform(post(MODELS).header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON).content(model))
                .andExpect(status().isForbidden());
        var createdModel = mvc.perform(post(MODELS).header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(model))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.modelName").value(modelName))
                .andReturn().getResponse();
        String modelPath = MODELS + "/" + jsonMapper.readTree(createdModel.getContentAsByteArray()).get("id").asLong();
        mvc.perform(put(modelPath).header("Authorization", "Bearer " + renterToken)
                        .contentType(MediaType.APPLICATION_JSON).content(model))
                .andExpect(status().isForbidden());
        mvc.perform(put(modelPath).header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(model))
                .andExpect(status().isOk());
        mvc.perform(delete(modelPath).header("Authorization", "Bearer " + renterToken))
                .andExpect(status().isForbidden());
        mvc.perform(delete(modelPath).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        byte[] feature = jsonMapper.writeValueAsBytes(Map.of("code", "AUTH_TEST_" + UUID.randomUUID(), "name", "Auth Test"));
        mvc.perform(post(FEATURES).header("Authorization", "Bearer " + renterToken)
                        .contentType(MediaType.APPLICATION_JSON).content(feature))
                .andExpect(status().isForbidden());
        mvc.perform(post(FEATURES).header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(feature))
                .andExpect(status().isCreated());
    }

    @Test
    void allowsCorsPreflightForTheLocalFrontend() throws Exception {
        mvc.perform(options(MODELS)
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"));
    }

    private ResultActions register(String email, String role) throws Exception {
        return register(Map.of("email", email, "password", PASSWORD, "fullName", "Auth Test", "role", role));
    }

    private ResultActions register(Map<String, String> body) throws Exception {
        return mvc.perform(post(AUTH + "/register").contentType(MediaType.APPLICATION_JSON)
                .content(jsonMapper.writeValueAsBytes(body)));
    }

    private ResultActions loginRequest(String email) throws Exception {
        return mvc.perform(post(AUTH + "/login").contentType(MediaType.APPLICATION_JSON)
                .content(jsonMapper.writeValueAsBytes(Map.of("email", email, "password", PASSWORD))));
    }

    private String login(String email) throws Exception {
        var response = loginRequest(email).andExpect(status().isOk()).andReturn().getResponse();
        return jsonMapper.readTree(response.getContentAsByteArray()).get("accessToken").asString();
    }

    private User createUser(UserRole role) {
        return users.saveAndFlush(new User(newEmail(), passwordEncoder.encode(PASSWORD), null, "Auth Test", role));
    }

    private String newEmail() {
        return "auth-test-" + UUID.randomUUID() + "@example.com";
    }
}

