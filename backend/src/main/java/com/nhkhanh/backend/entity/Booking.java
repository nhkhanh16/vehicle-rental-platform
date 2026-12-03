package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "bookings")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_code", nullable = false, unique = true, length = 30)
    private String bookingCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "renter_id", nullable = false)
    private User renter;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_id", nullable = false)
    private Vehicle vehicle;

    @Column(name = "pickup_time", nullable = false)
    private LocalDateTime pickupTime;

    @Column(name = "return_time", nullable = false)
    private LocalDateTime returnTime;

    @Column(name = "actual_return_time")
    private LocalDateTime actualReturnTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_type", nullable = false, length = 20)
    private DeliveryType deliveryType;

    @Column(name = "rental_subtotal", precision = 15, scale = 2, nullable = false)
    private BigDecimal rentalSubtotal;

    @Column(name = "weekend_surcharge", precision = 15, scale = 2, nullable = false)
    private BigDecimal weekendSurcharge;

    @Column(name = "delivery_fee", precision = 15, scale = 2, nullable = false)
    private BigDecimal deliveryFee;

    @Column(name = "discount_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal discountAmount;

    @Column(name = "platform_fee", precision = 15, scale = 2, nullable = false)
    private BigDecimal platformFee;

    @Column(name = "total_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal totalAmount;

    @Column(name = "online_hold_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal onlineHoldAmount;

    @Column(name = "direct_pay_amount", precision = 15, scale = 2, nullable = false)
    private BigDecimal directPayAmount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private BookingStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public Booking(String bookingCode, User renter, Vehicle vehicle, LocalDateTime pickupTime,
                   LocalDateTime returnTime, BigDecimal rentalSubtotal, BigDecimal weekendSurcharge,
                   BigDecimal platformFee, BigDecimal totalAmount, BigDecimal onlineHoldAmount,
                   BigDecimal directPayAmount, LocalDateTime createdAt) {
        this.bookingCode = bookingCode;
        this.renter = renter;
        this.vehicle = vehicle;
        this.pickupTime = pickupTime;
        this.returnTime = returnTime;
        this.deliveryType = DeliveryType.SELF_PICKUP;
        this.rentalSubtotal = rentalSubtotal;
        this.weekendSurcharge = weekendSurcharge;
        this.deliveryFee = BigDecimal.ZERO.setScale(2);
        this.discountAmount = BigDecimal.ZERO.setScale(2);
        this.platformFee = platformFee;
        this.totalAmount = totalAmount;
        this.onlineHoldAmount = onlineHoldAmount;
        this.directPayAmount = directPayAmount;
        this.status = BookingStatus.PENDING_PAYMENT;
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
    }

    public void cancel(LocalDateTime now) {
        status = BookingStatus.CANCELLED;
        updatedAt = now;
    }

    public void confirmDeposit(LocalDateTime now) {
        status = BookingStatus.CONFIRMED;
        updatedAt = now;
    }

    public void startTrip(LocalDateTime now) {
        status = BookingStatus.IN_PROGRESS;
        updatedAt = now;
    }

    public void completeTrip(LocalDateTime returnedAt, LocalDateTime now) {
        status = BookingStatus.COMPLETED;
        actualReturnTime = returnedAt;
        updatedAt = now;
    }
}

