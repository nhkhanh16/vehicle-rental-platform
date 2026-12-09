package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.DeliveryType;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;

import java.time.LocalDateTime;

public record BookingResponse(
        Long id,
        String bookingCode,
        Long renterId,
        Long vehicleId,
        String vehicleTitle,
        LocalDateTime pickupTime,
        LocalDateTime returnTime,
        DeliveryType deliveryType,
        BookingStatus status,
        BookingPrice price,
        String promotionCode,
        LocalDateTime holdExpiresAt,
        boolean holdActive,
        LocalDateTime createdAt,
        String renterName,
        Long hostId,
        String hostName,
        String licensePlate,
        String pickupAddress,
        String deliveryAddress,
        Double deliveryLat,
        Double deliveryLng,
        LocalDateTime actualReturnTime
) {
    public static BookingResponse fromEntity(Booking booking, long days, VehicleAvailabilityBlock hold, LocalDateTime now) {
        var vehicle = booking.getVehicle();
        var model = vehicle.getCarModel();
        var price = new BookingPrice(
                days, booking.getRentalSubtotal(), booking.getWeekendSurcharge(),
                booking.getDeliveryFee(), booking.getDiscountAmount(), booking.getPlatformFee(),
                booking.getTotalAmount(), booking.getOnlineHoldAmount(), booking.getDirectPayAmount()
        );
        LocalDateTime expiresAt = hold == null ? null : hold.getExpiresAt();
        boolean active = booking.getStatus() == BookingStatus.PENDING_PAYMENT
                && expiresAt != null && expiresAt.isAfter(now);
        boolean canSeePickupDetails = switch (booking.getStatus()) {
            case CONFIRMED, IN_PROGRESS, COMPLETED -> true;
            default -> false;
        };

        return new BookingResponse(
                booking.getId(), booking.getBookingCode(), booking.getRenter().getId(),
                booking.getVehicle().getId(), model.getBrandName() + " " + model.getModelName(),
                booking.getPickupTime(), booking.getReturnTime(), booking.getDeliveryType(),
                booking.getStatus(), price, booking.getPromotion() == null ? null : booking.getPromotion().getCode(),
                expiresAt, active, booking.getCreatedAt(),
                booking.getRenter().getFullName(), vehicle.getHost().getId(), vehicle.getHost().getFullName(),
                canSeePickupDetails ? vehicle.getLicensePlate() : null,
                canSeePickupDetails ? vehicle.getAddressText() : null,
                booking.getDeliveryAddress(), booking.getDeliveryLat(), booking.getDeliveryLng(),
                booking.getActualReturnTime()
        );
    }
}

