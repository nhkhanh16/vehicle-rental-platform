package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BookingStatus;

import java.time.LocalDate;
import java.util.List;

public record BookingStatisticsResponse(LocalDate throughDate, List<DailyCount> counts) {
    public record DailyCount(LocalDate date, BookingStatus status, long total) {
    }
}
