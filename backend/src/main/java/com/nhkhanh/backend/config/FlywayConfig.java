package com.nhkhanh.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.flyway.autoconfigure.FlywayConfigurationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;

@Configuration(proxyBeanMethods = false)
public class FlywayConfig {
    @Bean
    FlywayConfigurationCustomizer demoAccountPassword(@Value("${DEMO_SEED_PASSWORD:}") String password) {
        if (!password.isBlank() && (password.length() < 8 || password.getBytes(StandardCharsets.UTF_8).length > 72)) {
            throw new IllegalArgumentException("DEMO_SEED_PASSWORD must contain at least 8 characters and at most 72 UTF-8 bytes");
        }

        String hash = password.isBlank() ? "" : new BCryptPasswordEncoder().encode(password);
        return configuration -> {
            var placeholders = new HashMap<>(configuration.getPlaceholders());
            placeholders.put("demo_password_hash", hash);
            configuration.placeholders(placeholders);
        };
    }
}
