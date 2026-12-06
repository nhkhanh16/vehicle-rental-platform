package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payment_transactions")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PaymentTransaction {
    public enum Gateway { MOCK, VNPAY }
    public enum Type { RESERVATION_PAYMENT, RESERVATION_REFUND, HOST_PAYOUT }
    public enum Status { PENDING, COMPLETED, FAILED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "tx_type", nullable = false, length = 30)
    private Type type;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Gateway gateway;

    @Column(name = "gateway_tx_id", length = 100)
    private String gatewayTransactionId;

    @Column(name = "idempotency_key", nullable = false, unique = true, length = 120)
    private String idempotencyKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public PaymentTransaction(Booking booking, Gateway gateway, String idempotencyKey, LocalDateTime createdAt) {
        this(booking, booking.getRenter(), Type.RESERVATION_PAYMENT, booking.getOnlineHoldAmount(),
                gateway, null, idempotencyKey, Status.PENDING, createdAt);
    }

    private PaymentTransaction(Booking booking, User user, Type type, BigDecimal amount,
                               Gateway gateway, String gatewayTransactionId, String idempotencyKey,
                               Status status, LocalDateTime createdAt) {
        this.booking = booking;
        this.user = user;
        this.type = type;
        this.amount = amount;
        this.gateway = gateway;
        this.gatewayTransactionId = gatewayTransactionId;
        this.idempotencyKey = idempotencyKey;
        this.status = status;
        this.createdAt = createdAt;
    }

    public static PaymentTransaction refund(Booking booking, BigDecimal amount, Gateway gateway,
                                            String gatewayTransactionId, String idempotencyKey, LocalDateTime createdAt) {
        return new PaymentTransaction(booking, booking.getRenter(), Type.RESERVATION_REFUND, amount,
                gateway, gatewayTransactionId, idempotencyKey, Status.COMPLETED, createdAt);
    }

    public static PaymentTransaction hostPayout(Booking booking, User host, BigDecimal amount,
                                                String idempotencyKey, LocalDateTime createdAt) {
        return new PaymentTransaction(booking, host, Type.HOST_PAYOUT, amount,
                Gateway.MOCK, null, idempotencyKey, Status.PENDING, createdAt);
    }

    public void complete(String gatewayTransactionId) {
        this.gatewayTransactionId = gatewayTransactionId;
        this.status = Status.COMPLETED;
    }

    public void complete(Gateway gateway, String gatewayTransactionId) {
        this.gateway = gateway;
        this.gatewayTransactionId = gatewayTransactionId;
        this.status = Status.COMPLETED;
    }

    public void fail() {
        this.status = Status.FAILED;
    }
}
