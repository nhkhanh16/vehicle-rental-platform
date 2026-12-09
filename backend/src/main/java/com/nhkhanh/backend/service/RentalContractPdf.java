package com.nhkhanh.backend.service;

import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.DeliveryType;
import com.nhkhanh.backend.entity.DocumentType;
import com.nhkhanh.backend.entity.PaymentTransaction;
import com.nhkhanh.backend.entity.RentalContract;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.UserDocument;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.VerificationStatus;
import com.nhkhanh.backend.repository.PaymentTransactionRepository;
import com.nhkhanh.backend.repository.UserDocumentRepository;
import net.sf.jasperreports.engine.JREmptyDataSource;
import net.sf.jasperreports.engine.JRException;
import net.sf.jasperreports.engine.JasperCompileManager;
import net.sf.jasperreports.engine.JasperExportManager;
import net.sf.jasperreports.engine.JasperFillManager;
import net.sf.jasperreports.engine.JasperReport;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

@Component
class RentalContractPdf {
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM/yyyy");
    private static final DateTimeFormatter AGREEMENT_TIME = DateTimeFormatter.ofPattern("HH:mm:ss - dd/MM/yyyy");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("'Ngày' dd 'tháng' MM 'năm' yyyy");
    private static final Locale VIETNAM = Locale.forLanguageTag("vi-VN");
    private static final String NOT_AVAILABLE = "Chưa có dữ liệu";
    private final JasperReport template;
    private final UserDocumentRepository documents;
    private final PaymentTransactionRepository payments;

    RentalContractPdf(UserDocumentRepository documents, PaymentTransactionRepository payments) throws IOException, JRException {
        this.documents = documents;
        this.payments = payments;
        try (var source = new ClassPathResource("reports/rental-contract.jrxml").getInputStream()) {
            template = JasperCompileManager.compileReport(source);
        }
    }

    byte[] generate(RentalContract contract, UserRole viewer) {
        var booking = contract.getBooking();
        var vehicle = booking.getVehicle();
        var model = vehicle.getCarModel();
        var host = vehicle.getHost();
        var renter = booking.getRenter();
        boolean delivery = booking.getDeliveryType() == DeliveryType.DELIVERY;
        boolean fullPhones = contract.canSharePhoneNumbers()
                || (contract.getStatus() == RentalContract.Status.SIGNED && booking.getStatus() == BookingStatus.COMPLETED);
        boolean hostReviewing = viewer == UserRole.HOST && booking.getStatus() == BookingStatus.CONFIRMED
                && contract.getStatus() != RentalContract.Status.VOIDED;
        boolean fullRenterDocuments = viewer == UserRole.RENTER || hostReviewing || fullPhones;
        var deposit = payments.findFirstByBookingIdAndTypeAndStatusOrderByIdDesc(
                booking.getId(), PaymentTransaction.Type.RESERVATION_PAYMENT, PaymentTransaction.Status.COMPLETED);

        Map<String, Object> parameters = new HashMap<>();
        parameters.put("contractNumber", contract.getContractCode());
        parameters.put("bookingCode", booking.getBookingCode());
        parameters.put("contractStatusStr", status(contract));
        parameters.put("createdDateStr", DATE.format(contract.getCreatedAt()));
        parameters.put("hostFullName", host.getFullName());
        parameters.put("hostIdNumber", documentNumber(host.getId(), DocumentType.CITIZEN_ID, viewer == UserRole.HOST || fullPhones));
        parameters.put("hostPhone", phone(host.getPhone(), fullPhones));
        parameters.put("renterFullName", renter.getFullName());
        parameters.put("renterIdNumber", documentNumber(renter.getId(), DocumentType.CITIZEN_ID, fullRenterDocuments));
        parameters.put("renterLicenseNumber", documentNumber(renter.getId(), DocumentType.DRIVER_LICENSE, fullRenterDocuments));
        parameters.put("renterPhone", phone(renter.getPhone(), fullPhones));
        parameters.put("contactNote", fullPhones ? "" : "\nSố điện thoại đầy đủ được hiển thị trong bản hợp đồng đã được hai bên đồng ý.\n");
        parameters.put("vehicleName", model.getBrandName() + " " + model.getModelName());
        parameters.put("licensePlate", vehicle.getLicensePlate());
        parameters.put("manufactureYear", String.valueOf(vehicle.getManufactureYear()));
        parameters.put("seatCountStr", model.getSeats() + " chỗ");
        parameters.put("transmissionStr", model.getTransmission() == TransmissionType.AUTO ? "Số tự động" : "Số sàn");
        parameters.put("fuelTypeStr", switch (model.getFuelType()) {
            case GASOLINE -> "Xăng";
            case DIESEL -> "Dầu diesel";
            case ELECTRIC -> "Điện";
            case HYBRID -> "Hybrid";
        });
        parameters.put("pickupTimeStr", DATE_TIME.format(booking.getPickupTime()));
        parameters.put("returnTimeStr", DATE_TIME.format(booking.getReturnTime()));
        parameters.put("rentalDurationStr", duration(Duration.between(booking.getPickupTime(), booking.getReturnTime())));
        parameters.put("handoverLocation", (delivery ? "Giao tận nơi: " + booking.getDeliveryAddress()
                : "Tự nhận xe tại: " + vehicle.getAddressText()));
        parameters.put("rentalFeeStr", money(booking.getRentalSubtotal()));
        parameters.put("deliveryFeeStr", money(booking.getDeliveryFee()));
        parameters.put("additionalFees", optionalPrice("Phụ thu cuối tuần", booking.getWeekendSurcharge())
                + optionalPrice("Giảm giá", booking.getDiscountAmount())
                + optionalPrice("Phí nền tảng", booking.getPlatformFee()));
        parameters.put("totalAmountStr", money(booking.getTotalAmount()));
        parameters.put("depositPercentStr", percentage(booking.getOnlineHoldAmount(), booking.getTotalAmount()));
        parameters.put("depositAmountStr", money(booking.getOnlineHoldAmount()));
        parameters.put("remainingAmountStr", money(booking.getDirectPayAmount()));
        parameters.put("depositTxCode", deposit.map(PaymentTransaction::getGatewayTransactionId).orElse("Chưa có mã"));
        parameters.put("depositStatusStr", booking.getOnlineHoldAmount().signum() == 0 ? "Đơn này không yêu cầu đặt cọc."
                : deposit.map(payment -> payment.getGateway() == PaymentTransaction.Gateway.MOCK
                        ? "Giao dịch mô phỏng đã được ghi nhận."
                        : "Hệ thống đã ghi nhận giao dịch VNPay.")
                .orElse("Chưa có giao dịch cọc hoàn tất trong sổ."));
        parameters.put("collateral", collateral(contract));
        parameters.put("isHostAgreed", contract.getHostConfirmedAt() != null);
        parameters.put("hostAgreedAtStr", agreementTime(contract.getHostConfirmedAt()));
        parameters.put("isRenterAgreed", contract.getRenterConfirmedAt() != null);
        parameters.put("renterAgreedAtStr", agreementTime(contract.getRenterConfirmedAt()));

        try {
            return JasperExportManager.exportReportToPdf(
                    JasperFillManager.fillReport(template, parameters, new JREmptyDataSource()));
        } catch (JRException exception) {
            throw new IllegalStateException("Không thể xuất PDF hợp đồng thuê xe.", exception);
        }
    }

