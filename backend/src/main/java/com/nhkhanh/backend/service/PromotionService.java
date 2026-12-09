package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.PromotionRequest;
import com.nhkhanh.backend.dto.PromotionResponse;
import com.nhkhanh.backend.entity.Promotion;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PromotionService {
    private final PromotionRepository promotions;
    private final BookingRepository bookings;

    @Transactional(readOnly = true)
    public List<PromotionResponse> list() {
        var list = promotions.findAllByOrderByIdDesc();
        if (list.isEmpty()) return List.of();
        var usage = bookings.countPromotionUses(list.stream().map(Promotion::getId).toList(), BookingService.now())
                .stream().collect(Collectors.toMap(BookingRepository.PromotionUsage::getPromotionId,
                        BookingRepository.PromotionUsage::getUsedCount));
        return list.stream().map(promotion -> PromotionResponse.fromEntity(
                promotion, usage.getOrDefault(promotion.getId(), 0L))).toList();
    }

    @Transactional
    public PromotionResponse create(PromotionRequest request) {
        String code = normalizeCode(request.code());
        LocalDateTime now = BookingService.now();
        LocalDateTime start = request.validFrom() == null ? now : request.validFrom().truncatedTo(ChronoUnit.MICROS);
        LocalDateTime end = request.validTo().truncatedTo(ChronoUnit.MICROS);
        if (!end.isAfter(start) || !end.isAfter(now)) {
            throw new IllegalArgumentException("Thời điểm hết hạn phải sau thời điểm bắt đầu và ở tương lai.");
        }
        if (request.discountType() == Promotion.DiscountType.PERCENT
                && request.discountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("Tỷ lệ giảm giá không được vượt quá 100%.");
        }
        try {
            var promotion = promotions.saveAndFlush(new Promotion(code, request.discountType(), request.discountValue(),
                    request.maxDiscountAmount(), request.minOrderValue(), start, end, request.usageLimit(),
                    request.isActive() == null || request.isActive()));
            return PromotionResponse.fromEntity(promotion, 0);
        } catch (DataIntegrityViolationException exception) {
            throw new DuplicateResourceException("Mã khuyến mãi đã tồn tại.");
        }
    }

    @Transactional
    public PromotionResponse setActive(Long id, boolean active) {
        var promotion = promotions.lockById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã khuyến mãi."));
        LocalDateTime now = BookingService.now();
        if (active && !promotion.getValidTo().isAfter(now)) {
            throw new BookingConflictException("Không thể bật mã khuyến mãi đã hết hạn.");
        }
        promotion.setActive(active);
        return PromotionResponse.fromEntity(promotion, usedCount(id, now));
    }

    Promotion findByCode(String rawCode, boolean reserve) {
        if (rawCode == null || rawCode.isBlank()) return null;
        String code = normalizeCode(rawCode);
        return (reserve ? promotions.lockByCode(code) : promotions.findByCode(code))
                .orElseThrow(() -> new IllegalArgumentException("Mã khuyến mãi không hợp lệ."));
    }

    BigDecimal discountFor(Promotion promotion, BigDecimal rentalSubtotal) {
        if (promotion == null) return BigDecimal.ZERO.setScale(2);
        LocalDateTime now = BookingService.now();
        if (!promotion.isActive() || now.isBefore(promotion.getValidFrom()) || !now.isBefore(promotion.getValidTo())) {
            throw new BookingConflictException("Mã khuyến mãi đang tắt hoặc ngoài thời gian áp dụng.");
        }
        if (rentalSubtotal.compareTo(promotion.getMinOrderValue()) < 0) {
            throw new BookingConflictException("Tiền thuê chưa đạt giá trị tối thiểu của mã khuyến mãi.");
        }
        if (usedCount(promotion.getId(), now) >= promotion.getUsageLimit()) {
            throw new BookingConflictException("Mã khuyến mãi đã hết lượt sử dụng.");
        }
        BigDecimal amount = promotion.getDiscountType() == Promotion.DiscountType.PERCENT
                ? rentalSubtotal.multiply(promotion.getDiscountValue()).movePointLeft(2)
                : promotion.getDiscountValue();
        if (promotion.getMaxDiscountAmount() != null) amount = amount.min(promotion.getMaxDiscountAmount());
        return amount.min(rentalSubtotal).setScale(2, RoundingMode.HALF_UP);
    }

    void lockForDeposit(Promotion promotion) {
        if (promotion != null) promotions.lockById(promotion.getId()).orElseThrow();
    }

    private long usedCount(Long id, LocalDateTime now) {
        return bookings.countPromotionUses(List.of(id), now).stream()
                .mapToLong(BookingRepository.PromotionUsage::getUsedCount).findFirst().orElse(0);
    }

    private String normalizeCode(String rawCode) {
        String code = rawCode.strip().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z0-9_-]{2,30}")) {
            throw new IllegalArgumentException("Mã khuyến mãi gồm 2–30 ký tự chữ, số, dấu gạch ngang hoặc gạch dưới.");
        }
        return code;
    }
}
