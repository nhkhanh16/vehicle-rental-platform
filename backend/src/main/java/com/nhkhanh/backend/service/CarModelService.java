package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.CarModelRequest;
import com.nhkhanh.backend.dto.CarModelResponse;
import com.nhkhanh.backend.entity.CarModel;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.CarModelRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CarModelService {

    private final CarModelRepository carModelRepository;

    @Transactional(readOnly = true)
    public List<CarModelResponse> getAllCarModels() {
        return carModelRepository.findAll().stream()
                .map(CarModelResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public CarModelResponse getCarModelById(Long id) {
        CarModel model = carModelRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Car model not found with id: " + id));
        return CarModelResponse.fromEntity(model);
    }

    @Transactional
    public CarModelResponse createCarModel(CarModelRequest request) {
        String brand = request.getBrandName().trim();
        String model = request.getModelName().trim();

        if (carModelRepository.existsByBrandNameAndModelNameAndTransmissionAndFuelType(
                brand, model, request.getTransmission(), request.getFuelType())) {
            throw new DuplicateResourceException(String.format(
                    "Car model '%s %s' with %s transmission and %s fuel type already exists",
                    brand, model, request.getTransmission(), request.getFuelType()));
        }

        CarModel carModel = CarModel.builder()
                .brandName(brand)
                .modelName(model)
                .bodyType(request.getBodyType())
                .seats(request.getSeats())
                .transmission(request.getTransmission())
                .fuelType(request.getFuelType())
                .build();

        CarModel saved = carModelRepository.save(carModel);
        return CarModelResponse.fromEntity(saved);
    }

    @Transactional
    public CarModelResponse updateCarModel(Long id, CarModelRequest request) {
        CarModel carModel = carModelRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Car model not found with id: " + id));

        String brand = request.getBrandName().trim();
        String model = request.getModelName().trim();

        if (carModelRepository.existsByBrandNameAndModelNameAndTransmissionAndFuelTypeAndIdNot(
                brand, model, request.getTransmission(), request.getFuelType(), id)) {
            throw new DuplicateResourceException(String.format(
                    "Car model '%s %s' with %s transmission and %s fuel type already exists",
                    brand, model, request.getTransmission(), request.getFuelType()));
        }

        carModel.setBrandName(brand);
        carModel.setModelName(model);
        carModel.setBodyType(request.getBodyType());
        carModel.setSeats(request.getSeats());
        carModel.setTransmission(request.getTransmission());
        carModel.setFuelType(request.getFuelType());

        CarModel updated = carModelRepository.save(carModel);
        return CarModelResponse.fromEntity(updated);
    }

    @Transactional
    public void deleteCarModel(Long id) {
        if (!carModelRepository.existsById(id)) {
            throw new ResourceNotFoundException("Car model not found with id: " + id);
        }
        carModelRepository.deleteById(id);
    }
}
