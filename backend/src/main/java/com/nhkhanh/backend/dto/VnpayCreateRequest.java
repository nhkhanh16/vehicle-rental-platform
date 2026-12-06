package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record VnpayCreateRequest(
        @NotNull @Positive Long bookingId
) {
}
