package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.VehicleBlockRequest;
import com.nhkhanh.backend.dto.VehicleBlockResponse;
import com.nhkhanh.backend.dto.VehicleRequest;
import com.nhkhanh.backend.dto.VehicleResponse;
import com.nhkhanh.backend.dto.VehicleStatusUpdateRequest;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.VehicleScheduleService;
import com.nhkhanh.backend.service.VehicleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/host/vehicles")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
@Tag(name = "Host Vehicles", description = "Chủ xe đăng, sửa và cập nhật trạng thái xe của mình")
public class HostVehicleController {

    private final VehicleService vehicleService;
    private final VehicleScheduleService schedules;

    @GetMapping
    @Operation(summary = "Lấy danh sách xe thuộc chủ xe đang đăng nhập")
    public ResponseEntity<List<VehicleResponse>> getMyVehicles(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(vehicleService.getHostVehicles(principal.user()));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Xem đầy đủ thông tin xe mình")
    public VehicleResponse getMyVehicle(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return vehicleService.getHostVehicle(id, principal.user());
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Chủ xe đăng xe mới kèm bảng giá và tiện nghi")
    public ResponseEntity<VehicleResponse> createVehicle(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody VehicleRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vehicleService.createVehicle(principal.user(), request, null));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Đăng xe mới và tải lên ảnh đại diện")
    public VehicleResponse createVehicleWithPhoto(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestPart("vehicle") VehicleRequest request,
            @RequestPart("photo") MultipartFile photo
    ) {
        return vehicleService.createVehicle(principal.user(), request, photo);
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Chủ xe cập nhật thông tin và bảng giá xe của mình")
    public ResponseEntity<VehicleResponse> updateVehicle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody VehicleRequest request
    ) {
        return ResponseEntity.ok(vehicleService.updateVehicle(principal.user(), id, request, null));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Cập nhật xe của chủ xe và tải lên ảnh đại diện")
    public VehicleResponse updateVehicleWithPhoto(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestPart("vehicle") VehicleRequest request,
            @RequestPart("photo") MultipartFile photo
    ) {
        return vehicleService.updateVehicle(principal.user(), id, request, photo);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Chủ xe bật/tắt trạng thái hoạt động hoặc bảo trì cho xe đã duyệt")
    public ResponseEntity<VehicleResponse> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody VehicleStatusUpdateRequest request
    ) {
        return ResponseEntity.ok(vehicleService.updateHostVehicleStatus(principal.user(), id, request));
    }

    @GetMapping("/{id}/availability-blocks")
    public List<VehicleBlockResponse> listBlocks(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return schedules.list(principal.user().getId(), id);
    }

    @PostMapping("/{id}/availability-blocks")
    @ResponseStatus(HttpStatus.CREATED)
    public VehicleBlockResponse createBlock(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                            @Valid @RequestBody VehicleBlockRequest request) {
        return schedules.create(principal.user().getId(), id, request);
    }

    @DeleteMapping("/{id}/availability-blocks/{blockId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBlock(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id, @PathVariable Long blockId) {
        schedules.delete(principal.user().getId(), id, blockId);
    }
}
