package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CarModelRequest {

    @NotBlank(message = "Brand name must not be blank")
    @Size(max = 80, message = "Brand name cannot exceed 80 characters")
    private String brandName;

    @NotBlank(message = "Model name must not be blank")
    @Size(max = 80, message = "Model name cannot exceed 80 characters")
    private String modelName;

    @NotNull(message = "Body type is required")
    private BodyType bodyType;

    @NotNull(message = "Seats is required")
    @Min(value = 2, message = "Seats must be at least 2")
    @Max(value = 16, message = "Seats cannot exceed 16")
    private Integer seats;

    @NotNull(message = "Transmission is required")
    private TransmissionType transmission;

    @NotNull(message = "Fuel type is required")
    private FuelType fuelType;
}
