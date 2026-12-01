package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.CarModelRequest;
import com.nhkhanh.backend.dto.CarModelResponse;
import com.nhkhanh.backend.service.CarModelService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/car-models")
@RequiredArgsConstructor
@Tag(name = "Car Models", description = "Quản lý danh mục dòng xe (Car Models)")
public class CarModelController {

    private final CarModelService carModelService;

    @GetMapping
    @Operation(summary = "Lấy danh sách tất cả các dòng xe")
    public ResponseEntity<List<CarModelResponse>> getAllCarModels() {
        return ResponseEntity.ok(carModelService.getAllCarModels());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Lấy thông tin chi tiết một dòng xe theo ID")
    public ResponseEntity<CarModelResponse> getCarModelById(@PathVariable Long id) {
        return ResponseEntity.ok(carModelService.getCarModelById(id));
    }

    @PostMapping
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    @Operation(summary = "Thêm mới một dòng xe")
    public ResponseEntity<CarModelResponse> createCarModel(@Valid @RequestBody CarModelRequest request) {
        CarModelResponse response = carModelService.createCarModel(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    @Operation(summary = "Cập nhật thông tin dòng xe theo ID")
    public ResponseEntity<CarModelResponse> updateCarModel(
            @PathVariable Long id,
            @Valid @RequestBody CarModelRequest request) {
        return ResponseEntity.ok(carModelService.updateCarModel(id, request));
    }

    @DeleteMapping("/{id}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    @Operation(summary = "Xóa dòng xe theo ID")
    public ResponseEntity<Void> deleteCarModel(@PathVariable Long id) {
        carModelService.deleteCarModel(id);
        return ResponseEntity.noContent().build();
    }
}
