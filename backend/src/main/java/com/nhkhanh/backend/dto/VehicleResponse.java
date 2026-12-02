package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.entity.VehicleStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VehicleResponse {

    private Long id;
    private Long hostId;
    private String hostName;
    private Integer hostReputation;

    private Long modelId;
    private String brandName;
    private String modelName;
    private BodyType bodyType;
    private Integer seats;
    private TransmissionType transmission;
    private FuelType fuelType;

    private String licensePlate;
    private Integer manufactureYear;
    private String color;
    private String description;
    private Double lat;
    private Double lng;
    private String addressText;
    private String district;
    private String city;
    private Integer currentOdo;
    private VehicleStatus status;
    private Long reviewedById;
    private String rejectionReason;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    private List<VehicleImageResponse> images;
    private List<FeatureResponse> features;
    private VehiclePricingResponse pricing;

    public static VehicleResponse fromEntity(Vehicle vehicle) {
        return VehicleResponse.builder()
                .id(vehicle.getId())
                .hostId(vehicle.getHost().getId())
                .hostName(vehicle.getHost().getFullName())
                .hostReputation(vehicle.getHost().getReputationScore())
                .modelId(vehicle.getCarModel().getId())
                .brandName(vehicle.getCarModel().getBrandName())
                .modelName(vehicle.getCarModel().getModelName())
                .bodyType(vehicle.getCarModel().getBodyType())
                .seats(vehicle.getCarModel().getSeats())
                .transmission(vehicle.getCarModel().getTransmission())
                .fuelType(vehicle.getCarModel().getFuelType())
                .licensePlate(vehicle.getLicensePlate())
                .manufactureYear(vehicle.getManufactureYear())
                .color(vehicle.getColor())
                .description(vehicle.getDescription())
                .lat(vehicle.getLat())
                .lng(vehicle.getLng())
                .addressText(vehicle.getAddressText())
                .district(vehicle.getDistrict())
                .city(vehicle.getCity())
                .currentOdo(vehicle.getCurrentOdo())
                .status(vehicle.getStatus())
                .reviewedById(vehicle.getReviewedBy() != null ? vehicle.getReviewedBy().getId() : null)
                .rejectionReason(vehicle.getRejectionReason())
                .createdAt(vehicle.getCreatedAt())
                .updatedAt(vehicle.getUpdatedAt())
                .images(vehicle.getImages().stream().map(VehicleImageResponse::fromEntity).toList())
                .features(vehicle.getFeatures().stream().map(FeatureResponse::fromEntity).toList())
                .pricing(VehiclePricingResponse.fromEntity(vehicle.getPricingRule()))
                .build();
    }
}
