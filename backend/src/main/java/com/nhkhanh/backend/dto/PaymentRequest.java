package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.PaymentTransaction;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record PaymentRequest(
        @NotNull @Positive Long bookingId,
        @NotNull PaymentTransaction.Gateway gateway
) {
}
