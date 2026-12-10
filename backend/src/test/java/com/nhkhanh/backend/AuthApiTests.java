package com.nhkhanh.backend;

import com.nhkhanh.backend.entity.Account;
import com.nhkhanh.backend.entity.AuthProvider;
import com.nhkhanh.backend.entity.Role;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.repository.AccountRepository;
import com.nhkhanh.backend.repository.RoleRepository;
import com.nhkhanh.backend.repository.UserAuthProviderRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.security.GoogleTokenVerifier;
import com.nhkhanh.backend.security.GoogleUserInfo;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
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
    private static final AtomicInteger PHONE_SEQ = new AtomicInteger(10000000);

    @Autowired private MockMvc mvc;
    @Autowired private AccountRepository accounts;
    @Autowired private UserRepository users;
    @Autowired private RoleRepository roles;
    @Autowired private UserAuthProviderRepository authProviders;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JsonMapper jsonMapper;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private EntityManager entityManager;
    @Value("${app.jwt.secret}") private String jwtSecret;

    @MockitoBean
    private GoogleTokenVerifier googleTokenVerifier;

    @Test
    void registersWithPhoneAndBcryptAndAuthenticatesWithJwt() throws Exception {
        String phone = nextPhone();
        register(Map.of(
                "phone", " " + phone + " ",
                "fullName", " Nguyễn Văn A ",
                "password", PASSWORD,
                "confirmPassword", PASSWORD
        ))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.phone").value(phone))
                .andExpect(jsonPath("$.fullName").value("Nguyễn Văn A"))
                .andExpect(jsonPath("$.role").value("RENTER"))
                .andExpect(jsonPath("$.roles.length()").value(1))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        User user = users.findByPhoneWithAuthDetails(phone).orElseThrow();
        assertThat(user.getPasswordHash()).isNotEqualTo(PASSWORD);
        assertThat(passwordEncoder.matches(PASSWORD, user.getPasswordHash())).isTrue();

        String token = login(phone);
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phone").value(phone))
                .andExpect(jsonPath("$.role").value("RENTER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void rejectsPasswordMismatchPublicRoleSelectionAndDuplicatePhone() throws Exception {
        String phone = nextPhone();
        register(Map.of(
                "phone", phone,
                "fullName", "Auth Test",
                "password", PASSWORD,
                "confirmPassword", "DifferentPassword!"
        )).andExpect(status().isBadRequest());

        register(phone, "ADMIN").andExpect(status().isBadRequest());
        register(phone, "STAFF").andExpect(status().isBadRequest());
        register(phone, "HOST").andExpect(status().isBadRequest());
        register(phone, "RENTER").andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("RENTER"))
                .andExpect(jsonPath("$.roles.length()").value(1))
                .andExpect(jsonPath("$.roles[0]").value("RENTER"));
        register(phone, "RENTER").andExpect(status().isConflict());
    }

    @Test
    void renterEntersHostInformationAndUsesBothFeaturesWithTheSameSession() throws Exception {
        String path = "/api/v1/users/me/host-enrollment";
        User renter = createUser(UserRole.RENTER);
        String token = "Bearer " + login(renter.getPhone());
        String admin = "Bearer " + adminLogin(createUser(UserRole.ADMIN).getPhone());
        String otherPhone = createUser(UserRole.RENTER).getPhone();
        String vehicles = "/api/v1/host/vehicles";
        byte[] profile = jsonMapper.writeValueAsBytes(Map.of(
                "fullName", "New host", "phone", renter.getPhone(), "deliveryAddress", "18 Nguyen Trai"));

        mvc.perform(get(vehicles).header("Authorization", token)).andExpect(status().isForbidden());
        mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(path).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isForbidden());
        mvc.perform(post(path).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(path).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of(
                                "fullName", "Invalid host", "phone", otherPhone, "deliveryAddress", "18 Nguyen Trai"))))
                .andExpect(status().isConflict());
        mvc.perform(get(AUTH + "/me").header("Authorization", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("RENTER"));

        mvc.perform(post(path).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(renter.getId()))
                .andExpect(jsonPath("$.roles[0]").value("HOST"))
                .andExpect(jsonPath("$.roles.length()").value(1))
                .andExpect(jsonPath("$.deliveryAddress").value("18 Nguyen Trai"));
        entityManager.clear();

        mvc.perform(post(path).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of(
                                "fullName", "Stale form", "phone", otherPhone, "deliveryAddress", "Different address"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("New host"))
                .andExpect(jsonPath("$.deliveryAddress").value("18 Nguyen Trai"));
        mvc.perform(get(vehicles).header("Authorization", token))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/bookings").header("Authorization", token))
                .andExpect(status().isOk());
    }

    @Test
    void separatesUserLoginFromAdminLogin() throws Exception {
        User renter = createUser(UserRole.RENTER);
        User host = createUser(UserRole.HOST);
        User staff = createUser(UserRole.STAFF);
        User admin = createUser(UserRole.ADMIN);

        loginRequest(renter.getPhone()).andExpect(status().isOk());
        loginRequest(host.getPhone()).andExpect(status().isOk());
        loginRequest(staff.getPhone()).andExpect(status().isForbidden());
        loginRequest(admin.getPhone()).andExpect(status().isForbidden());

        adminLoginRequest(renter.getPhone()).andExpect(status().isForbidden());
        adminLoginRequest(host.getPhone()).andExpect(status().isForbidden());
        adminLoginRequest(staff.getPhone()).andExpect(status().isOk());
        adminLoginRequest(admin.getPhone()).andExpect(status().isOk());
    }

    @Test
    void adminCreatesAndEditsAccountsWithOneRole() throws Exception {
        String url = "/api/v1/admin/users";
        String token = adminLogin(createUser(UserRole.ADMIN).getPhone());
        String phone = nextPhone();
        byte[] create = jsonMapper.writeValueAsBytes(Map.of(
                "fullName", "New host", "phone", phone, "password", PASSWORD, "role", "HOST"));

        var created = mvc.perform(post(url).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(create))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("HOST"))
                .andExpect(jsonPath("$.roles.length()").value(1))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn().getResponse();
        long id = jsonMapper.readTree(created.getContentAsByteArray()).path("id").asLong();
        String hostToken = login(phone);
        String updatedPhone = nextPhone();
        byte[] update = jsonMapper.writeValueAsBytes(Map.of(
                "fullName", "Updated renter", "phone", updatedPhone, "email", "updated@example.test", "role", "RENTER"));

        mvc.perform(post(url).header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON).content(create))
                .andExpect(status().isForbidden());
        mvc.perform(put(url + "/" + id).header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON).content(update))
                .andExpect(status().isForbidden());
        mvc.perform(put(url + "/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(update))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("updated@example.test"))
                .andExpect(jsonPath("$.roles.length()").value(1))
                .andExpect(jsonPath("$.roles[0]").value("RENTER"));

        entityManager.clear();
        loginRequest(phone).andExpect(status().isUnauthorized());
        loginRequest(updatedPhone).andExpect(status().isOk())
                .andExpect(jsonPath("$.user.fullName").value("Updated renter"))
                .andExpect(jsonPath("$.user.role").value("RENTER"));
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + hostToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("RENTER"));
    }

    @Test
    void adminCannotCreateAccountWithDuplicatePhone() throws Exception {
        String token = adminLogin(createUser(UserRole.ADMIN).getPhone());
        String registeredPhone = createUser(UserRole.HOST).getPhone();

        mvc.perform(post("/api/v1/admin/users").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(jsonMapper.writeValueAsBytes(Map.of(
                                "fullName", "Duplicate phone", "phone", registeredPhone, "password", PASSWORD, "role", "HOST"))))
                .andExpect(status().isConflict());
    }

    @Test
    void adminCanEditProfileButCannotChangeRoleOfHostWithVehicles() throws Exception {
        String token = adminLogin(createUser(UserRole.ADMIN).getPhone());
        User host = users.findByPhoneWithAuthDetails("0900000003").orElseThrow();
        String url = "/api/v1/admin/users/" + host.getId();

        mvc.perform(put(url).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(jsonMapper.writeValueAsBytes(Map.of(
                                "fullName", "Renamed host", "phone", host.getPhone(), "role", "HOST"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Renamed host"));
        mvc.perform(put(url).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(jsonMapper.writeValueAsBytes(Map.of(
                                "fullName", "Renamed host", "phone", host.getPhone(), "role", "RENTER"))))
                .andExpect(status().isConflict());
    }

    @Test
    void authenticatesWithGoogleAndReusesExistingProvider() throws Exception {
        String subject = "google-sub-" + UUID.randomUUID();
        String gmail = "google-" + UUID.randomUUID() + "@gmail.com";
        when(googleTokenVerifier.verifyIdToken("valid-google-token"))
                .thenReturn(new GoogleUserInfo(subject, gmail, true, "Google Renter", "https://example.com/pic.jpg"));

        var firstResponse = mvc.perform(post(AUTH + "/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("idToken", "valid-google-token"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isString())
                .andExpect(jsonPath("$.user.email").value(gmail.toLowerCase()))
                .andExpect(jsonPath("$.user.phone").isEmpty())
                .andExpect(jsonPath("$.user.authProvider").value("GOOGLE"))
                .andExpect(jsonPath("$.user.role").value("RENTER"))
                .andReturn().getResponse();

        var firstLogin = jsonMapper.readTree(firstResponse.getContentAsByteArray());
        long firstUserId = firstLogin.path("user").path("id").asLong();
        assertThat(authProviders.findByProviderAndProviderUserId(AuthProvider.GOOGLE, subject)).isPresent();
        String phone = nextPhone();
        var edited = new MockMultipartFile("profile", "profile.json", "application/json", jsonMapper.writeValueAsBytes(
                Map.of("fullName", "Edited renter", "phone", phone, "email", "contact@example.test", "removeAvatar", true)));
        mvc.perform(multipart(HttpMethod.PUT, "/api/v1/users/me/profile").file(edited)
                        .header("Authorization", "Bearer " + firstLogin.path("accessToken").asText()))
                .andExpect(status().isOk());

        var secondResponse = mvc.perform(post(AUTH + "/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("idToken", "valid-google-token"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(firstUserId))
                .andExpect(jsonPath("$.user.fullName").value("Edited renter"))
                .andExpect(jsonPath("$.user.phone").value(phone))
                .andExpect(jsonPath("$.user.email").value("contact@example.test"))
                .andExpect(jsonPath("$.user.avatarUrl").isEmpty())
                .andReturn().getResponse();
        assertThat(secondResponse.getStatus()).isEqualTo(200);

        mvc.perform(post("/api/v1/users/me/host-enrollment").contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", "Bearer " + firstLogin.path("accessToken").asText())
                        .content(jsonMapper.writeValueAsBytes(Map.of(
                                "fullName", "Edited renter", "phone", phone, "deliveryAddress", "18 Nguyen Trai"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(firstUserId))
                .andExpect(jsonPath("$.role").value("HOST"))
                .andExpect(jsonPath("$.email").value("contact@example.test"));
        entityManager.clear();

        mvc.perform(post(AUTH + "/google").contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("idToken", "valid-google-token"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(firstUserId))
                .andExpect(jsonPath("$.user.role").value("HOST"));
    }

    @Test
    void rejectsMissingInvalidAndExpiredCredentials() throws Exception {
        User user = createUser(UserRole.RENTER);
        mvc.perform(post(AUTH + "/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("phone", user.getPhone(), "password", "wrong-password"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid phone number or password"));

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
        String token = login(user.getPhone());
        jdbc.update("UPDATE accounts SET status = 'SUSPENDED' WHERE id = ?", user.getAccount().getId());
        entityManager.clear();

        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        loginRequest(user.getPhone()).andExpect(status().isUnauthorized());
    }

    @Test
    void catalogReadsArePublicAndOnlyAdminsCanWrite() throws Exception {
        String renterToken = login(createUser(UserRole.RENTER).getPhone());
        String staffToken = adminLogin(createUser(UserRole.STAFF).getPhone());
        String adminToken = adminLogin(createUser(UserRole.ADMIN).getPhone());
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

    private ResultActions register(String phone, String role) throws Exception {
        return register(Map.of(
                "phone", phone,
                "fullName", "Auth Test",
                "password", PASSWORD,
                "confirmPassword", PASSWORD,
                "role", role
        ));
    }

    private ResultActions register(Map<String, String> body) throws Exception {
        return mvc.perform(post(AUTH + "/register").contentType(MediaType.APPLICATION_JSON)
                .content(jsonMapper.writeValueAsBytes(body)));
    }

    private ResultActions loginRequest(String phone) throws Exception {
        return mvc.perform(post(AUTH + "/login").contentType(MediaType.APPLICATION_JSON)
                .content(jsonMapper.writeValueAsBytes(Map.of("phone", phone, "password", PASSWORD))));
    }

    private ResultActions adminLoginRequest(String phone) throws Exception {
        return mvc.perform(post(AUTH + "/admin/login").contentType(MediaType.APPLICATION_JSON)
                .content(jsonMapper.writeValueAsBytes(Map.of("phone", phone, "password", PASSWORD))));
    }

    private String login(String phone) throws Exception {
        var response = loginRequest(phone).andExpect(status().isOk()).andReturn().getResponse();
        return jsonMapper.readTree(response.getContentAsByteArray()).get("accessToken").asString();
    }

    private String adminLogin(String phone) throws Exception {
        var response = adminLoginRequest(phone).andExpect(status().isOk()).andReturn().getResponse();
        return jsonMapper.readTree(response.getContentAsByteArray()).get("accessToken").asString();
    }

    private User createUser(UserRole role) {
        String phone = nextPhone();
        Account account = accounts.save(new Account(phone, passwordEncoder.encode(PASSWORD)));
        Role dbRole = roles.findByName(role.name()).orElseThrow();
        User user = new User(account, "Auth Test", null, null, dbRole);
        return users.saveAndFlush(user);
    }

    private String nextPhone() {
        return "09" + String.format("%08d", PHONE_SEQ.incrementAndGet());
    }
}
