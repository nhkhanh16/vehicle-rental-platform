package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AdminUserRequest(
        @NotBlank(message = "Vui lòng nhập họ tên.") @Size(max = 120) String fullName,
        @Pattern(regexp = "0[0-9]{9}", message = "Số điện thoại phải có 10 chữ số, bắt đầu bằng 0.") String phone,
        @Email(message = "Email không hợp lệ.") @Size(max = 150) String email,
        @NotNull(message = "Vui lòng chọn vai trò.") UserRole role,
        @Size(max = 72) String password
) {
    public AdminUserRequest {
        fullName = fullName == null ? null : fullName.strip();
        phone = phone == null || phone.isBlank() ? null : phone.strip();
        email = email == null || email.isBlank() ? null : email.strip();
    }

    @Override
    public String toString() {
        return "AdminUserRequest[role=" + role + "]";
    }
}
