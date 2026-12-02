package com.nhkhanh.backend.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Map;
import java.util.Set;

@Service
public class GoogleApiTokenVerifier implements GoogleTokenVerifier {

    private static final String TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo?id_token={idToken}";
    private static final Set<String> VALID_ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

    private final String googleClientId;
    private final RestClient restClient;

    public GoogleApiTokenVerifier(@Value("${app.google.client-id:}") String googleClientId) {
        this.googleClientId = googleClientId == null ? "" : googleClientId.strip();
        this.restClient = RestClient.create();
    }

    @Override
    @SuppressWarnings("unchecked")
    public GoogleUserInfo verifyIdToken(String idToken) {
        if (googleClientId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Google OAuth is not configured");
        }

        Map<String, Object> payload;
        try {
            payload = restClient.get()
                    .uri(TOKENINFO_URL, idToken)
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientException ex) {
            throw new IllegalArgumentException("Invalid Google ID token");
        }

        if (payload == null) {
            throw new IllegalArgumentException("Invalid Google ID token");
        }

        String aud = asString(payload.get("aud"));
        String iss = asString(payload.get("iss"));
        String sub = asString(payload.get("sub"));
        String email = asString(payload.get("email"));
        String emailVerified = asString(payload.get("email_verified"));
        String exp = asString(payload.get("exp"));

        if (!googleClientId.equals(aud) || iss == null || !VALID_ISSUERS.contains(iss)) {
            throw new IllegalArgumentException("Google ID token audience or issuer is invalid");
        }
        if (sub == null || sub.isBlank() || email == null || email.isBlank() || !"true".equalsIgnoreCase(emailVerified)) {
            throw new IllegalArgumentException("Google account email is missing or unverified");
        }
        if (exp != null && !exp.isBlank()) {
            try {
                if (Instant.ofEpochSecond(Long.parseLong(exp)).isBefore(Instant.now())) {
                    throw new IllegalArgumentException("Google ID token has expired");
                }
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("Invalid Google ID token expiration");
            }
        }

        return new GoogleUserInfo(
                sub,
                email,
                true,
                asString(payload.get("name")),
                asString(payload.get("picture"))
        );
    }

    private String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }
}
