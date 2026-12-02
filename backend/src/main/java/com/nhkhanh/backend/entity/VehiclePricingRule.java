package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "vehicle_pricing_rules")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehiclePricingRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_id", nullable = false, unique = true)
    private Vehicle vehicle;

    @Column(name = "base_daily_price", precision = 15, scale = 2, nullable = false)
    private BigDecimal baseDailyPrice;

    @Column(name = "weekend_surcharge_pct", precision = 5, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal weekendSurchargePct = BigDecimal.ZERO;

    @Column(name = "daily_km_limit", nullable = false)
    @Builder.Default
    private Integer dailyKmLimit = 300;

    @Column(name = "extra_km_fee", precision = 15, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal extraKmFee = BigDecimal.ZERO;

    @Column(name = "overtime_hourly_fee", precision = 15, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal overtimeHourlyFee = BigDecimal.ZERO;

    @Column(name = "delivery_fee_per_km", precision = 15, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal deliveryFeePerKm = BigDecimal.ZERO;

    @Column(name = "max_delivery_km", nullable = false)
    @Builder.Default
    private Integer maxDeliveryKm = 0;

    @Column(name = "reservation_deposit_pct", precision = 5, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal reservationDepositPct = new BigDecimal("30.00");

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
