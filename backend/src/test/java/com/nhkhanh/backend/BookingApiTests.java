package com.nhkhanh.backend;

import com.nhkhanh.backend.dto.AddressSuggestionResponse;
import com.nhkhanh.backend.dto.VnpayCreateResponse;
import com.nhkhanh.backend.entity.Account;
import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.CarModel;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.Role;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.entity.VehiclePricingRule;
import com.nhkhanh.backend.entity.VehicleStatus;
import com.nhkhanh.backend.repository.AccountRepository;
import com.nhkhanh.backend.repository.CarModelRepository;
import com.nhkhanh.backend.repository.RoleRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import com.nhkhanh.backend.security.JwtService;
import com.nhkhanh.backend.service.GeoapifyService;
import com.nhkhanh.backend.service.PaymentService;
import com.nhkhanh.backend.service.VnpayCodec;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.notifications.relay-enabled=false",
        "app.payment.vnpay.tmn-code=TEST", "app.payment.vnpay.hash-secret=" + BookingApiTests.VNPAY_TEST_SECRET
})
@AutoConfigureMockMvc
class BookingApiTests {
    private static final String BOOKINGS = "/api/v1/bookings";
    private static final String PAYMENTS = "/api/v1/payments";
    static final String VNPAY_TEST_SECRET = "local-test-secret";

    @Autowired private MockMvc mvc;
    @Autowired private JsonMapper jsonMapper;
    @Autowired private JwtService jwt;
    @Autowired private AccountRepository accounts;
    @Autowired private RoleRepository roles;
    @Autowired private UserRepository users;
    @Autowired private CarModelRepository models;
    @Autowired private VehicleRepository vehicles;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private PlatformTransactionManager transactionManager;
    @Autowired private PaymentService payments;
    @MockitoBean private GeoapifyService geoapify;

    private final List<Long> createdAccountIds = new ArrayList<>();
    private final List<String> createdPromotionCodes = new ArrayList<>();
    private CarModel model;
    private Vehicle vehicle;
    private String hostToken;
    private String firstRenterToken;
    private String secondRenterToken;
    private String hostPhone;
    private String renterPhone;
    private LocalDateTime pickup;
    private LocalDateTime returnTime;

    @BeforeEach
    void createFixtures() {
        // Commit fixtures so that independent HTTP requests can see them.
        hostPhone = testPhone();
        renterPhone = testPhone();
        User host = createUser(UserRole.HOST, hostPhone);
        hostToken = jwt.generateToken(host.getId());
        firstRenterToken = jwt.generateToken(createUser(UserRole.RENTER, renterPhone).getId());
        secondRenterToken = jwt.generateToken(createUser(UserRole.RENTER).getId());

        model = models.saveAndFlush(CarModel.builder()
                .brandName("Booking Test")
                .modelName(UUID.randomUUID().toString())
                .bodyType(BodyType.SEDAN)
                .seats(5)
                .transmission(TransmissionType.AUTO)
                .fuelType(FuelType.GASOLINE)
                .build());

        Vehicle candidate = Vehicle.builder()
                .host(host)
                .carModel(model)
                .licensePlate(UUID.randomUUID().toString().substring(0, 12))
                .manufactureYear(2024)
                .color("White")
                .lat(10.7769)
                .lng(106.7009)
                .addressText("Booking Test")
                .district("Quận 1")
                .city("TP. Hồ Chí Minh")
                .status(VehicleStatus.ACTIVE)
                .build();
        candidate.assignPricingRule(VehiclePricingRule.builder()
                .baseDailyPrice(new BigDecimal("700000"))
                .weekendSurchargePct(new BigDecimal("10"))
                .build());
        vehicle = vehicles.saveAndFlush(candidate);

        pickup = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusWeeks(2)
                .with(TemporalAdjusters.nextOrSame(DayOfWeek.SATURDAY))
                .toLocalDate().atTime(9, 0);
        returnTime = pickup.plusDays(1).plusHours(1);
    }

    @AfterEach
    void removeFixtures() {
        if (vehicle != null) {
            jdbc.update("""
                    delete from outbox_events where aggregate_type = 'BOOKING'
                    and aggregate_id in (select id from bookings where vehicle_id = ?)
                    """, vehicle.getId());
            jdbc.update("delete from payment_transactions where booking_id in (select id from bookings where vehicle_id = ?)",
                    vehicle.getId());
            jdbc.update("delete from rental_contracts where booking_id in (select id from bookings where vehicle_id = ?)",
                    vehicle.getId());
            jdbc.update("delete from reviews where booking_id in (select id from bookings where vehicle_id = ?)",
                    vehicle.getId());
            jdbc.update("delete from bookings where vehicle_id = ?", vehicle.getId());
            jdbc.update("delete from vehicles where id = ?", vehicle.getId());
        }
        if (model != null) models.deleteById(model.getId());
        createdPromotionCodes.forEach(code -> jdbc.update("delete from promotions where code = ?", code));
        createdAccountIds.forEach(id -> jdbc.update("delete from accounts where id = ?", id));
    }

