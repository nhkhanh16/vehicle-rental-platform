package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.Promotion.DiscountType;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PromotionRequest(
        @NotBlank @Size(max = 30) String code,
        @NotNull DiscountType discountType,
        @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal discountValue,
        @Positive @Digits(integer = 13, fraction = 2) BigDecimal maxDiscountAmount,
        @NotNull @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal minOrderValue,
        LocalDateTime validFrom,
        @NotNull LocalDateTime validTo,
        @NotNull @Positive Integer usageLimit,
        Boolean isActive
) {
}
