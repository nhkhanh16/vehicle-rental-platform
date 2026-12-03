package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.DeliveryType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;

public record BookingRequest(
        @NotNull @Positive Long vehicleId,
        @NotNull LocalDateTime pickupTime,
        @NotNull LocalDateTime returnTime,
        DeliveryType deliveryType
) {
}

