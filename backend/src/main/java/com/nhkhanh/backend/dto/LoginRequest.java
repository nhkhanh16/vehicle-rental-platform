package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Size(max = 20) String phone,
        @NotBlank @Size(max = 72) String password
) {
    public LoginRequest {
        if (phone != null) {
            phone = phone.strip();
        }
    }

    @Override
    public String toString() {
        return "LoginRequest";
    }
}
