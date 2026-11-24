package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "car_models", uniqueConstraints = {
        @UniqueConstraint(name = "car_models_brand_name_model_name_transmission_fuel_type_key",
                columnNames = {"brand_name", "model_name", "transmission", "fuel_type"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CarModel {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "brand_name", length = 80, nullable = false)
    private String brandName;

    @Column(name = "model_name", length = 80, nullable = false)
    private String modelName;

    @Enumerated(EnumType.STRING)
    @Column(name = "body_type", length = 30, nullable = false)
    private BodyType bodyType;

    @Column(name = "seats", nullable = false)
    private Integer seats;

    @Enumerated(EnumType.STRING)
    @Column(name = "transmission", length = 20, nullable = false)
    private TransmissionType transmission;

    @Enumerated(EnumType.STRING)
    @Column(name = "fuel_type", length = 20, nullable = false)
    private FuelType fuelType;
}
