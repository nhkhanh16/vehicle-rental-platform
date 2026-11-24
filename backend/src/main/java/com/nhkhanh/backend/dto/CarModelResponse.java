package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.CarModel;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CarModelResponse {

    private Long id;
    private String brandName;
    private String modelName;
    private BodyType bodyType;
    private Integer seats;
    private TransmissionType transmission;
    private FuelType fuelType;

    public static CarModelResponse fromEntity(CarModel model) {
        if (model == null) {
            return null;
        }
        return CarModelResponse.builder()
                .id(model.getId())
                .brandName(model.getBrandName())
                .modelName(model.getModelName())
                .bodyType(model.getBodyType())
                .seats(model.getSeats())
                .transmission(model.getTransmission())
                .fuelType(model.getFuelType())
                .build();
    }
}
