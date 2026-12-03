package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.Review;

import java.time.LocalDateTime;

public record ReviewResponse(
        Long id,
        Long bookingId,
        Long reviewerId,
        String reviewerName,
        Long targetUserId,
        Long vehicleId,
        int rating,
        String comment,
        LocalDateTime createdAt
) {
    public static ReviewResponse fromEntity(Review review) {
        return new ReviewResponse(
                review.getId(),
                review.getBooking().getId(),
                review.getReviewer().getId(),
                review.getReviewer().getFullName(),
                review.getTargetUser().getId(),
                review.getVehicle() == null ? null : review.getVehicle().getId(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt()
        );
    }
}
