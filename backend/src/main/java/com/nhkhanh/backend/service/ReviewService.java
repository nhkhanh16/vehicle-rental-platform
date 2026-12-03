package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.ReviewRequest;
import com.nhkhanh.backend.dto.ReviewResponse;
import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.Review;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.ReviewRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReviewService {
    private final BookingRepository bookings;
    private final ReviewRepository reviews;
    private final VehicleRepository vehicles;
    private final NotificationService notifications;

    @Transactional
    public ReviewResponse create(Long bookingId, User reviewer, ReviewRequest request) {
        Booking booking = bookings.findForUpdate(bookingId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        if (!booking.getRenter().getId().equals(reviewer.getId())) {
            throw new AccessDeniedException("Only the renter can review this trip");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new BookingConflictException("Only completed trips can be reviewed");
        }
        if (reviews.existsByBookingIdAndReviewerId(bookingId, reviewer.getId())) {
            throw new BookingConflictException("This trip has already been reviewed");
        }

        Review review = reviews.save(new Review(booking, booking.getRenter(), booking.getVehicle().getHost(),
                booking.getVehicle(), request.rating(), request.comment().strip(), LocalDateTime.now()));
        notifications.create(booking.getVehicle().getHost(), "REVIEW", "Bạn nhận được đánh giá chuyến đi",
                "Khách thuê đã gửi đánh giá cho chuyến đi " + booking.getBookingCode() + ".",
                "BOOKING", booking.getId());
        return ReviewResponse.fromEntity(review);
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> listForVehicle(Long vehicleId) {
        if (!vehicles.existsById(vehicleId)) {
            throw new ResourceNotFoundException("Vehicle not found with id: " + vehicleId);
        }
        return reviews.findAllByVehicleIdAndPublishedTrueOrderByCreatedAtDescIdDesc(vehicleId).stream()
                .map(ReviewResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReviewResponse findForBooking(Long bookingId, User viewer) {
        Booking booking = bookings.findById(bookingId).orElseThrow(() -> bookingNotFound(bookingId));
        if (!booking.getRenter().getId().equals(viewer.getId())
                && !booking.getVehicle().getHost().getId().equals(viewer.getId())) {
            throw bookingNotFound(bookingId);
        }
        return reviews.findFirstByBookingIdAndPublishedTrue(bookingId)
                .map(ReviewResponse::fromEntity)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found for booking: " + bookingId));
    }

    private ResourceNotFoundException bookingNotFound(Long id) {
        return new ResourceNotFoundException("Booking not found with id: " + id);
    }
}
