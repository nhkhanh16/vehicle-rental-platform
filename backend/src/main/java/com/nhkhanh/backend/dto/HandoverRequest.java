package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.HandoverRecord;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record HandoverRequest(
        @NotNull HandoverRecord.Type type,
        @NotNull @PositiveOrZero Integer odoReading,
        @NotNull @PositiveOrZero @Max(100) Integer fuelLevelPct,
        @Size(max = 500) String conditionNotes
) {
}
