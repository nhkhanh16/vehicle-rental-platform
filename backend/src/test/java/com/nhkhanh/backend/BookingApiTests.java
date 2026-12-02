package com.nhkhanh.backend;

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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class BookingApiTests {
    private static final String BOOKINGS = "/api/v1/bookings";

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

    private final List<Long> createdAccountIds = new ArrayList<>();
    private CarModel model;
    private Vehicle vehicle;
    private String hostToken;
    private String firstRenterToken;
    private String secondRenterToken;
    private LocalDateTime pickup;
    private LocalDateTime returnTime;

    @BeforeEach
    void createFixtures() {
        // Commit fixtures so that independent HTTP requests can see them.
        User host = createUser(UserRole.HOST);
        hostToken = jwt.generateToken(host.getId());
        firstRenterToken = jwt.generateToken(createUser(UserRole.RENTER).getId());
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
            jdbc.update("delete from bookings where vehicle_id = ?", vehicle.getId());
            jdbc.update("delete from vehicles where id = ?", vehicle.getId());
        }
        if (model != null) models.deleteById(model.getId());
        accounts.deleteAllById(createdAccountIds);
    }

    @Test
    void quotesCreatesListsAndCancelsAnOwnedBooking() throws Exception {
        byte[] request = bookingPayload(pickup, returnTime, "SELF_PICKUP");
        mvc.perform(post(BOOKINGS + "/quote").contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days").value(2))
                .andExpect(jsonPath("$.rentalSubtotal").value(1400000))
                .andExpect(jsonPath("$.weekendSurcharge").value(140000))
                .andExpect(jsonPath("$.platformFee").value(70000))
                .andExpect(jsonPath("$.totalAmount").value(1610000))
                .andExpect(jsonPath("$.onlineHoldAmount").value(483000))
                .andExpect(jsonPath("$.directPayAmount").value(1127000));
        availability(pickup, returnTime).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));

        var response = mvc.perform(createRequest(firstRenterToken, request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.holdActive").value(true))
                .andExpect(jsonPath("$.holdExpiresAt").isString())
                .andExpect(jsonPath("$.price.totalAmount").value(1610000))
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
        mvc.perform(createRequest(hostToken, request)).andExpect(status().isForbidden());
        availability(pickup, pickup).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/vehicles/" + vehicle.getId() + "/availability")
                        .param("pickupTime", "invalid").param("returnTime", returnTime.toString()))
                .andExpect(status().isBadRequest());
        mvc.perform(createRequest(firstRenterToken, bookingPayload(pickup, returnTime, "DELIVERY")))
                .andExpect(status().isBadRequest());
        assertThat(holdCount()).isZero();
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

    private User createUser(UserRole role) {
        Account account = accounts.save(new Account(null, null));
        User user = new User(account, "Booking Test", UUID.randomUUID() + "@example.test", null);
        Role dbRole = roles.findByName(role.name()).orElseThrow();
        user.addRole(dbRole);
        user = users.saveAndFlush(user);
        createdAccountIds.add(account.getId());
        return user;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}

