package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank
        @Pattern(regexp = "^0\\d{9}$", message = "Phone number must be 10 digits starting with 0")
        String phone,
        @NotBlank @Size(max = 120) String fullName,
        @NotBlank @Size(min = 8, max = 72) String password,
        @NotBlank @Size(min = 8, max = 72) String confirmPassword,
        UserRole role
) {
    public RegisterRequest {
        if (phone != null) {
            phone = phone.strip();
        }
        if (fullName != null) {
            fullName = fullName.strip();
        }
    }

    @Override
    public String toString() {
        return "RegisterRequest[role=" + role + "]";
    }
}
