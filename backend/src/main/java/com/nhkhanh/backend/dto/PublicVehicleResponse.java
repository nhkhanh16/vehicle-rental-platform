package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.ImageCategory;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.entity.VehicleStatus;

import java.util.List;

public record PublicVehicleResponse(
        Long id, Long hostId, String hostName, Integer hostReputation, Long modelId, String brandName, String modelName,
        BodyType bodyType, Integer seats, TransmissionType transmission, FuelType fuelType, Integer manufactureYear,
        String color, String description, String district, String city, Integer currentOdo, VehicleStatus status,
        List<VehicleImageResponse> images, List<FeatureResponse> features, VehiclePricingResponse pricing
) {
    public static PublicVehicleResponse fromEntity(Vehicle vehicle) {
        var model = vehicle.getCarModel();
        var host = vehicle.getHost();
        var images = vehicle.getImages().stream()
                .filter(image -> image.getImageCategory() == ImageCategory.EXTERIOR
                        || image.getImageCategory() == ImageCategory.INTERIOR)
                .map(VehicleImageResponse::fromEntity).toList();
        return new PublicVehicleResponse(vehicle.getId(), host.getId(), host.getFullName(), host.getReputationScore(),
                model.getId(), model.getBrandName(), model.getModelName(), model.getBodyType(), model.getSeats(),
                model.getTransmission(), model.getFuelType(), vehicle.getManufactureYear(), vehicle.getColor(),
                vehicle.getDescription(), vehicle.getDistrict(), vehicle.getCity(), vehicle.getCurrentOdo(), vehicle.getStatus(),
                images, vehicle.getFeatures().stream().map(FeatureResponse::fromEntity).toList(),
                VehiclePricingResponse.fromEntity(vehicle.getPricingRule()));
    }
}
