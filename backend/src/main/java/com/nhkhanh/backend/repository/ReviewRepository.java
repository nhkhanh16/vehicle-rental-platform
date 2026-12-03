package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.Review;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    boolean existsByBookingIdAndReviewerId(Long bookingId, Long reviewerId);

    @EntityGraph(attributePaths = {"reviewer", "targetUser", "vehicle"})
    List<Review> findAllByVehicleIdAndPublishedTrueOrderByCreatedAtDescIdDesc(Long vehicleId);

    @EntityGraph(attributePaths = {"reviewer", "targetUser", "vehicle"})
    Optional<Review> findByBookingIdAndReviewerId(Long bookingId, Long reviewerId);

    @EntityGraph(attributePaths = {"reviewer", "targetUser", "vehicle"})
    Optional<Review> findFirstByBookingIdAndPublishedTrue(Long bookingId);
}
