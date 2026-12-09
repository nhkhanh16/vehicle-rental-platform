package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "rental_contracts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RentalContract {
    public enum CollateralType { CASH, MOTORBIKE_AND_REG, NONE }
    public enum Status { DRAFT, HOST_CONFIRMED, SIGNED, VOIDED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false, unique = true)
    private Booking booking;

    @Column(name = "contract_code", nullable = false, unique = true, length = 30)
    private String contractCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "collateral_type", nullable = false, length = 30)
    private CollateralType collateralType;

    @Column(name = "collateral_note", length = 500)
    private String collateralNote;

    @Column(name = "host_confirmed_at")
    private LocalDateTime hostConfirmedAt;

    @Column(name = "renter_confirmed_at")
    private LocalDateTime renterConfirmedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private Status status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public RentalContract(Booking booking, CollateralType collateralType, String collateralNote, LocalDateTime createdAt) {
        this.booking = booking;
        this.contractCode = "HD-" + booking.getId();
        this.collateralType = collateralType;
        this.collateralNote = collateralNote;
        this.status = Status.DRAFT;
        this.createdAt = createdAt;
    }

    public void confirmByHost(LocalDateTime now) {
        hostConfirmedAt = now;
        updateStatus();
    }

    public void confirmByRenter(LocalDateTime now) {
        renterConfirmedAt = now;
        updateStatus();
    }

    public boolean canSharePhoneNumbers() {
        return status == Status.SIGNED
                && (booking.getStatus() == BookingStatus.CONFIRMED || booking.getStatus() == BookingStatus.IN_PROGRESS);
    }

    private void updateStatus() {
        if (hostConfirmedAt != null) {
            status = renterConfirmedAt != null ? Status.SIGNED : Status.HOST_CONFIRMED;
        }
    }
}
