package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.ReviewRequest;
import com.nhkhanh.backend.dto.ReviewResponse;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ReviewController {
    private final ReviewService reviews;

    @GetMapping("/vehicles/{vehicleId}/reviews")
    public List<ReviewResponse> listForVehicle(@PathVariable Long vehicleId) {
        return reviews.listForVehicle(vehicleId);
    }

    @GetMapping("/bookings/{bookingId}/review")
    public ResponseEntity<ReviewResponse> findForBooking(
            @PathVariable Long bookingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return reviews.findForBooking(bookingId, principal.user()).map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/bookings/{bookingId}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse create(
            @PathVariable Long bookingId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ReviewRequest request
    ) {
        return reviews.create(bookingId, principal.user(), request);
    }
}
