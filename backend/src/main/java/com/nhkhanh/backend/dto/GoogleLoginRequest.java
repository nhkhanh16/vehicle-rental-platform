package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record GoogleLoginRequest(
        @NotBlank String idToken
) {
    public GoogleLoginRequest {
        if (idToken != null) {
            idToken = idToken.strip();
        }
    }

    @Override
    public String toString() {
        return "GoogleLoginRequest";
    }
}
