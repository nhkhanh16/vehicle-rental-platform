package com.nhkhanh.backend;

import com.nhkhanh.backend.entity.Account;
import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.CarModel;
import com.nhkhanh.backend.entity.Feature;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.Role;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.repository.AccountRepository;
import com.nhkhanh.backend.repository.CarModelRepository;
import com.nhkhanh.backend.repository.FeatureRepository;
import com.nhkhanh.backend.repository.RoleRepository;
import com.nhkhanh.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class VehicleApiTests {

    private static final String PASSWORD = "GoRide-Test-2026!";
    private static final String PUBLIC_VEHICLES = "/api/v1/vehicles";
    private static final String HOST_VEHICLES = "/api/v1/host/vehicles";
    private static final String ADMIN_VEHICLES = "/api/v1/admin/vehicles";

    private static final AtomicInteger PHONE_SEQ = new AtomicInteger(20000000);

    @Autowired private MockMvc mvc;
    @Autowired private AccountRepository accounts;
    @Autowired private RoleRepository roles;
    @Autowired private UserRepository users;
    @Autowired private CarModelRepository carModels;
    @Autowired private FeatureRepository features;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JsonMapper jsonMapper;

    @Test
    void fullHostCreateEditAdminApproveAndGuestSearchFlow() throws Exception {
        String hostToken = login(createUser(UserRole.HOST).getPhone(), "/api/v1/auth/login");
        String otherHostToken = login(createUser(UserRole.HOST).getPhone(), "/api/v1/auth/login");
        String renterToken = login(createUser(UserRole.RENTER).getPhone(), "/api/v1/auth/login");
        String adminToken = login(createUser(UserRole.ADMIN).getPhone(), "/api/v1/auth/admin/login");

        CarModel model = carModels.saveAndFlush(CarModel.builder()
                .brandName("TestBrand-" + UUID.randomUUID().toString().substring(0, 6))
                .modelName("TestSedan")
                .bodyType(BodyType.SEDAN)
                .seats(5)
                .transmission(TransmissionType.AUTO)
                .fuelType(FuelType.GASOLINE)
                .build());
        Feature feature = features.saveAndFlush(Feature.builder()
                .code("FEAT_" + UUID.randomUUID().toString().substring(0, 8))
                .name("Camera 360")
                .build());

        String plate = "51K-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        byte[] payload = buildVehiclePayload(model.getId(), feature.getId(), plate, 950000);

        // Unauthenticated & Renter cannot access host endpoints
        mvc.perform(post(HOST_VEHICLES).contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(HOST_VEHICLES)
                        .header("Authorization", "Bearer " + renterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden());

        // Host creates vehicle -> status PENDING
        var createRes = mvc.perform(post(HOST_VEHICLES)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.licensePlate").value(plate))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.pricing.baseDailyPrice").value(950000))
                .andExpect(jsonPath("$.images.length()").value(2))
                .andExpect(jsonPath("$.features.length()").value(1))
                .andReturn().getResponse();
        long vehicleId = jsonMapper.readTree(createRes.getContentAsByteArray()).get("id").asLong();

        // Duplicate license plate rejected with 409
        mvc.perform(post(HOST_VEHICLES)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());

        // Public guest cannot view PENDING vehicle
        mvc.perform(get(PUBLIC_VEHICLES + "/" + vehicleId))
                .andExpect(status().isNotFound());

        // Other host cannot edit someone else's vehicle
        mvc.perform(put(HOST_VEHICLES + "/" + vehicleId)
                        .header("Authorization", "Bearer " + otherHostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden());

        // Host cannot self-activate PENDING vehicle
        mvc.perform(patch(HOST_VEHICLES + "/" + vehicleId + "/status")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("status", "ACTIVE"))))
                .andExpect(status().isBadRequest());

        // Host edits own vehicle price
        var updatedPayload = (ObjectNode) jsonMapper.readTree(buildVehiclePayload(model.getId(), feature.getId(), plate, 1100000));
        var pricing = (ObjectNode) updatedPayload.get("pricing");
        pricing.put("deliveryFeePerKm", 0);
        pricing.put("maxDeliveryKm", 0);
        mvc.perform(put(HOST_VEHICLES + "/" + vehicleId)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(updatedPayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricing.baseDailyPrice").value(1100000));

        // Admin approves vehicle -> ACTIVE
        mvc.perform(patch(ADMIN_VEHICLES + "/" + vehicleId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("status", "ACTIVE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.reviewedById").isNumber());

        // An approved vehicle can enable delivery while retaining its existing cover image.
        pricing.put("deliveryFeePerKm", 12500);
        pricing.put("maxDeliveryKm", 12);
        var cover = (ObjectNode) updatedPayload.get("images").get(0);
        cover.remove("isPrimary");
        cover.put("primary", true);
        mvc.perform(put(HOST_VEHICLES + "/" + vehicleId)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(updatedPayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.pricing.deliveryFeePerKm").value(12500))
                .andExpect(jsonPath("$.pricing.maxDeliveryKm").value(12))
                .andExpect(jsonPath("$.images[0].primary").value(true));

        // Guest can now find and view the approved vehicle
        mvc.perform(get(PUBLIC_VEHICLES + "/" + vehicleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.licensePlate").doesNotExist())
                .andExpect(jsonPath("$.addressText").doesNotExist())
                .andExpect(jsonPath("$.lat").doesNotExist())
                .andExpect(jsonPath("$.lng").doesNotExist())
                .andExpect(jsonPath("$.reviewedById").doesNotExist())
                .andExpect(jsonPath("$.images.length()").value(1))
                .andExpect(jsonPath("$.images[0].imageCategory").value("EXTERIOR"))
                .andExpect(jsonPath("$.pricing.maxDeliveryKm").value(12))
                .andExpect(jsonPath("$.pricing.baseDailyPrice").value(1100000));

        mvc.perform(get(PUBLIC_VEHICLES)
                        .param("city", "Hồ Chí Minh")
                        .param("query", "TestSedan")
                        .param("maxPrice", "1200000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + vehicleId + ")]").exists())
                .andExpect(jsonPath("$[?(@.id == " + vehicleId + ")].licensePlate").isEmpty())
                .andExpect(jsonPath("$[?(@.id == " + vehicleId + ")].images[?(@.imageCategory == 'REGISTRATION_PAPER')]").isEmpty());

        mvc.perform(get(PUBLIC_VEHICLES).param("query", plate)).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + vehicleId + ")]").isEmpty());
        mvc.perform(get(HOST_VEHICLES + "/" + vehicleId).header("Authorization", "Bearer " + hostToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.licensePlate").value(plate))
                .andExpect(jsonPath("$.addressText").value("120 Nguyễn Văn Linh"))
                .andExpect(jsonPath("$.images.length()").value(2));
        mvc.perform(get(HOST_VEHICLES + "/" + vehicleId).header("Authorization", "Bearer " + otherHostToken))
                .andExpect(status().isNotFound());
        mvc.perform(get(ADMIN_VEHICLES + "/" + vehicleId).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.licensePlate").value(plate))
                .andExpect(jsonPath("$.images.length()").value(2));

        // Host can toggle ACTIVE -> MAINTENANCE -> ACTIVE
        mvc.perform(patch(HOST_VEHICLES + "/" + vehicleId + "/status")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("status", "MAINTENANCE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("MAINTENANCE"));

        mvc.perform(get(PUBLIC_VEHICLES + "/" + vehicleId))
                .andExpect(status().isNotFound());

        mvc.perform(patch(HOST_VEHICLES + "/" + vehicleId + "/status")
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("status", "ACTIVE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void adminRejectRequiresReasonAndHostEditResetsToPending() throws Exception {
        String hostToken = login(createUser(UserRole.HOST).getPhone(), "/api/v1/auth/login");
        String staffToken = login(createUser(UserRole.STAFF).getPhone(), "/api/v1/auth/admin/login");

        CarModel model = carModels.saveAndFlush(CarModel.builder()
                .brandName("RejectBrand-" + UUID.randomUUID().toString().substring(0, 6))
                .modelName("RejectSUV")
                .bodyType(BodyType.SUV)
                .seats(7)
                .transmission(TransmissionType.AUTO)
                .fuelType(FuelType.DIESEL)
                .build());
        Feature feature = features.saveAndFlush(Feature.builder()
                .code("REJ_" + UUID.randomUUID().toString().substring(0, 8))
                .name("GPS")
                .build());

        String plate = "30A-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        byte[] payload = buildVehiclePayload(model.getId(), feature.getId(), plate, 1200000);

        var createRes = mvc.perform(post(HOST_VEHICLES)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn().getResponse();
        long vehicleId = jsonMapper.readTree(createRes.getContentAsByteArray()).get("id").asLong();

        // Reject without reason -> 400
        mvc.perform(patch(ADMIN_VEHICLES + "/" + vehicleId + "/review")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("status", "REJECTED"))))
                .andExpect(status().isBadRequest());

        // Reject with reason -> 200 REJECTED
        mvc.perform(patch(ADMIN_VEHICLES + "/" + vehicleId + "/review")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of(
                                "status", "REJECTED",
                                "rejectionReason", "Ảnh đăng kiểm bị mờ"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Ảnh đăng kiểm bị mờ"));

        // Host edits vehicle -> status resets to PENDING
        mvc.perform(put(HOST_VEHICLES + "/" + vehicleId)
                        .header("Authorization", "Bearer " + hostToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.rejectionReason").doesNotExist());
    }

    @Test
    void uploadsCoverAndControlsAccessBeforeAndAfterApproval() throws Exception {
        String hostToken = login(createUser(UserRole.HOST).getPhone(), "/api/v1/auth/login");
        String otherHostToken = login(createUser(UserRole.HOST).getPhone(), "/api/v1/auth/login");
        String adminToken = login(createUser(UserRole.ADMIN).getPhone(), "/api/v1/auth/admin/login");
        Long modelId = carModels.findAll().getFirst().getId();
        Long featureId = features.findAll().getFirst().getId();
        String plate = "51K-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        byte[] payload = buildVehiclePayload(modelId, featureId, plate, 950000);
        MockMultipartFile vehiclePart = new MockMultipartFile("vehicle", "", MediaType.APPLICATION_JSON_VALUE, payload);

        var submitted = mvc.perform(multipart(HOST_VEHICLES).file(vehiclePart).file(testPhoto("jpeg"))
                        .header("Authorization", "Bearer " + hostToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.images[0].primary").value(true))
                .andReturn().getResponse();
        var vehicle = jsonMapper.readTree(submitted.getContentAsByteArray());
        long vehicleId = vehicle.get("id").asLong();
        String photoUrl = vehicle.get("images").get(0).get("imageUrl").asString();

        mvc.perform(get(photoUrl)).andExpect(status().isNotFound());
        mvc.perform(get(photoUrl).header("Authorization", "Bearer " + otherHostToken))
                .andExpect(status().isNotFound());
        mvc.perform(get(photoUrl).header("Authorization", "Bearer " + hostToken))
                .andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_JPEG));
        mvc.perform(get(photoUrl).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mvc.perform(patch(ADMIN_VEHICLES + "/" + vehicleId + "/review")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());
        mvc.perform(get(PUBLIC_VEHICLES + "/" + vehicleId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.images[0].imageUrl").value(photoUrl));
        mvc.perform(get(photoUrl)).andExpect(status().isOk());

        var replaced = mvc.perform(multipart(HttpMethod.PUT, HOST_VEHICLES + "/" + vehicleId)
                        .file(vehiclePart).file(testPhoto("png"))
                        .header("Authorization", "Bearer " + hostToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.images[0].primary").value(true))
                .andReturn().getResponse();
        String replacement = jsonMapper.readTree(replaced.getContentAsByteArray())
                .get("images").get(0).get("imageUrl").asString();
        mvc.perform(get(photoUrl)).andExpect(status().isNotFound());
        mvc.perform(get(replacement)).andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_PNG));

        var invalidPhoto = new MockMultipartFile("photo", "fake.png", MediaType.IMAGE_PNG_VALUE, new byte[]{1, 2, 3});
        mvc.perform(multipart(HttpMethod.PUT, HOST_VEHICLES + "/" + vehicleId).file(vehiclePart).file(invalidPhoto)
                        .header("Authorization", "Bearer " + hostToken))
                .andExpect(status().isBadRequest());
    }

    private MockMultipartFile testPhoto(String format) throws Exception {
        var image = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(image, format, bytes);
        return new MockMultipartFile("photo", "cover." + format, "image/" + format, bytes.toByteArray());
    }

    private byte[] buildVehiclePayload(Long modelId, Long featureId, String plate, int price) throws Exception {
        return jsonMapper.writeValueAsBytes(Map.ofEntries(
                Map.entry("modelId", modelId),
                Map.entry("licensePlate", plate),
                Map.entry("manufactureYear", 2024),
                Map.entry("color", "Đen"),
                Map.entry("description", "Xe gia đình mới bảo dưỡng"),
                Map.entry("lat", 10.7769),
                Map.entry("lng", 106.7009),
                Map.entry("addressText", "120 Nguyễn Văn Linh"),
                Map.entry("district", "Quận 7"),
                Map.entry("city", "TP. Hồ Chí Minh"),
                Map.entry("currentOdo", 15000),
                Map.entry("featureIds", List.of(featureId)),
                Map.entry("images", List.of(
                        Map.of("imageUrl", "https://example.com/car.jpg", "imageCategory", "EXTERIOR", "isPrimary", true, "sortOrder", 0),
                        Map.of("imageUrl", "https://example.com/registration.jpg", "imageCategory", "REGISTRATION_PAPER", "isPrimary", false, "sortOrder", 1)
                )),
                Map.entry("pricing", Map.of(
                        "baseDailyPrice", price,
                        "weekendSurchargePct", 10,
                        "dailyKmLimit", 300,
                        "extraKmFee", 5000,
                        "overtimeHourlyFee", 100000,
                        "deliveryFeePerKm", 15000,
                        "maxDeliveryKm", 20,
                        "reservationDepositPct", 30
                ))
        ));
    }

    private User createUser(UserRole role) {
        String phone = "09" + String.format("%08d", PHONE_SEQ.incrementAndGet());
        Account account = accounts.save(new Account(phone, passwordEncoder.encode(PASSWORD)));
        Role dbRole = roles.findByName(role.name()).orElseThrow();
        User user = new User(account, "Vehicle Tester", null, null, dbRole);
        return users.saveAndFlush(user);
    }

    private String login(String phone, String endpoint) throws Exception {
        var response = mvc.perform(post(endpoint)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("phone", phone, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn().getResponse();
        return jsonMapper.readTree(response.getContentAsByteArray()).get("accessToken").asString();
    }
}