    @Test
    void savesPrivateProfileAndRequiresPhoneToCreateBooking() throws Exception {
        User renter = createUser(UserRole.RENTER, null);
        String token = jwt.generateToken(renter.getId());
        byte[] order = bookingPayload(pickup, returnTime, "SELF_PICKUP");
        mvc.perform(post(BOOKINGS + "/quote").contentType(MediaType.APPLICATION_JSON).content(order))
                .andExpect(status().isOk());
        mvc.perform(createRequest(token, order)).andExpect(status().isConflict());
        assertThat(holdCount()).isZero();

        String endpoint = "/api/v1/users/me/profile";
        String address = "18 Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh";
        var duplicate = new MockMultipartFile("profile", "profile.json", "application/json",
                jsonMapper.writeValueAsBytes(Map.of("fullName", "Khách thử", "phone", hostPhone)));
        mvc.perform(multipart(HttpMethod.PUT, endpoint).file(duplicate)).andExpect(status().isUnauthorized());
        mvc.perform(multipart(HttpMethod.PUT, endpoint).file(duplicate).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isConflict());

        String phone = testPhone();
        var profile = new MockMultipartFile("profile", "profile.json", "application/json",
                jsonMapper.writeValueAsBytes(Map.of("fullName", "Khách thử", "phone", phone, "deliveryAddress", address,
                        "email", "contact@example.test")));
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
        var avatar = new MockMultipartFile("avatar", "avatar.png", "image/png", bytes.toByteArray());
        var saved = mvc.perform(multipart(HttpMethod.PUT, endpoint).file(profile).file(avatar)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.fullName").value("Khách thử"))
                .andExpect(jsonPath("$.phone").value(phone)).andExpect(jsonPath("$.deliveryAddress").value(address))
                .andExpect(jsonPath("$.email").value("contact@example.test")).andReturn().getResponse();
        String avatarPath = jsonMapper.readTree(saved.getContentAsByteArray()).path("avatarUrl").asText();
        mvc.perform(get(avatarPath).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_PNG));
        mvc.perform(get(avatarPath).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/auth/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.deliveryAddress").value(address))
                .andExpect(jsonPath("$.phone").value(phone));
        mvc.perform(createRequest(token, order)).andExpect(status().isCreated());

        var removeAvatar = new MockMultipartFile("profile", "profile.json", "application/json",
                jsonMapper.writeValueAsBytes(Map.of("fullName", "Khách thử", "phone", phone, "removeAvatar", true)));
        mvc.perform(multipart(HttpMethod.PUT, endpoint).file(removeAvatar)
                        .header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isOk());
        mvc.perform(get(avatarPath).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                .andExpect(status().isNotFound());
    }

    @Test
    void appliesPromotionAndReleasesCancelledOrExpiredReservations() throws Exception {
        String admin = jwt.generateToken(createUser(UserRole.ADMIN).getId());
        String endpoint = "/api/v1/admin/promotions";
        String code = "TEST-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);
        createdPromotionCodes.add(code);
        var configuration = Map.of("code", code, "discountType", "PERCENT", "discountValue", 15,
                "maxDiscountAmount", 100000, "minOrderValue", 1000000,
                "validTo", pickup.toString(), "usageLimit", 1);
        postJson(endpoint, hostToken, configuration).andExpect(status().isForbidden());
        var created = postJson(endpoint, admin, configuration).andExpect(status().isCreated())
                .andExpect(jsonPath("$.usedCount").value(0)).andReturn().getResponse();
        long promotionId = jsonMapper.readTree(created.getContentAsByteArray()).path("id").asLong();
        postJson(endpoint, admin, configuration).andExpect(status().isConflict());

        byte[] discounted = jsonMapper.writeValueAsBytes(Map.of("vehicleId", vehicle.getId(),
                "pickupTime", pickup, "returnTime", returnTime, "promoCode", " " + code.toLowerCase(java.util.Locale.ROOT) + " "));
        for (int count = 0; count < 2; count++) {
            mvc.perform(post(BOOKINGS + "/quote").contentType(MediaType.APPLICATION_JSON).content(discounted))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.discountAmount").value(100000))
                    .andExpect(jsonPath("$.totalAmount").value(1440000))
                    .andExpect(jsonPath("$.onlineHoldAmount").value(432000));
        }

        byte[] later = jsonMapper.writeValueAsBytes(Map.of("vehicleId", vehicle.getId(),
                "pickupTime", pickup.plusWeeks(1), "returnTime", returnTime.plusWeeks(1), "promoCode", code));
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> requestStatus(firstRenterToken, discounted));
            var second = executor.submit(() -> requestStatus(secondRenterToken, later));
            assertThat(List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(201, 409);
        }
        long bookingId = jdbc.queryForObject("select id from bookings where promotion_id = ?", Long.class, promotionId);
        mvc.perform(get(endpoint).header(HttpHeaders.AUTHORIZATION, bearer(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.code == '" + code + "' && @.usedCount == 1)]").isNotEmpty());
        jdbc.update("update vehicle_availability_blocks set expires_at = ? where booking_id = ?",
                Timestamp.valueOf(pickup.minusWeeks(4)), bookingId);

        var reused = mvc.perform(createRequest(firstRenterToken, discounted)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.promotionCode").value(code))
                .andExpect(jsonPath("$.price.directPayAmount").value(1008000)).andReturn().getResponse();
        long reserved = jsonMapper.readTree(reused.getContentAsByteArray()).path("id").asLong();
        cancel(reserved, firstRenterToken).andExpect(status().isOk());
        mvc.perform(patch(endpoint + "/" + promotionId + "/status").header(HttpHeaders.AUTHORIZATION, bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"isActive\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.isActive").value(false))
                .andExpect(jsonPath("$.usedCount").value(0));
        mvc.perform(createRequest(secondRenterToken, later)).andExpect(status().isConflict());
    }

    @Test
    void guestCanChooseDeliveryLocationAndQuoteButCannotCreateBooking() throws Exception {
        String address = "18 Nguyễn Trãi, TP. Hồ Chí Minh";
        double lat = 10.77;
        double lng = 106.69;
        when(geoapify.autocomplete("Nguyễn Trãi")).thenReturn(List.of(new AddressSuggestionResponse(address, lat, lng)));
        when(geoapify.reverseGeocode(lat, lng)).thenReturn(address);
        when(geoapify.drivingDistanceKm(vehicle.getLat(), vehicle.getLng(), lat, lng)).thenReturn(5.0);
        jdbc.update("update vehicle_pricing_rules set delivery_fee_per_km = 12000, max_delivery_km = 12 where vehicle_id = ?",
                vehicle.getId());

        mvc.perform(post("/api/v1/maps/autocomplete").contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("text", "Nguyễn Trãi"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].address").value(address));
        mvc.perform(post("/api/v1/maps/reverse-geocode").contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("lat", lat, "lng", lng))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.address").value(address));
        byte[] request = jsonMapper.writeValueAsBytes(Map.of("vehicleId", vehicle.getId(), "pickupTime", pickup.toString(),
                "returnTime", returnTime.toString(), "deliveryType", "DELIVERY",
                "deliveryAddress", address, "deliveryLat", lat, "deliveryLng", lng));
        mvc.perform(post(BOOKINGS + "/quote").contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isOk()).andExpect(jsonPath("$.deliveryFee").value(60000));
        mvc.perform(post(BOOKINGS).contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void summarizesRecentBookingsForInternalRoles() throws Exception {
        String staff = jwt.generateToken(createUser(UserRole.STAFF).getId());
        String endpoint = "/api/v1/admin/booking-statistics";
        mvc.perform(get(endpoint)).andExpect(status().isUnauthorized());
        mvc.perform(get(endpoint).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isForbidden());

        long bookingId = createBooking();
        var day = pickup.toLocalDate().minusDays(20);
        jdbc.update("update bookings set created_at = ? where id = ?", Timestamp.valueOf(day.atTime(9, 0)), bookingId);
        mvc.perform(get(endpoint).header(HttpHeaders.AUTHORIZATION, bearer(staff)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.throughDate").isString())
                .andExpect(jsonPath("$.counts[?(@.date == '" + day + "' && @.status == 'PENDING_PAYMENT')]").isNotEmpty());

        var outsideWindow = day.minusDays(30);
        jdbc.update("update bookings set created_at = ? where id = ?", Timestamp.valueOf(outsideWindow.atTime(9, 0)), bookingId);
        mvc.perform(get(endpoint).header(HttpHeaders.AUTHORIZATION, bearer(staff)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.counts[?(@.date == '" + outsideWindow + "')]").isEmpty());
    }

    @Test
    void quotesCreatesListsAndCancelsAnOwnedBooking() throws Exception {
        byte[] request = bookingPayload(pickup, returnTime, "SELF_PICKUP");
        mvc.perform(post(BOOKINGS + "/quote").contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days").value(2))
                .andExpect(jsonPath("$.rentalSubtotal").value(1400000))
                .andExpect(jsonPath("$.weekendSurcharge").value(140000))
                .andExpect(jsonPath("$.platformFee").value(0))
                .andExpect(jsonPath("$.totalAmount").value(1540000))
                .andExpect(jsonPath("$.onlineHoldAmount").value(462000))
                .andExpect(jsonPath("$.directPayAmount").value(1078000));
        availability(pickup, returnTime).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));

        var response = mvc.perform(createRequest(firstRenterToken, request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.holdActive").value(true))
                .andExpect(jsonPath("$.holdExpiresAt").isString())
                .andExpect(jsonPath("$.price.totalAmount").value(1540000))
                .andReturn().getResponse();

        long id = jsonMapper.readTree(response.getContentAsByteArray()).get("id").asLong();
        assertThat(holdCount()).isEqualTo(1);
        availability(pickup, returnTime).andExpect(jsonPath("$.available").value(false));
        availability(returnTime, returnTime.plusHours(1)).andExpect(jsonPath("$.available").value(true));

        mvc.perform(get(BOOKINGS).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(id));
        mvc.perform(get(BOOKINGS).header(HttpHeaders.AUTHORIZATION, bearer(secondRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get(BOOKINGS + "/" + id).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));
        mvc.perform(get(BOOKINGS + "/" + id).header(HttpHeaders.AUTHORIZATION, bearer(secondRenterToken)))
                .andExpect(status().isNotFound());
        cancel(id, secondRenterToken).andExpect(status().isNotFound());

        cancel(id, firstRenterToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.holdActive").value(false));
        cancel(id, firstRenterToken).andExpect(status().isOk());
        assertThat(holdCount()).isZero();
        availability(pickup, returnTime).andExpect(jsonPath("$.available").value(true));
    }

    @Test
    void onlyOneRenterCanReserveTheSameVehicleAtTheSameTime() throws Exception {
        byte[] request = bookingPayload(pickup, returnTime, "SELF_PICKUP");
        try (var executor = Executors.newFixedThreadPool(2)) {
            List<Future<Integer>> requests = new ArrayList<>();
            new TransactionTemplate(transactionManager).executeWithoutResult(transaction -> {
                vehicles.lockForBooking(vehicle.getId()).orElseThrow();

                requests.add(executor.submit(() -> requestStatus(firstRenterToken, request)));
                requests.add(executor.submit(() -> requestStatus(secondRenterToken, request)));
                awaitRequestsWaitingForVehicleLock();
            });

            assertThat(List.of(requests.get(0).get(10, TimeUnit.SECONDS), requests.get(1).get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(201, 409);
        }

        assertThat(jdbc.queryForObject("select count(*) from bookings where vehicle_id = ?",
                Integer.class, vehicle.getId())).isEqualTo(1);
        assertThat(holdCount()).isEqualTo(1);
    }

    @Test
    void expiresHoldsAndHonorsOtherAvailabilityBlocks() throws Exception {
        var response = mvc.perform(createRequest(firstRenterToken, bookingPayload(pickup, returnTime, "SELF_PICKUP")))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long id = jsonMapper.readTree(response.getContentAsByteArray()).get("id").asLong();
        jdbc.update("update vehicle_availability_blocks set expires_at = ? where booking_id = ?",
                Timestamp.valueOf(pickup.minusWeeks(4)), id);

        mvc.perform(get(BOOKINGS + "/" + id).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.holdActive").value(false));
        availability(pickup, returnTime).andExpect(jsonPath("$.available").value(true));

        jdbc.update("""
                insert into vehicle_availability_blocks (vehicle_id, start_time, end_time, block_reason)
                values (?, ?, ?, 'MAINTENANCE')
                """, vehicle.getId(), Timestamp.valueOf(pickup), Timestamp.valueOf(returnTime));

        availability(pickup, returnTime).andExpect(jsonPath("$.available").value(false));
        mvc.perform(createRequest(secondRenterToken, bookingPayload(pickup, returnTime, "SELF_PICKUP")))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsInvalidDatesUnsupportedDeliveryAndUnauthorizedRequests() throws Exception {
        byte[] request = bookingPayload(pickup, returnTime, "SELF_PICKUP");
        mvc.perform(post(BOOKINGS).contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isUnauthorized());
        mvc.perform(createRequest(hostToken, request)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Bạn không thể đặt thuê xe của chính mình."));
        String staffToken = jwt.generateToken(createUser(UserRole.STAFF).getId());
        mvc.perform(createRequest(staffToken, request)).andExpect(status().isForbidden());
        availability(pickup, pickup).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/vehicles/" + vehicle.getId() + "/availability")
                        .param("pickupTime", "invalid").param("returnTime", returnTime.toString()))
                .andExpect(status().isBadRequest());
        mvc.perform(createRequest(firstRenterToken, bookingPayload(pickup, returnTime, "DELIVERY")))
                .andExpect(status().isConflict());
        assertThat(holdCount()).isZero();
    }

    @Test
    void confirmsVnpayDepositOnceAndPersistsTheBookingAndAvailability() throws Exception {
        long bookingId = createBooking();
        var payment = startVnpayPayment(bookingId);
        long paymentId = payment.paymentId();

        confirmPayment(payment, jwt.generateToken(createUser(UserRole.STAFF).getId()))
                .andExpect(status().isForbidden());
        confirmPayment(payment, secondRenterToken).andExpect(status().isNotFound());
        confirmPayment(payment, firstRenterToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.bookingStatus").value("CONFIRMED"))
                .andExpect(jsonPath("$.gatewayTransactionId").value(Long.toString(paymentId)));
        confirmPayment(payment, firstRenterToken).andExpect(status().isOk());
        createPayment(bookingId, firstRenterToken).andExpect(status().isConflict());

        mvc.perform(get(BOOKINGS + "/" + bookingId).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.holdActive").value(false));
        availability(pickup, returnTime).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(false));
        mvc.perform(createRequest(secondRenterToken, bookingPayload(pickup, returnTime, "SELF_PICKUP")))
                .andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("select count(*) from payment_transactions where booking_id = ?",
                Integer.class, bookingId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from payment_transactions where id = ?", String.class, paymentId))
                .isEqualTo("COMPLETED");
        assertThat(confirmedNotificationCount(bookingId)).isEqualTo(2);
        assertThat(jdbc.queryForObject("""
                select count(*) from booking_status_logs
                where booking_id = ? and from_status = 'PENDING_PAYMENT' and to_status = 'CONFIRMED'
                  and changed_by = (select renter_id from bookings where id = ?)
                """, Integer.class, bookingId, bookingId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from vehicle_availability_blocks
                where booking_id = ? and block_reason = 'BOOKING_CONFIRMED' and expires_at is null
                """, Integer.class, bookingId)).isEqualTo(1);
        assertThat(holdCount()).isZero();
    }

    @Test
    void rollsBackDepositAndItsNotificationsTogether() throws Exception {
        long bookingId = createBooking();
        var payment = startVnpayPayment(bookingId);

        new TransactionTemplate(transactionManager).executeWithoutResult(transaction -> {
            assertThat(payments.handleVnpayIpn(vnpayResult(payment))).containsEntry("RspCode", "00");
            assertThat(confirmedNotificationCount(bookingId)).isEqualTo(2);
            transaction.setRollbackOnly();
        });

        assertThat(jdbc.queryForObject("select status from bookings where id = ?", String.class, bookingId))
                .isEqualTo("PENDING_PAYMENT");
        assertThat(confirmedNotificationCount(bookingId)).isZero();
    }

    private int confirmedNotificationCount(long bookingId) {
        return jdbc.queryForObject("""
                select count(*) from outbox_events where aggregate_type = 'BOOKING' and aggregate_id = ?
                and event_type = 'BOOKING_CONFIRMED' and status = 'PENDING'
                """, Integer.class, bookingId);
    }

    @Test
    void leavesExpiredVnpayPaymentUnconfirmedAfterAnotherRenterTakesTheSlot() throws Exception {
        long bookingId = createBooking();
        var payment = startVnpayPayment(bookingId);
        long paymentId = payment.paymentId();
        jdbc.update("update vehicle_availability_blocks set expires_at = ? where booking_id = ?",
                Timestamp.valueOf(pickup.minusWeeks(4)), bookingId);

        mvc.perform(createRequest(secondRenterToken, bookingPayload(pickup, returnTime, "SELF_PICKUP")))
                .andExpect(status().isCreated());
        createPayment(bookingId, firstRenterToken).andExpect(status().isConflict());
        confirmPayment(payment, firstRenterToken).andExpect(status().isConflict());
        mvc.perform(get(BOOKINGS + "/" + bookingId).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.holdActive").value(false));
        postJson(PAYMENTS + "/vnpay", firstRenterToken, Map.of("bookingId", bookingId))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message")
                        .value("Đã hết thời gian giữ chỗ. Vui lòng chọn lại lịch thuê."));
        assertThat(jdbc.queryForObject("select count(*) from payment_transactions where booking_id = ?",
                Integer.class, bookingId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from payment_transactions where id = ?", String.class, paymentId))
                .isEqualTo("PENDING");
        assertThat(jdbc.queryForObject("""
                select count(*) from booking_status_logs where booking_id = ? and to_status = 'CONFIRMED'
                """, Integer.class, bookingId)).isZero();
    }

    @Test
    void paymentBelongsToTheRenterAndCancellationPreventsConfirmation() throws Exception {
        long bookingId = createBooking();
        createPayment(bookingId, secondRenterToken).andExpect(status().isNotFound());
        mvc.perform(post(PAYMENTS + "/vnpay").contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsBytes(Map.of("bookingId", bookingId))))
                .andExpect(status().isUnauthorized());
        var payment = startVnpayPayment(bookingId);
        long paymentId = payment.paymentId();

        cancel(bookingId, firstRenterToken).andExpect(status().isOk());
        confirmPayment(payment, firstRenterToken).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select status from payment_transactions where id = ?", String.class, paymentId))
                .isEqualTo("FAILED");
        availability(pickup, returnTime).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));
    }

    @Test
    void preventsTwoConcurrentVnpayConfirmationsFromWritingTwice() throws Exception {
        long bookingId = createBooking();
        var payment = startVnpayPayment(bookingId);

        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> confirmPayment(payment, firstRenterToken).andReturn().getResponse().getStatus());
            var second = executor.submit(() -> confirmPayment(payment, firstRenterToken).andReturn().getResponse().getStatus());
            assertThat(List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS))).containsExactly(200, 200);
        }
        assertThat(jdbc.queryForObject("""
                select count(*) from booking_status_logs where booking_id = ? and to_status = 'CONFIRMED'
                """, Integer.class, bookingId)).isEqualTo(1);
    }

    @Test
    void hostSeesOnlyConfirmedOrdersForTheirOwnVehicles() throws Exception {
        String otherHostToken = jwt.generateToken(createUser(UserRole.HOST).getId());
        String list = "/api/v1/host/bookings";
        long bookingId = createBooking();
        String detail = list + "/" + bookingId;
        mvc.perform(get(list).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(get(detail).header(HttpHeaders.AUTHORIZATION, bearer(hostToken))).andExpect(status().isNotFound());

        confirmBooking(bookingId);
        mvc.perform(get(list).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(bookingId));
        mvc.perform(get(detail).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.pickupAddress").value("Booking Test"));
        mvc.perform(get(detail).header(HttpHeaders.AUTHORIZATION, bearer(otherHostToken))).andExpect(status().isNotFound());
        mvc.perform(get(detail).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken))).andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @EnumSource(value = UserRole.class, names = {"RENTER", "HOST"})
    void twoParticipantsSignAndConfirmHandoverInOrder(UserRole renterRole) throws Exception {
        if (renterRole == UserRole.HOST) {
            jdbc.update("""
                    update users set role_id = (select id from roles where name = 'HOST')
                    where account_id = (select id from accounts where phone = ?)
                    """, renterPhone);
        }
        String renterIdentity = "012345678901";
        String renterLicense = "654321098765";
        String hostIdentity = "987654321098";
        jdbc.update("""
                update user_documents d set doc_number = case
                    when d.doc_type = 'CITIZEN_ID' then ? else ? end
                from users u join accounts a on a.id = u.account_id
                where d.user_id = u.id and a.phone = ?
                """, renterIdentity, renterLicense, renterPhone);
        jdbc.update("""
                insert into user_documents (user_id, doc_type, doc_number, front_image_url, back_image_url, verification_status)
                values (?, 'CITIZEN_ID', ?, 'front.png', 'back.png', 'APPROVED')
                """, vehicle.getHost().getId(), hostIdentity);
        long bookingId = createBooking();
        String trip = BOOKINGS + "/" + bookingId;
        mvc.perform(get(BOOKINGS).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(bookingId));
        mvc.perform(get(trip).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isNotFound());
        String contractPdf = trip + "/contract/pdf";
        var terms = Map.of("collateralType", "NONE");
        postJson(trip + "/contract", hostToken, terms).andExpect(status().isConflict());
        confirmBooking(bookingId);
        mvc.perform(get(trip).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(bookingId));
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isNoContent());
        mvc.perform(get(trip + "/review").header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isNoContent());
        mvc.perform(get(trip + "/review").header(HttpHeaders.AUTHORIZATION, bearer(secondRenterToken)))
                .andExpect(status().isNotFound());
        mvc.perform(get(contractPdf).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isNotFound());
        postJson(trip + "/contract", firstRenterToken, terms).andExpect(status().isForbidden());
        postJson(trip + "/contract", hostToken, terms).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.counterpartPhone").doesNotExist());
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(secondRenterToken)))
                .andExpect(status().isNotFound());
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.bookingId").value(bookingId))
                .andExpect(jsonPath("$.counterpartPhone").doesNotExist());
        mvc.perform(get(contractPdf)).andExpect(status().isUnauthorized());
        mvc.perform(get(contractPdf).header(HttpHeaders.AUTHORIZATION, bearer(secondRenterToken)))
                .andExpect(status().isNotFound());
        byte[] draft = mvc.perform(get(contractPdf).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"hop-dong-" + bookingId + ".pdf\""))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(draft).startsWith("%PDF-".getBytes(StandardCharsets.US_ASCII));
        assertThat(pdfText(draft)).contains(renterIdentity, renterLicense)
                .doesNotContain(hostIdentity, hostPhone, renterPhone);
        byte[] hostDraft = mvc.perform(get(contractPdf).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        assertThat(pdfText(hostDraft)).contains(hostIdentity, renterIdentity, renterLicense)
                .doesNotContain(hostPhone, renterPhone);

        String handovers = trip + "/handovers";
        var intake = Map.of("type", "CHECK_IN", "odoReading", 10000, "fuelLevelPct", 85);
        postJson(handovers, hostToken, intake).andExpect(status().isConflict());
        postAction(trip + "/contract/sign", hostToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("HOST_CONFIRMED"))
                .andExpect(jsonPath("$.counterpartPhone").doesNotExist());
        postAction(trip + "/contract/sign", firstRenterToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SIGNED"))
                .andExpect(jsonPath("$.counterpartPhone").value(hostPhone));
        byte[] signedPdf = mvc.perform(get(contractPdf).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(pdfText(signedPdf)).contains(hostIdentity, renterIdentity, renterLicense, hostPhone, renterPhone);
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.counterpartPhone").value(renterPhone));
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(secondRenterToken)))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.counterpartPhone").doesNotExist());
        postAction(trip + "/contract/sign", firstRenterToken).andExpect(status().isOk());
        var checkIn = postJson(handovers, hostToken, intake).andExpect(status().isCreated())
                .andExpect(jsonPath("$.bookingStatus").value("CONFIRMED"))
                .andReturn().getResponse();
        long checkInId = jsonMapper.readTree(checkIn.getContentAsByteArray()).get("id").asLong();
        postJson(handovers, hostToken, intake).andExpect(status().isConflict());
        postJson(handovers, hostToken, Map.of("type", "CHECK_OUT", "odoReading", 10100, "fuelLevelPct", 70))
                .andExpect(status().isConflict());
        postAction(handovers + "/" + checkInId + "/confirm", hostToken).andExpect(status().isForbidden());
        postAction(handovers + "/" + checkInId + "/confirm", secondRenterToken).andExpect(status().isNotFound());
        jdbc.update("update handover_records set host_confirmed_at = null where id = ?", checkInId);
        postAction(handovers + "/" + checkInId + "/confirm", firstRenterToken).andExpect(status().isConflict());
        jdbc.update("update handover_records set host_confirmed_at = created_at where id = ?", checkInId);
        postAction(handovers + "/" + checkInId + "/confirm", firstRenterToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingStatus").value("IN_PROGRESS"));
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.counterpartPhone").value(hostPhone));

        postJson(handovers, hostToken, Map.of("type", "CHECK_OUT", "odoReading", 9999, "fuelLevelPct", 70))
                .andExpect(status().isBadRequest());
        var checkOut = postJson(handovers, hostToken, Map.of("type", "CHECK_OUT", "odoReading", 10200, "fuelLevelPct", 70))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long checkOutId = jsonMapper.readTree(checkOut.getContentAsByteArray()).get("id").asLong();
        postAction(handovers + "/" + checkOutId + "/confirm", firstRenterToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingStatus").value("COMPLETED"));
        postAction(handovers + "/" + checkOutId + "/confirm", firstRenterToken).andExpect(status().isOk());
        mvc.perform(get(handovers).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get(trip).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.actualReturnTime").isString());
        mvc.perform(get(trip + "/contract").header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.counterpartPhone").doesNotExist());
        byte[] completedPdf = mvc.perform(get(contractPdf).header(HttpHeaders.AUTHORIZATION, bearer(firstRenterToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        assertThat(pdfText(completedPdf)).contains(hostPhone, renterPhone, renterIdentity, renterLicense);
        var review = Map.of("rating", 5, "comment", "Chuyến đi thuận lợi");
        postJson(trip + "/reviews", hostToken, review).andExpect(status().isForbidden());
        postJson(trip + "/reviews", firstRenterToken, review).andExpect(status().isCreated());
        assertThat(jdbc.queryForObject("select current_odo from vehicles where id = ?", Integer.class, vehicle.getId())).isEqualTo(10200);
        assertThat(jdbc.queryForObject("""
                select count(*) from booking_status_logs where booking_id = ? and from_status is not null
                """, Integer.class, bookingId)).isEqualTo(3);
        availability(pickup, returnTime).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));

        String summaryPath = "/api/v1/admin/payments/summary";
        String adminToken = jwt.generateToken(createUser(UserRole.ADMIN).getId());
        var beforeRequest = jsonMapper.readTree(mvc.perform(get(summaryPath)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
        assertThat(beforeRequest.path("unrequestedPayoutAmount").decimalValue()).isGreaterThanOrEqualTo(new BigDecimal("231000"));
        assertThat(beforeRequest.path("unrequestedPayoutCount").asLong()).isPositive();

        String payoutRequests = PAYMENTS + "/host/payout-requests";
        var payout = postJson(payoutRequests, hostToken, Map.of("bookingId", bookingId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amount").value(231000))
                .andReturn().getResponse();
        long payoutId = jsonMapper.readTree(payout.getContentAsByteArray()).get("id").asLong();
        String payoutCheckout = "/api/v1/admin/payments/transactions/" + payoutId + "/vnpay";
        postAction(payoutCheckout, hostToken).andExpect(status().isForbidden());
        var checkoutResult = postAction(payoutCheckout, adminToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentId").value(payoutId))
                .andExpect(jsonPath("$.bookingId").value(bookingId))
                .andExpect(jsonPath("$.amount").value(231000))
                .andExpect(jsonPath("$.paymentUrl").isString())
                .andReturn().getResponse();
        assertThat(jdbc.queryForObject("select status from payment_transactions where id = ?", String.class, payoutId))
                .isEqualTo("PENDING");
        postJson(payoutRequests, hostToken, Map.of("bookingId", bookingId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(payoutId));
        var afterRequest = jsonMapper.readTree(mvc.perform(get(summaryPath)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
        assertThat(afterRequest.path("unrequestedPayoutCount").asLong())
                .isEqualTo(beforeRequest.path("unrequestedPayoutCount").asLong() - 1);
        assertThat(afterRequest.path("pendingPayoutCount").asLong())
                .isEqualTo(beforeRequest.path("pendingPayoutCount").asLong() + 1);
        assertThat(beforeRequest.path("unrequestedPayoutAmount").decimalValue()
                .subtract(afterRequest.path("unrequestedPayoutAmount").decimalValue())).isEqualByComparingTo("231000");
        assertThat(afterRequest.path("netRevenue").decimalValue())
                .isEqualByComparingTo(beforeRequest.path("netRevenue").decimalValue());

        var checkout = jsonMapper.readValue(checkoutResult.getContentAsByteArray(), VnpayCreateResponse.class);
        var payoutReturn = get("/api/v1/admin/payments/vnpay/return")
                .header(HttpHeaders.AUTHORIZATION, bearer(adminToken));
        vnpayResult(checkout).forEach(payoutReturn::param);
        mvc.perform(payoutReturn).andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.message").value("Đã ghi nhận quyết toán mô phỏng qua VNPay Sandbox."));
    }

    @Test
    void hostCanRemoveOnlyTheirOwnManualScheduleBlocks() throws Exception {
        String calendar = calendarPath();
        String otherHost = jwt.generateToken(createUser(UserRole.HOST).getId());
        mvc.perform(get(calendar).header(HttpHeaders.AUTHORIZATION, bearer(otherHost))).andExpect(status().isNotFound());
        postJson(calendar, hostToken, blockPayload("BOOKING_CONFIRMED")).andExpect(status().isBadRequest());
        var response = postJson(calendar, hostToken, blockPayload("MAINTENANCE"))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long blockId = jsonMapper.readTree(response.getContentAsByteArray()).get("id").asLong();
        postJson(calendar, hostToken, blockPayload("HOST_MANUAL")).andExpect(status().isConflict());
        mvc.perform(createRequest(firstRenterToken, bookingPayload(pickup, returnTime, "SELF_PICKUP")))
                .andExpect(status().isConflict());
        mvc.perform(delete(calendar + "/" + blockId).header(HttpHeaders.AUTHORIZATION, bearer(otherHost)))
                .andExpect(status().isNotFound());
        mvc.perform(delete(calendar + "/" + blockId).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isNoContent());

        long bookingId = createBooking();
        postJson(calendar, hostToken, blockPayload("HOST_MANUAL")).andExpect(status().isConflict());
        mvc.perform(patch("/api/v1/host/vehicles/" + vehicle.getId() + "/status")
                        .header(HttpHeaders.AUTHORIZATION, bearer(hostToken)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"MAINTENANCE\"}"))
                .andExpect(status().isConflict());
        var hold = mvc.perform(get(calendar).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].reason").value("BOOKING_HOLD"))
                .andExpect(jsonPath("$[0].bookingId").doesNotExist()).andReturn().getResponse();
        long holdId = jsonMapper.readTree(hold.getContentAsByteArray()).get(0).get("id").asLong();
        confirmBooking(bookingId);
        mvc.perform(get(calendar).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].bookingId").value(bookingId));
        mvc.perform(delete(calendar + "/" + holdId).header(HttpHeaders.AUTHORIZATION, bearer(hostToken)))
                .andExpect(status().isConflict());
    }

    @Test
    void manualScheduleBlockAndBookingCompeteForTheSameVehicleLock() throws Exception {
        byte[] request = bookingPayload(pickup, returnTime, "SELF_PICKUP");
        try (var executor = Executors.newFixedThreadPool(2)) {
            List<Future<Integer>> requests = new ArrayList<>();
            new TransactionTemplate(transactionManager).executeWithoutResult(transaction -> {
                vehicles.lockForBooking(vehicle.getId()).orElseThrow();
                requests.add(executor.submit(() -> requestStatus(firstRenterToken, request)));
                requests.add(executor.submit(() -> postJson(calendarPath(), hostToken, blockPayload("HOST_MANUAL"))
                        .andReturn().getResponse().getStatus()));
                awaitRequestsWaitingForVehicleLock();
            });
            assertThat(List.of(requests.get(0).get(10, TimeUnit.SECONDS), requests.get(1).get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(201, 409);
        }
    }

    private void confirmBooking(long bookingId) throws Exception {
        confirmPayment(startVnpayPayment(bookingId), firstRenterToken).andExpect(status().isOk());
    }

    private ResultActions postAction(String path, String token) throws Exception {
        return mvc.perform(post(path).header(HttpHeaders.AUTHORIZATION, bearer(token)));
    }

    private ResultActions postJson(String path, String token, Map<String, ?> payload) throws Exception {
        return mvc.perform(post(path).header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(jsonMapper.writeValueAsBytes(payload)));
    }

    private String calendarPath() {
        return "/api/v1/host/vehicles/" + vehicle.getId() + "/availability-blocks";
    }

    private Map<String, String> blockPayload(String reason) {
        return Map.of("startTime", pickup.toString(), "endTime", returnTime.toString(), "reason", reason);
    }

    private long createBooking() throws Exception {
        var response = mvc.perform(createRequest(firstRenterToken, bookingPayload(pickup, returnTime, "SELF_PICKUP")))
                .andExpect(status().isCreated()).andReturn().getResponse();
        return jsonMapper.readTree(response.getContentAsByteArray()).get("id").asLong();
    }

    private VnpayCreateResponse startVnpayPayment(long bookingId) throws Exception {
        var response = createPayment(bookingId, firstRenterToken).andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingId").value(bookingId))
                .andExpect(jsonPath("$.amount").value(462000))
                .andReturn().getResponse();
        return jsonMapper.readValue(response.getContentAsByteArray(), VnpayCreateResponse.class);
    }

    private ResultActions createPayment(long bookingId, String token) throws Exception {
        return postJson(PAYMENTS + "/vnpay", token, Map.of("bookingId", bookingId));
    }

    private ResultActions confirmPayment(VnpayCreateResponse payment, String token) throws Exception {
        var request = get(PAYMENTS + "/vnpay/return").header(HttpHeaders.AUTHORIZATION, bearer(token));
        vnpayResult(payment).forEach(request::param);
        return mvc.perform(request);
    }

    private Map<String, String> vnpayResult(VnpayCreateResponse payment) {
        var params = new HashMap<>(Map.of(
                "vnp_TmnCode", "TEST",
                "vnp_TxnRef", payment.txnRef(),
                "vnp_Amount", payment.amount().movePointRight(2).toBigIntegerExact().toString(),
                "vnp_ResponseCode", "00",
                "vnp_TransactionStatus", "00",
                "vnp_TransactionNo", Long.toString(payment.paymentId())));
        String signedUrl = VnpayCodec.buildPaymentUrl("https://example.invalid", params, VNPAY_TEST_SECRET);
        params.put("vnp_SecureHash", signedUrl.substring(signedUrl.lastIndexOf('=') + 1));
        return params;
    }

    private void awaitRequestsWaitingForVehicleLock() {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(8);
        while (System.nanoTime() < deadline) {
            jdbc.execute("select pg_stat_clear_snapshot()");
            Integer waiting = jdbc.queryForObject("""
                    select count(*) from pg_stat_activity
                    where datname = current_database() and wait_event_type = 'Lock'
                      and query like '%select id from vehicles%for update%'
                    """, Integer.class);
            if (waiting != null && waiting == 2) return;
            try {
                Thread.sleep(30);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new AssertionError("Interrupted while checking concurrent booking requests", ex);
            }
        }
        throw new AssertionError("Both booking requests must be waiting on the vehicle row lock");
    }

    private int requestStatus(String token, byte[] body) throws Exception {
        return mvc.perform(createRequest(token, body)).andReturn().getResponse().getStatus();
    }

    private MockHttpServletRequestBuilder createRequest(String token, byte[] body) {
        return post(BOOKINGS).header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private ResultActions availability(LocalDateTime from, LocalDateTime to) throws Exception {
        return mvc.perform(get("/api/v1/vehicles/" + vehicle.getId() + "/availability")
                .param("pickupTime", from.toString()).param("returnTime", to.toString()));
    }

    private ResultActions cancel(long id, String token) throws Exception {
        return mvc.perform(post(BOOKINGS + "/" + id + "/cancel").header(HttpHeaders.AUTHORIZATION, bearer(token)));
    }

    private byte[] bookingPayload(LocalDateTime from, LocalDateTime to, String deliveryType) {
        return jsonMapper.writeValueAsBytes(Map.of("vehicleId", vehicle.getId(),
                "pickupTime", from.toString(), "returnTime", to.toString(), "deliveryType", deliveryType));
    }

    private int holdCount() {
        return jdbc.queryForObject("""
                select count(*) from vehicle_availability_blocks where vehicle_id = ? and block_reason = 'BOOKING_HOLD'
                """, Integer.class, vehicle.getId());
    }

    private String testPhone() {
        return "08" + ThreadLocalRandom.current().nextInt(10_000_000, 100_000_000);
    }

    private User createUser(UserRole role) {
        return createUser(role, role == UserRole.RENTER ? testPhone() : null);
    }

    private User createUser(UserRole role, String phone) {
        Account account = accounts.save(new Account(phone, null));
        Role dbRole = roles.findByName(role.name()).orElseThrow();
        User user = new User(account, "Booking Test", UUID.randomUUID() + "@example.test", null, dbRole);
        user = users.saveAndFlush(user);
        createdAccountIds.add(account.getId());
        if (role == UserRole.RENTER) {
            jdbc.update("""
                    insert into user_documents
                        (user_id, doc_type, doc_number, front_image_url, back_image_url, verification_status)
                    values (?, 'CITIZEN_ID', '123456789012', 'front.png', 'back.png', 'APPROVED'),
                           (?, 'DRIVER_LICENSE', '123456789012', 'front.png', 'back.png', 'APPROVED')
                    """, user.getId(), user.getId());
        }
        return user;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private String pdfText(byte[] pdf) throws IOException {
        PdfReader reader = new PdfReader(pdf);
        try {
            var extractor = new PdfTextExtractor(reader);
            var text = new StringBuilder();
            for (int page = 1; page <= reader.getNumberOfPages(); page++) {
                text.append(extractor.getTextFromPage(page)).append('\n');
            }
            return text.toString();
        } finally {
            reader.close();
        }
    }
}

