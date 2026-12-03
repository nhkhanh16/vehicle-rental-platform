package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;

import java.time.LocalDateTime;

public record VehicleBlockResponse(
        Long id, Long vehicleId, Long bookingId, LocalDateTime startTime, LocalDateTime endTime,
        AvailabilityBlockReason reason, LocalDateTime expiresAt
) {
    public static VehicleBlockResponse fromEntity(VehicleAvailabilityBlock block) {
        Long bookingId = block.getBlockReason() == AvailabilityBlockReason.BOOKING_CONFIRMED && block.getBooking() != null
                ? block.getBooking().getId() : null;
        return new VehicleBlockResponse(block.getId(), block.getVehicle().getId(), bookingId,
                block.getStartTime(), block.getEndTime(), block.getBlockReason(), block.getExpiresAt());
    }
}