    private String status(RentalContract contract) {
        if (contract.getBooking().getStatus() == BookingStatus.CANCELLED) {
            return "ĐƠN THUÊ ĐÃ HỦY";
        }
        return switch (contract.getStatus()) {
            case DRAFT -> "BẢN NHÁP";
            case HOST_CONFIRMED -> "CHỜ KHÁCH THUÊ ĐỒNG Ý";
            case SIGNED -> "HAI BÊN ĐÃ ĐỒNG Ý";
            case VOIDED -> "HỢP ĐỒNG ĐÃ HỦY";
        };
    }

    private String collateral(RentalContract contract) {
        String type = switch (contract.getCollateralType()) {
            case CASH -> "Tiền mặt";
            case MOTORBIKE_AND_REG -> "Xe máy và đăng ký xe";
            case NONE -> "Không yêu cầu";
        };
        return contract.getCollateralNote() == null ? type : type + "\n" + contract.getCollateralNote();
    }

    private String documentNumber(Long userId, DocumentType type, boolean full) {
        return documents.findAllByUserIdAndDocTypeOrderByCreatedAtDescIdDesc(userId, type).stream()
                .filter(document -> document.getVerificationStatus() == VerificationStatus.APPROVED)
                .findFirst()
                .map(UserDocument::getDocNumber)
                .filter(number -> !number.isBlank())
                .map(number -> full ? number : mask(number, 0, 4))
                .orElse("Chưa có giấy tờ đã duyệt");
    }

    private String phone(String number, boolean full) {
        if (number == null || number.isBlank()) return NOT_AVAILABLE;
        return full ? number : mask(number, 3, 3);
    }

    private String mask(String value, int prefix, int suffix) {
        if (value.length() <= prefix + suffix) return "*".repeat(value.length());
        return value.substring(0, prefix) + "*".repeat(value.length() - prefix - suffix)
                + value.substring(value.length() - suffix);
    }

    private String agreementTime(LocalDateTime agreedAt) {
        return agreedAt == null ? "" : AGREEMENT_TIME.format(agreedAt);
    }

    private String duration(Duration value) {
        long days = value.toDays();
        int hours = value.toHoursPart();
        int minutes = value.toMinutesPart();
        if (days == 0 && hours == 0 && minutes == 0) return "Dưới 1 phút";
        return ((days > 0 ? days + " ngày " : "") + (hours > 0 ? hours + " giờ " : "")
                + (minutes > 0 ? minutes + " phút" : "")).strip();
    }

    private String percentage(BigDecimal deposit, BigDecimal total) {
        if (total.signum() == 0) return "0%";
        return number(deposit.movePointRight(2).divide(total, 2, RoundingMode.HALF_UP)) + "%";
    }

    private String optionalPrice(String label, BigDecimal value) {
        return value.signum() == 0 ? "" : "\n" + label + ": " + money(value);
    }

    private String money(BigDecimal amount) {
        return number(amount) + " VNĐ";
    }

    private String number(BigDecimal amount) {
        NumberFormat format = NumberFormat.getNumberInstance(VIETNAM);
        format.setMaximumFractionDigits(2);
        return format.format(amount);
    }
}
