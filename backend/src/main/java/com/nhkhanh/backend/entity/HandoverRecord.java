package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "handover_records", uniqueConstraints = @UniqueConstraint(columnNames = {"booking_id", "handover_type"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class HandoverRecord {
    public enum Type { CHECK_IN, CHECK_OUT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @Enumerated(EnumType.STRING)
    @Column(name = "handover_type", nullable = false, length = 20)
    private Type type;

    @Column(name = "odo_reading", nullable = false)
    private int odoReading;

    @Column(name = "fuel_level_pct", nullable = false)
    private int fuelLevelPct;

    @Column(name = "condition_notes", columnDefinition = "text")
    private String conditionNotes;

    @Column(name = "host_confirmed_at")
    private LocalDateTime hostConfirmedAt;

    @Column(name = "renter_confirmed_at")
    private LocalDateTime renterConfirmedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public HandoverRecord(Booking booking, Type type, int odoReading, int fuelLevelPct,
                          String conditionNotes, LocalDateTime createdAt) {
        this.booking = booking;
        this.type = type;
        this.odoReading = odoReading;
        this.fuelLevelPct = fuelLevelPct;
        this.conditionNotes = conditionNotes;
        this.hostConfirmedAt = createdAt;
        this.createdAt = createdAt;
    }

    public void confirmByRenter(LocalDateTime now) {
        renterConfirmedAt = now;
    }
}
