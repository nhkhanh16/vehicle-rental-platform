package com.nhkhanh.backend.ai.tools;

import com.nhkhanh.backend.dto.PublicVehicleResponse;
import com.nhkhanh.backend.dto.ReviewResponse;
import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.service.BookingService;
import com.nhkhanh.backend.service.ReviewService;
import com.nhkhanh.backend.service.VehicleService;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Component
@RequiredArgsConstructor
public class VehicleSearchTools {

    private static final int MAX_SEARCH_RESULTS = 10;
    private static final int MAX_COMPARE_VEHICLES = 5;

    private final VehicleService vehicleService;
    private final BookingService bookingService;
    private final ReviewService reviewService;

    public record VehicleSearchResult(
            int totalMatched,
            int returnedCount,
            String note,
            List<AiVehicleSummary> vehicles
    ) {
    }

    public record VehicleComparisonItem(
            AiVehicleSummary vehicle,
            Double ratingAvg,
            int reviewCount
    ) {
    }

    public record VehicleComparisonResult(
            List<VehicleComparisonItem> comparedVehicles,
            List<String> notFoundIds
    ) {
    }

    @Tool(description = "Tìm kiếm xe đang hoạt động (ACTIVE) từ dữ liệu thật của VehicleService theo địa điểm, hãng/dòng xe, kiểu dáng, hộp số, nhiên liệu, số chỗ, giá thuê tối đa/ngày và khoảng thời gian thuê (tùy chọn).")
    public VehicleSearchResult searchVehicles(
            @ToolParam(required = false, description = "Tên thành phố, ví dụ: TP. Hồ Chí Minh, Hà Nội, Đà Nẵng") String city,
            @ToolParam(required = false, description = "Tên quận/huyện, ví dụ: Quận 1, Cầu Giấy, Hải Châu") String district,
            @ToolParam(required = false, description = "Từ khóa tìm kiếm hãng xe, dòng xe hoặc khu vực, ví dụ: Toyota, Vios, VinFast, VF 8") String query,
            @ToolParam(required = false, description = "Kiểu dáng xe: SEDAN, SUV, MPV, HATCHBACK, PICKUP") String bodyType,
            @ToolParam(required = false, description = "Loại hộp số: AUTO (tự động) hoặc MANUAL (số sàn)") String transmission,
            @ToolParam(required = false, description = "Loại nhiên liệu: GASOLINE (xăng), DIESEL (dầu), ELECTRIC (điện), HYBRID") String fuelType,
            @ToolParam(required = false, description = "Số chỗ ngồi tối thiểu, ví dụ: 4, 5, 7") Integer minSeats,
            @ToolParam(required = false, description = "Giá thuê cơ bản tối đa mỗi ngày tính theo VND, ví dụ: 900000") BigDecimal maxDailyPriceVnd,
            @ToolParam(required = false, description = "Thời gian nhận xe dự kiến định dạng ISO-8601 (yyyy-MM-ddTHH:mm), ví dụ: 2026-12-10T09:00") String pickupDateTimeIso,
            @ToolParam(required = false, description = "Thời gian trả xe dự kiến định dạng ISO-8601 (yyyy-MM-ddTHH:mm), ví dụ: 2026-12-12T09:00") String returnDateTimeIso,
            @ToolParam(required = false, description = "Sắp xếp theo giá tăng dần (PRICE_ASC) hoặc giảm dần (PRICE_DESC)") String sortBy
    ) {
        BodyType parsedBodyType = parseEnum(bodyType, BodyType.class);
        TransmissionType parsedTransmission = parseEnum(transmission, TransmissionType.class);
        FuelType parsedFuelType = parseEnum(fuelType, FuelType.class);

        List<PublicVehicleResponse> matched = vehicleService.searchActiveVehicles(
                blankToNull(city),
                blankToNull(district),
                blankToNull(query),
                parsedBodyType,
                parsedTransmission,
                parsedFuelType,
                minSeats,
                maxDailyPriceVnd
        );

        String note = null;
        if (pickupDateTimeIso != null && !pickupDateTimeIso.isBlank()
                && returnDateTimeIso != null && !returnDateTimeIso.isBlank()) {
            try {
                LocalDateTime pickup = LocalDateTime.parse(pickupDateTimeIso.trim());
                LocalDateTime ret = LocalDateTime.parse(returnDateTimeIso.trim());
                matched = matched.stream()
                        .filter(v -> {
                            try {
                                return bookingService.isAvailable(v.id(), pickup, ret);
                            } catch (IllegalArgumentException ex) {
                                return false;
                            }
                        })
                        .toList();
            } catch (DateTimeParseException | IllegalArgumentException ex) {
                note = "Không thể lọc theo lịch trống do định dạng thời gian không hợp lệ (cần yyyy-MM-ddTHH:mm và thời gian nhận phải ở tương lai).";
            }
        }

        if ("PRICE_ASC".equalsIgnoreCase(sortBy)) {
            matched = matched.stream()
                    .sorted(Comparator.comparing(
                            v -> v.pricing() != null && v.pricing().getBaseDailyPrice() != null
                                    ? v.pricing().getBaseDailyPrice()
                                    : BigDecimal.valueOf(Long.MAX_VALUE)))
                    .toList();
        } else if ("PRICE_DESC".equalsIgnoreCase(sortBy)) {
            matched = matched.stream()
                    .sorted(Comparator.comparing(
                            (PublicVehicleResponse v) -> v.pricing() != null && v.pricing().getBaseDailyPrice() != null
                                    ? v.pricing().getBaseDailyPrice()
                                    : BigDecimal.ZERO)
                            .reversed())
                    .toList();
        }

        List<AiVehicleSummary> summaries = matched.stream()
                .limit(MAX_SEARCH_RESULTS)
                .map(v -> AiVehicleSummary.fromPublicVehicle(v, false))
                .toList();

        return new VehicleSearchResult(matched.size(), summaries.size(), note, summaries);
    }

    @Tool(description = "So sánh thông số kỹ thuật, giá thuê, phụ phí, tiện nghi và điểm đánh giá của 2 đến 5 xe theo danh sách ID xe.")
    public VehicleComparisonResult compareVehicles(
            @ToolParam(description = "Danh sách ID các xe cần so sánh (từ 2 đến 5 ID), ví dụ: [1, 2, 3]") List<Long> vehicleIds
    ) {
        if (vehicleIds == null || vehicleIds.isEmpty()) {
            return new VehicleComparisonResult(List.of(), List.of());
        }
        List<VehicleComparisonItem> items = new ArrayList<>();
        List<String> notFound = new ArrayList<>();
        List<Long> uniqueIds = vehicleIds.stream().distinct().limit(MAX_COMPARE_VEHICLES).toList();

        for (Long id : uniqueIds) {
            if (id == null || id <= 0) {
                notFound.add(String.valueOf(id));
                continue;
            }
            try {
                PublicVehicleResponse detail = vehicleService.getVehicleDetail(id, null);
                List<ReviewResponse> reviews = reviewService.listForVehicle(id);
                Double ratingAvg = reviews.isEmpty() ? null
                        : Math.round(reviews.stream().mapToInt(ReviewResponse::rating).average().orElse(0.0) * 10.0) / 10.0;
                items.add(new VehicleComparisonItem(
                        AiVehicleSummary.fromPublicVehicle(detail, true),
                        ratingAvg,
                        reviews.size()
                ));
            } catch (ResourceNotFoundException ex) {
                notFound.add(String.valueOf(id));
            }
        }
        return new VehicleComparisonResult(items, notFound);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static <E extends Enum<E>> E parseEnum(String raw, Class<E> enumType) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(enumType, raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
