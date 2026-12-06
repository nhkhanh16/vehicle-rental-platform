package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.PaymentTransaction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record HostEarningItemResponse(
        Long bookingId,
        String bookingCode,
        String vehicleTitle,
        LocalDateTime pickupTime,
        LocalDateTime returnTime,
        BigDecimal totalAmount,
        BigDecimal onlineHoldAmount,
        BigDecimal directPayAmount,
        BigDecimal platformFee,
        BigDecimal payoutAmount,
        String payoutStatus,
        Long payoutTransactionId,
        PaymentTransaction.Gateway payoutGateway,
        String gatewayTransactionId
) {
}
