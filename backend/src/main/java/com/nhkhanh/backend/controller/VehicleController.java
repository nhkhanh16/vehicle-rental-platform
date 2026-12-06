package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.PublicVehicleResponse;
import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.BookingService;
import com.nhkhanh.backend.service.VehicleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/vehicles")
@RequiredArgsConstructor
@Tag(name = "Vehicles (Public)", description = "Tìm kiếm và xem chi tiết xe đã được duyệt")
public class VehicleController {

    private final VehicleService vehicleService;
    private final BookingService bookingService;

    @GetMapping
    @Operation(summary = "Tìm kiếm danh sách xe đang hoạt động (ACTIVE)")
    public ResponseEntity<List<PublicVehicleResponse>> searchVehicles(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String district,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) BodyType bodyType,
            @RequestParam(required = false) TransmissionType transmission,
            @RequestParam(required = false) FuelType fuelType,
            @RequestParam(required = false) Integer minSeats,
            @RequestParam(required = false) BigDecimal maxPrice
    ) {
        return ResponseEntity.ok(vehicleService.searchActiveVehicles(
                city, district, query, bodyType, transmission, fuelType, minSeats, maxPrice
        ));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Xem chi tiết xe theo ID")
    public ResponseEntity<PublicVehicleResponse> getVehicleById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User currentUser = principal != null ? principal.user() : null;
        return ResponseEntity.ok(vehicleService.getVehicleDetail(id, currentUser));
    }

    @GetMapping("/images/{key}")
    @Operation(summary = "Xem ảnh xe đã tải lên")
    public ResponseEntity<byte[]> getImage(@PathVariable String key, @AuthenticationPrincipal UserPrincipal principal) {
        var image = vehicleService.loadImage(key, principal == null ? null : principal.user());
        return ResponseEntity.ok()
                .contentType(image.mediaType())
                .cacheControl(CacheControl.noStore())
                .body(image.bytes());
    }

    @GetMapping("/{id}/availability")
    @Operation(summary = "Kiểm tra xe còn trống trong khoảng giờ thuê theo giờ Việt Nam")
    public Map<String, Boolean> getAvailability(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime pickupTime,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime returnTime
    ) {
        return Map.of("available", bookingService.isAvailable(id, pickupTime, returnTime));
    }
}
