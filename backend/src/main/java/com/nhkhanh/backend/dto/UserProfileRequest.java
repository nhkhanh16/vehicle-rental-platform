package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UserProfileRequest(
        @NotBlank(message = "Vui lòng nhập họ tên.")
        @Size(max = 120, message = "Họ tên tối đa 120 ký tự.") String fullName,
        @Email(message = "Email liên hệ không hợp lệ.")
        @Size(max = 150, message = "Email tối đa 150 ký tự.") String email,
        @Pattern(regexp = "0[0-9]{9}", message = "Số điện thoại phải có 10 chữ số và bắt đầu bằng 0.") String phone,
        @Size(max = 300, message = "Địa chỉ tối đa 300 ký tự.") String deliveryAddress,
        Boolean removeAvatar
) {
    public UserProfileRequest {
        fullName = clean(fullName);
        email = clean(email);
        phone = clean(phone);
        deliveryAddress = clean(deliveryAddress);
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    public boolean removesAvatar() {
        return Boolean.TRUE.equals(removeAvatar);
    }
}
