package com.nhkhanh.backend;

import com.nhkhanh.backend.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.notifications.relay-enabled=false")
@AutoConfigureMockMvc
class BackendApplicationTests {
    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private JwtService jwt;

    @Test
    void paymentSimulationEndpointsAreUnavailable() throws Exception {
        mvc.perform(post("/api/v1/payments").header(HttpHeaders.AUTHORIZATION, demoToken("0900000004"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"bookingId\":1,\"gateway\":\"MOCK\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/payments/mock").header(HttpHeaders.AUTHORIZATION, demoToken("0900000004"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"bookingId\":1}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/payments/1/mock-confirm").header(HttpHeaders.AUTHORIZATION, demoToken("0900000001")))
                .andExpect(status().isForbidden());
    }

    private String demoToken(String phone) {
        Long userId = jdbc.queryForObject("""
                select u.id from users u join accounts a on a.id = u.account_id where a.phone = ?
                """, Long.class, phone);
        return "Bearer " + jwt.generateToken(userId);
    }
}
