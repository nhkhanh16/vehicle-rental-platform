package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record HostEnrollmentRequest(
        @NotBlank(message = "Vui lòng nhập họ tên.")
        @Size(max = 120, message = "Họ tên tối đa 120 ký tự.") String fullName,
        @NotBlank(message = "Vui lòng nhập số điện thoại.")
        @Pattern(regexp = "0[0-9]{9}", message = "Số điện thoại phải có 10 chữ số và bắt đầu bằng 0.") String phone,
        @NotBlank(message = "Vui lòng nhập địa chỉ liên hệ.")
        @Size(max = 300, message = "Địa chỉ tối đa 300 ký tự.") String deliveryAddress
) {
    public HostEnrollmentRequest {
        fullName = fullName == null ? null : fullName.strip();
        phone = phone == null ? null : phone.strip();
        deliveryAddress = deliveryAddress == null ? null : deliveryAddress.strip();
    }
}
