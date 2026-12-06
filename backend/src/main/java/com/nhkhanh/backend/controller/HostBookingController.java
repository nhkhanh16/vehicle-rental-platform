package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.BookingResponse;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.BookingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/host/bookings")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
@Tag(name = "Host Bookings")
public class HostBookingController {
    private final BookingService bookingService;

    @GetMapping
    @Operation(summary = "Xem các đơn đã xác nhận của xe thuộc chủ xe")
    public List<BookingResponse> list(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.listForHost(principal.user().getId());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Xem chi tiết đơn thuê của xe mình")
    public BookingResponse get(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return bookingService.getForHost(principal.user().getId(), id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Chủ xe hủy đơn đã xác nhận và tự động hoàn 100% cọc cho khách")
    public BookingResponse cancel(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return bookingService.cancelByHost(principal.user().getId(), id);
    }
}
