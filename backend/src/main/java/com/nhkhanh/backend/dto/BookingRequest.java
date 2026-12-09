package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.DeliveryType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record BookingRequest(
        @NotNull @Positive Long vehicleId,
        @NotNull LocalDateTime pickupTime,
        @NotNull LocalDateTime returnTime,
        DeliveryType deliveryType,
        @Size(max = 300) String deliveryAddress,
        Double deliveryLat,
        Double deliveryLng,
        @Size(max = 30) String promoCode
) {
}

