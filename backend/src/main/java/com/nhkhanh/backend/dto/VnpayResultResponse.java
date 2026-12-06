package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.PaymentTransaction;

import java.math.BigDecimal;

public record VnpayResultResponse(
        Long paymentId,
        Long bookingId,
        BookingStatus bookingStatus,
        PaymentTransaction.Status paymentStatus,
        String txnRef,
        String gatewayTransactionId,
        BigDecimal amount,
        String responseCode,
        String message
) {
}
