package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "vehicle_availability_blocks")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class VehicleAvailabilityBlock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_id", nullable = false)
    private Vehicle vehicle;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @Column(name = "start_time", nullable = false)
    private LocalDateTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalDateTime endTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "block_reason", nullable = false, length = 30)
    private AvailabilityBlockReason blockReason;

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public VehicleAvailabilityBlock(Booking booking, LocalDateTime expiresAt) {
        this.vehicle = booking.getVehicle();
        this.booking = booking;
        this.startTime = booking.getPickupTime();
        this.endTime = booking.getReturnTime();
        this.blockReason = AvailabilityBlockReason.BOOKING_HOLD;
        this.expiresAt = expiresAt;
        this.createdAt = booking.getCreatedAt();
    }

    public VehicleAvailabilityBlock(Vehicle vehicle, LocalDateTime startTime, LocalDateTime endTime,
                                    AvailabilityBlockReason reason, LocalDateTime createdAt) {
        this.vehicle = vehicle;
        this.startTime = startTime;
        this.endTime = endTime;
        this.blockReason = reason;
        this.createdAt = createdAt;
    }

    public void confirmReservation() {
        blockReason = AvailabilityBlockReason.BOOKING_CONFIRMED;
        expiresAt = null;
    }
}

