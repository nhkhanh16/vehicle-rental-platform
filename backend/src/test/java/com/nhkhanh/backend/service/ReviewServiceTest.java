package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.ReviewRequest;
import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.ReviewRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {
    @Mock
    private BookingRepository bookings;
    @Mock
    private ReviewRepository reviews;
    @Mock
    private VehicleRepository vehicles;
    @Mock
    private NotificationService notifications;
    @InjectMocks
    private ReviewService service;

    @Test
    void rejectsReviewsFromAnyoneOtherThanTheBookingRenter() {
        Booking booking = org.mockito.Mockito.mock(Booking.class);
        User renter = org.mockito.Mockito.mock(User.class);
        User otherUser = org.mockito.Mockito.mock(User.class);
        when(bookings.findForUpdate(12L)).thenReturn(Optional.of(booking));
        when(booking.getRenter()).thenReturn(renter);
        when(renter.getId()).thenReturn(3L);
        when(otherUser.getId()).thenReturn(4L);

        assertThrows(AccessDeniedException.class, () ->
                service.create(12L, otherUser, new ReviewRequest(5, "Great trip")));
        verify(reviews, never()).save(any());
        verify(notifications, never()).create(any(), any(), any(), any(), any(), any());
    }

    @Test
    void onlyAllowsReviewsForCompletedTrips() {
        Booking booking = org.mockito.Mockito.mock(Booking.class);
        User renter = org.mockito.Mockito.mock(User.class);
        when(bookings.findForUpdate(12L)).thenReturn(Optional.of(booking));
        when(booking.getRenter()).thenReturn(renter);
        when(renter.getId()).thenReturn(3L);
        when(booking.getStatus()).thenReturn(BookingStatus.IN_PROGRESS);

        assertThrows(BookingConflictException.class, () ->
                service.create(12L, renter, new ReviewRequest(5, "Great trip")));
        verify(reviews, never()).save(any());
        verify(notifications, never()).create(any(), any(), any(), any(), any(), any());
    }

    @Test
    void rejectsASecondReviewForTheSameCompletedTrip() {
        Booking booking = org.mockito.Mockito.mock(Booking.class);
        User renter = org.mockito.Mockito.mock(User.class);
        when(bookings.findForUpdate(12L)).thenReturn(Optional.of(booking));
        when(booking.getRenter()).thenReturn(renter);
        when(renter.getId()).thenReturn(3L);
        when(booking.getStatus()).thenReturn(BookingStatus.COMPLETED);
        when(reviews.existsByBookingIdAndReviewerId(12L, 3L)).thenReturn(true);

        assertThrows(BookingConflictException.class, () ->
                service.create(12L, renter, new ReviewRequest(5, "Great trip")));
        verify(reviews, never()).save(any());
        verify(notifications, never()).create(any(), any(), any(), any(), any(), any());
    }
}
