package com.nhkhanh.backend.ai.tools;

import com.nhkhanh.backend.dto.FeatureResponse;
import com.nhkhanh.backend.dto.PublicVehicleResponse;
import com.nhkhanh.backend.dto.VehiclePricingResponse;

import java.math.BigDecimal;
import java.util.List;

/**
 * Compact, privacy-safe vehicle summary returned by AI tools to minimize token usage
 * and avoid exposing internal identifiers or personal information.
 */
public record AiVehicleSummary(
        Long id,
        String brandName,
        String modelName,
        String bodyType,
        Integer seats,
        String transmission,
        String fuelType,
        Integer manufactureYear,
        String color,
        String district,
        String city,
        String hostName,
        Integer hostReputation,
        BigDecimal baseDailyPriceVnd,
        BigDecimal weekendSurchargePct,
        Integer dailyKmLimit,
        BigDecimal extraKmFeeVnd,
        BigDecimal overtimeHourlyFeeVnd,
        BigDecimal deliveryFeePerKmVnd,
        Integer maxDeliveryKm,
        BigDecimal reservationDepositPct,
        List<String> features,
        String description,
        String detailPagePath
) {
    public static AiVehicleSummary fromPublicVehicle(PublicVehicleResponse v, boolean includeDescription) {
        VehiclePricingResponse p = v.pricing();
        return new AiVehicleSummary(
                v.id(),
                v.brandName(),
                v.modelName(),
                v.bodyType() != null ? v.bodyType().name() : null,
                v.seats(),
                v.transmission() != null ? v.transmission().name() : null,
                v.fuelType() != null ? v.fuelType().name() : null,
                v.manufactureYear(),
                v.color(),
                v.district(),
                v.city(),
                v.hostName(),
                v.hostReputation(),
                p != null ? p.getBaseDailyPrice() : null,
                p != null ? p.getWeekendSurchargePct() : null,
                p != null ? p.getDailyKmLimit() : null,
                p != null ? p.getExtraKmFee() : null,
                p != null ? p.getOvertimeHourlyFee() : null,
                p != null ? p.getDeliveryFeePerKm() : null,
                p != null ? p.getMaxDeliveryKm() : null,
                p != null ? p.getReservationDepositPct() : null,
                v.features() != null ? v.features().stream().map(FeatureResponse::getName).toList() : List.of(),
                includeDescription ? v.description() : null,
                "/vehicles/" + v.id()
        );
    }
}
