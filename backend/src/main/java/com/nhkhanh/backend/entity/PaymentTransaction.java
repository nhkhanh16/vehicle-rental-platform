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
    public enum Gateway { MOCK }
    public enum Type { RESERVATION_PAYMENT, RESERVATION_REFUND }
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
        this.booking = booking;
        this.user = booking.getRenter();
        this.type = Type.RESERVATION_PAYMENT;
        this.amount = booking.getOnlineHoldAmount();
        this.gateway = gateway;
        this.idempotencyKey = idempotencyKey;
        this.status = Status.PENDING;
        this.createdAt = createdAt;
    }

    public void complete(String gatewayTransactionId) {
        this.gatewayTransactionId = gatewayTransactionId;
        this.status = Status.COMPLETED;
    }

    public void fail() {
        this.status = Status.FAILED;
    }
}
