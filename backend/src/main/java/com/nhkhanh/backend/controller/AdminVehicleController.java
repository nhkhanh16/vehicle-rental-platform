package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.VehicleResponse;
import com.nhkhanh.backend.dto.VehicleReviewRequest;
import com.nhkhanh.backend.entity.VehicleStatus;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.VehicleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/vehicles")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
@Tag(name = "Admin Vehicles", description = "Quản trị viên xem danh sách và duyệt xe đối tác")
public class AdminVehicleController {

    private final VehicleService vehicleService;

    @GetMapping
    @Operation(summary = "Lấy toàn bộ danh sách xe (có thể lọc theo trạng thái)")
    public ResponseEntity<List<VehicleResponse>> listVehicles(
            @RequestParam(required = false) VehicleStatus status
    ) {
        return ResponseEntity.ok(vehicleService.listAllVehicles(status));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Xem đầy đủ thông tin xe để kiểm duyệt")
    public VehicleResponse getVehicle(@PathVariable Long id) {
        return vehicleService.getVehicleForReview(id);
    }

    @PatchMapping("/{id}/review")
    @Operation(summary = "Duyệt (ACTIVE) hoặc từ chối (REJECTED) xe đăng ký")
    public ResponseEntity<VehicleResponse> reviewVehicle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody VehicleReviewRequest request
    ) {
        return ResponseEntity.ok(vehicleService.reviewVehicle(principal.user(), id, request));
    }
}
