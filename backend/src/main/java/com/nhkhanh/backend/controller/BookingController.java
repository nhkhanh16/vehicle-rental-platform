package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.BookingPrice;
import com.nhkhanh.backend.dto.BookingRequest;
import com.nhkhanh.backend.dto.BookingResponse;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.BookingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/bookings")
@RequiredArgsConstructor
@Tag(name = "Bookings", description = "Báo giá, giữ lịch và quản lý đơn thuê của khách")
public class BookingController {
    private final BookingService bookingService;

    @PostMapping("/quote")
    @Operation(summary = "Kiểm tra lịch và tính giá thuê")
    public BookingPrice quote(@Valid @RequestBody BookingRequest request) {
        return bookingService.quote(request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    public BookingResponse create(@AuthenticationPrincipal UserPrincipal principal,
                                  @Valid @RequestBody BookingRequest request) {
        return bookingService.create(principal.user(), request);
    }

    @GetMapping
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    public List<BookingResponse> listMine(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.listMine(principal.user().getId());
    }

    @GetMapping("/{id}")
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    public BookingResponse getForParticipant(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return bookingService.getForParticipant(principal.user(), id);
    }

    @PostMapping("/{id}/cancel")
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    public BookingResponse cancelMine(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return bookingService.cancelMine(principal.user().getId(), id);
    }
}

