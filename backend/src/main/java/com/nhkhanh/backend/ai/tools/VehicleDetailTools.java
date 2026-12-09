package com.nhkhanh.backend.ai.tools;

import com.nhkhanh.backend.dto.BookingPrice;
import com.nhkhanh.backend.dto.BookingRequest;
import com.nhkhanh.backend.dto.PublicVehicleResponse;
import com.nhkhanh.backend.dto.ReviewResponse;
import com.nhkhanh.backend.entity.DeliveryType;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.service.BookingService;
import com.nhkhanh.backend.service.ReviewService;
import com.nhkhanh.backend.service.VehicleService;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class VehicleDetailTools {

    private final VehicleService vehicleService;
    private final BookingService bookingService;
    private final ReviewService reviewService;

    public record AnonymizedReview(int rating, String comment) {
    }

    public record VehicleDetailOutput(
            boolean found,
            String error,
            AiVehicleSummary vehicle,
            Double ratingAvg,
            int reviewCount,
            List<AnonymizedReview> recentReviews
    ) {
    }

    public record AvailabilityQuoteOutput(
            Long vehicleId,
            boolean available,
            String message,
            BookingPrice estimatedSelfPickupPrice
    ) {
    }

    @Tool(description = "Tra cứu thông tin chi tiết của một xe đang hoạt động (ACTIVE) theo vehicleId, bao gồm thông số, giá thuê, phụ phí, tiện nghi, khu vực nhận xe và tóm tắt đánh giá ẩn danh.")
    public VehicleDetailOutput getVehicleDetails(
            @ToolParam(description = "ID của xe cần tra cứu") Long vehicleId
    ) {
        if (vehicleId == null || vehicleId <= 0) {
            return new VehicleDetailOutput(false, "ID xe không hợp lệ.", null, null, 0, List.of());
        }
        try {
            PublicVehicleResponse detail = vehicleService.getVehicleDetail(vehicleId, null);
            List<ReviewResponse> reviews = reviewService.listForVehicle(vehicleId);
            Double ratingAvg = reviews.isEmpty() ? null
                    : Math.round(reviews.stream().mapToInt(ReviewResponse::rating).average().orElse(0.0) * 10.0) / 10.0;
            List<AnonymizedReview> recent = reviews.stream()
                    .limit(3)
                    .map(r -> new AnonymizedReview(r.rating(), r.comment()))
                    .toList();
            return new VehicleDetailOutput(
                    true,
                    null,
                    AiVehicleSummary.fromPublicVehicle(detail, true),
                    ratingAvg,
                    reviews.size(),
                    recent
            );
        } catch (ResourceNotFoundException ex) {
            return new VehicleDetailOutput(false, "Không tìm thấy xe khả dụng với ID " + vehicleId, null, null, 0, List.of());
        }
    }

    @Tool(description = "Kiểm tra tình trạng trống lịch và ước tính báo giá (chỉ đọc, không tạo đơn) cho một xe trong khoảng thời gian thuê (theo giờ Việt Nam).")
    public AvailabilityQuoteOutput checkVehicleAvailabilityAndQuote(
            @ToolParam(description = "ID của xe") Long vehicleId,
            @ToolParam(description = "Thời gian nhận xe định dạng yyyy-MM-ddTHH:mm") String pickupDateTimeIso,
            @ToolParam(description = "Thời gian trả xe định dạng yyyy-MM-ddTHH:mm") String returnDateTimeIso
    ) {
        if (vehicleId == null || vehicleId <= 0) {
            return new AvailabilityQuoteOutput(vehicleId, false, "ID xe không hợp lệ.", null);
        }
        try {
            LocalDateTime pickup = LocalDateTime.parse(pickupDateTimeIso.trim());
            LocalDateTime ret = LocalDateTime.parse(returnDateTimeIso.trim());
            BookingRequest quoteRequest = new BookingRequest(
                    vehicleId, pickup, ret, DeliveryType.SELF_PICKUP, null, null, null, null
            );
            BookingPrice price = bookingService.quote(quoteRequest);
            return new AvailabilityQuoteOutput(
                    vehicleId,
                    true,
                    "Xe còn trống trong khoảng thời gian đã chọn. Báo giá dưới đây tính cho hình thức tự nhận xe tại điểm của chủ xe; nếu chọn giao xe tận nơi sẽ cộng thêm phí giao xe theo quãng đường thực tế.",
                    price
            );
        } catch (DateTimeParseException ex) {
            return new AvailabilityQuoteOutput(vehicleId, false, "Định dạng ngày giờ chưa hợp lệ (cần yyyy-MM-ddTHH:mm).", null);
        } catch (BookingConflictException | IllegalArgumentException | ResourceNotFoundException ex) {
            return new AvailabilityQuoteOutput(vehicleId, false, ex.getMessage(), null);
        }
    }
}
