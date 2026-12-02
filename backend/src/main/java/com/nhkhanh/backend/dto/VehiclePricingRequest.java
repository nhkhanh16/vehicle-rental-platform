package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VehiclePricingRequest {

    @NotNull(message = "Base daily price is required")
    @DecimalMin(value = "0.01", message = "Base daily price must be greater than 0")
    private BigDecimal baseDailyPrice;

    @DecimalMin(value = "0.00", message = "Weekend surcharge percentage must be non-negative")
    private BigDecimal weekendSurchargePct;

    @Min(value = 1, message = "Daily km limit must be at least 1")
    private Integer dailyKmLimit;

    @DecimalMin(value = "0.00", message = "Extra km fee must be non-negative")
    private BigDecimal extraKmFee;

    @DecimalMin(value = "0.00", message = "Overtime hourly fee must be non-negative")
    private BigDecimal overtimeHourlyFee;

    @DecimalMin(value = "0.00", message = "Delivery fee per km must be non-negative")
    private BigDecimal deliveryFeePerKm;

    @Min(value = 0, message = "Max delivery km must be non-negative")
    private Integer maxDeliveryKm;

    @DecimalMin(value = "0.00", message = "Reservation deposit percentage must be between 0 and 100")
    @DecimalMax(value = "100.00", message = "Reservation deposit percentage must be between 0 and 100")
    private BigDecimal reservationDepositPct;
}
