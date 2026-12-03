package com.nhkhanh.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VehicleRequest {

    @NotNull(message = "Car model ID is required")
    private Long modelId;

    @NotBlank(message = "License plate must not be blank")
    @Size(max = 20, message = "License plate cannot exceed 20 characters")
    private String licensePlate;

    @NotNull(message = "Manufacture year is required")
    @Min(value = 1990, message = "Manufacture year must be at least 1990")
    @Max(value = 2100, message = "Manufacture year cannot exceed 2100")
    private Integer manufactureYear;

    @NotBlank(message = "Color must not be blank")
    @Size(max = 40, message = "Color cannot exceed 40 characters")
    private String color;

    private String description;

    @NotNull(message = "Latitude is required")
    private Double lat;

    @NotNull(message = "Longitude is required")
    private Double lng;

    @NotBlank(message = "Address text must not be blank")
    @Size(max = 300, message = "Address text cannot exceed 300 characters")
    private String addressText;

    @NotBlank(message = "District must not be blank")
    @Size(max = 100, message = "District cannot exceed 100 characters")
    private String district;

    @NotBlank(message = "City must not be blank")
    @Size(max = 100, message = "City cannot exceed 100 characters")
    private String city;

    @Min(value = 0, message = "Current ODO must be non-negative")
    private Integer currentOdo;

    private List<Long> featureIds;

    @Valid
    private List<VehicleImageRequest> images;

    @NotNull(message = "Pricing rule is required")
    @Valid
    private VehiclePricingRequest pricing;
}
