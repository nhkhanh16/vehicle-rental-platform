package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public record VehicleBlockRequest(
        @NotNull LocalDateTime startTime,
        @NotNull LocalDateTime endTime,
        @NotNull AvailabilityBlockReason reason
) {
}
