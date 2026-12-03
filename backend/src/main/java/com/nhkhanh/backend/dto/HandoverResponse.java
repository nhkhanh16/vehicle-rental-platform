package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.HandoverRecord;

import java.time.LocalDateTime;

public record HandoverResponse(
        Long id, Long bookingId, HandoverRecord.Type type, int odoReading, int fuelLevelPct,
        String conditionNotes, LocalDateTime hostConfirmedAt, LocalDateTime renterConfirmedAt,
        BookingStatus bookingStatus, LocalDateTime createdAt
) {
    public static HandoverResponse fromEntity(HandoverRecord record) {
        return new HandoverResponse(record.getId(), record.getBooking().getId(), record.getType(), record.getOdoReading(),
                record.getFuelLevelPct(), record.getConditionNotes(), record.getHostConfirmedAt(),
                record.getRenterConfirmedAt(), record.getBooking().getStatus(), record.getCreatedAt());
    }
}
