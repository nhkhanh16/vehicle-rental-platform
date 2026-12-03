package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.PaymentTransaction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentResponse(
        Long id,
        Long bookingId,
        BookingStatus bookingStatus,
        PaymentTransaction.Gateway gateway,
        BigDecimal amount,
        PaymentTransaction.Status status,
        String gatewayTransactionId,
        LocalDateTime createdAt
) {
    public static PaymentResponse fromEntity(PaymentTransaction payment) {
        var booking = payment.getBooking();
        return new PaymentResponse(payment.getId(), booking.getId(), booking.getStatus(), payment.getGateway(),
                payment.getAmount(), payment.getStatus(), payment.getGatewayTransactionId(), payment.getCreatedAt());
    }
}
