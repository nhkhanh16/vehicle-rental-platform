package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.VehiclePricingRule;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VehiclePricingResponse {
    private BigDecimal baseDailyPrice;
    private BigDecimal weekendSurchargePct;
    private Integer dailyKmLimit;
    private BigDecimal extraKmFee;
    private BigDecimal overtimeHourlyFee;
    private BigDecimal deliveryFeePerKm;
    private Integer maxDeliveryKm;
    private BigDecimal reservationDepositPct;
    private LocalDateTime updatedAt;

    public static VehiclePricingResponse fromEntity(VehiclePricingRule rule) {
        if (rule == null) {
            return null;
        }
        return VehiclePricingResponse.builder()
                .baseDailyPrice(rule.getBaseDailyPrice())
                .weekendSurchargePct(rule.getWeekendSurchargePct())
                .dailyKmLimit(rule.getDailyKmLimit())
                .extraKmFee(rule.getExtraKmFee())
                .overtimeHourlyFee(rule.getOvertimeHourlyFee())
                .deliveryFeePerKm(rule.getDeliveryFeePerKm())
                .maxDeliveryKm(rule.getMaxDeliveryKm())
                .reservationDepositPct(rule.getReservationDepositPct())
                .updatedAt(rule.getUpdatedAt())
                .build();
    }
}
