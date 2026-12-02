package com.nhkhanh.backend.dto;

import java.math.BigDecimal;

public record BookingPrice(
        long days,
        BigDecimal rentalSubtotal,
        BigDecimal weekendSurcharge,
        BigDecimal deliveryFee,
        BigDecimal discountAmount,
        BigDecimal platformFee,
        BigDecimal totalAmount,
        BigDecimal onlineHoldAmount,
        BigDecimal directPayAmount
) {
}

