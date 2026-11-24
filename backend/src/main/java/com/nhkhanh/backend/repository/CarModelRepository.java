package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.CarModel;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CarModelRepository extends JpaRepository<CarModel, Long> {

    boolean existsByBrandNameAndModelNameAndTransmissionAndFuelType(
            String brandName, String modelName, TransmissionType transmission, FuelType fuelType);

    boolean existsByBrandNameAndModelNameAndTransmissionAndFuelTypeAndIdNot(
            String brandName, String modelName, TransmissionType transmission, FuelType fuelType, Long id);
}
