package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.VehicleStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class VehicleStatusUpdateRequest {

    @NotNull(message = "Status is required")
    private VehicleStatus status;
}
