package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.BookingStatisticsResponse;
import com.nhkhanh.backend.service.BookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/booking-statistics")
@RequiredArgsConstructor
public class AdminBookingStatisticsController {
    private final BookingService bookings;

    @GetMapping
    public BookingStatisticsResponse list() {
        return bookings.getStatistics();
    }
}
