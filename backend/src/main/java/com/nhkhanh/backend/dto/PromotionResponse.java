package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.Promotion;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PromotionResponse(
        Long id, String code, Promotion.DiscountType discountType, BigDecimal discountValue,
        BigDecimal maxDiscountAmount, BigDecimal minOrderValue, LocalDateTime validFrom,
        LocalDateTime validTo, int usageLimit, long usedCount, boolean isActive
) {
    public static PromotionResponse fromEntity(Promotion promotion, long usedCount) {
        return new PromotionResponse(promotion.getId(), promotion.getCode(), promotion.getDiscountType(),
                promotion.getDiscountValue(), promotion.getMaxDiscountAmount(), promotion.getMinOrderValue(),
                promotion.getValidFrom(), promotion.getValidTo(), promotion.getUsageLimit(), usedCount,
                promotion.isActive());
    }
}
