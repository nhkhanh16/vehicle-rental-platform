package com.nhkhanh.backend.config;

import com.nhkhanh.backend.dto.ErrorResponse;
import com.nhkhanh.backend.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private static final String[] CATALOG_PATHS = {
            "/api/v1/car-models", "/api/v1/car-models/**",
            "/api/v1/features", "/api/v1/features/**"
    };

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final UserDetailsService userDetailsService;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JsonMapper jsonMapper) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/",
                                "/error",
                                "/api/v1/health",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**"
                        ).permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/auth/register",
                                "/api/v1/auth/login",
                                "/api/v1/auth/admin/login",
                                "/api/v1/auth/google"
                        ).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/auth/me").authenticated()
                        .requestMatchers(HttpMethod.GET, CATALOG_PATHS).permitAll()
                        .requestMatchers(HttpMethod.HEAD, CATALOG_PATHS).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/vehicles", "/api/v1/vehicles/**").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/api/v1/vehicles", "/api/v1/vehicles/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/vehicles/{vehicleId}/reviews").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/bookings/quote").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/ai/conversations", "/api/v1/ai/chat").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/v1/maps/reverse-geocode", "/api/v1/maps/autocomplete").permitAll()
                        .requestMatchers(HttpMethod.PUT, "/api/v1/users/me/profile").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/users/me/avatar/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/users/me/kyc-documents")
                        .hasAnyRole("RENTER", "HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/users/me/kyc-documents")
                        .hasAnyRole("RENTER", "HOST")
                        .requestMatchers("/api/v1/admin/users/**", "/api/v1/admin/promotions", "/api/v1/admin/promotions/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/admin/kyc-documents/**")
                        .hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/api/v1/kyc-documents/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/bookings/{bookingId}/review")
                        .hasAnyRole("RENTER", "HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/bookings/{bookingId}/reviews").hasRole("RENTER")
                        .requestMatchers(HttpMethod.GET, "/api/v1/bookings/{bookingId}/contract",
                                "/api/v1/bookings/{bookingId}/contract/pdf",
                                "/api/v1/bookings/{bookingId}/handovers").hasAnyRole("RENTER", "HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/bookings/{bookingId}/contract/sign").hasAnyRole("RENTER", "HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/bookings/{bookingId}/contract",
                                "/api/v1/bookings/{bookingId}/handovers").hasRole("HOST")
                        .requestMatchers("/api/v1/bookings", "/api/v1/bookings/**").hasRole("RENTER")
                        .requestMatchers(HttpMethod.GET, "/api/v1/payments/config").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/payments/pending").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/v1/payments/vnpay/ipn").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/payments/vnpay/return").hasRole("RENTER")
                        .requestMatchers(HttpMethod.GET, "/api/v1/payments/host/earnings").hasRole("HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/payments").hasRole("RENTER")
                        .requestMatchers(HttpMethod.POST, "/api/v1/payments/mock").hasRole("RENTER")
                        .requestMatchers(HttpMethod.POST, "/api/v1/payments/vnpay").hasRole("RENTER")
                        .requestMatchers(HttpMethod.POST, "/api/v1/payments/host/payout-requests").hasRole("HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/payments/{id}/mock-confirm").hasRole("ADMIN")
                        .requestMatchers("/api/v1/admin/payments/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/v1/admin/booking-statistics").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers("/api/v1/host/vehicles", "/api/v1/host/vehicles/**").hasRole("HOST")
                        .requestMatchers(HttpMethod.GET, "/api/v1/host/bookings", "/api/v1/host/bookings/{id}").hasRole("HOST")
                        .requestMatchers(HttpMethod.POST, "/api/v1/host/bookings/{id}/cancel").hasRole("HOST")
                        .requestMatchers("/api/v1/admin/vehicles", "/api/v1/admin/vehicles/**").hasAnyRole("ADMIN", "STAFF")
                        .requestMatchers(HttpMethod.POST, CATALOG_PATHS).hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, CATALOG_PATHS).hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, CATALOG_PATHS).hasRole("ADMIN")
                        .anyRequest().denyAll()
                )
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, exception) -> {
                            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
                            writeError(jsonMapper, request, response, HttpStatus.UNAUTHORIZED, "Authentication required");
                        })
                        .accessDeniedHandler((request, response, exception) ->
                                writeError(jsonMapper, request, response, HttpStatus.FORBIDDEN, "Access denied"))
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    private void writeError(JsonMapper jsonMapper, HttpServletRequest request, HttpServletResponse response,
                            HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        jsonMapper.writeValue(response.getOutputStream(), ErrorResponse.of(status, message, request.getRequestURI()));
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
