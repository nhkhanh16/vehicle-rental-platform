package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.PaymentTransaction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminTransactionResponse(
        Long id,
        Long bookingId,
        String bookingCode,
        Long userId,
        String userName,
        String type,
        PaymentTransaction.Gateway gateway,
        BigDecimal amount,
        PaymentTransaction.Status status,
        String gatewayTransactionId,
        String idempotencyKey,
        LocalDateTime createdAt
) {
    public static String toPublicType(PaymentTransaction.Type type) {
        return switch (type) {
            case RESERVATION_PAYMENT -> "DEPOSIT";
            case RESERVATION_REFUND -> "REFUND";
            case HOST_PAYOUT -> "HOST_PAYOUT";
        };
    }

    public static AdminTransactionResponse fromEntity(PaymentTransaction tx) {
        return new AdminTransactionResponse(
                tx.getId(),
                tx.getBooking().getId(),
                tx.getBooking().getBookingCode(),
                tx.getUser().getId(),
                tx.getUser().getFullName(),
                toPublicType(tx.getType()),
                tx.getGateway(),
                tx.getAmount(),
                tx.getStatus(),
                tx.getGatewayTransactionId(),
                tx.getIdempotencyKey(),
                tx.getCreatedAt()
        );
    }
}
