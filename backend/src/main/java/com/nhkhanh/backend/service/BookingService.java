package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.BookingPrice;
import com.nhkhanh.backend.dto.BookingRequest;
import com.nhkhanh.backend.dto.BookingResponse;
import com.nhkhanh.backend.dto.BookingStatisticsResponse;
import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.DeliveryType;
import com.nhkhanh.backend.entity.PaymentTransaction;
import com.nhkhanh.backend.entity.Promotion;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;
import com.nhkhanh.backend.entity.VehiclePricingRule;
import com.nhkhanh.backend.entity.VehicleStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.PaymentTransactionRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.repository.VehicleAvailabilityBlockRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BookingService {
    private static final int HOLD_MINUTES = 15;
    private static final ZoneId BOOKING_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final BigDecimal ZERO_AMOUNT = BigDecimal.ZERO.setScale(2);
    private static final Set<BookingStatus> BLOCKING_BOOKING_STATUSES = Set.of(
            BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS
    );
    private static final Set<BookingStatus> HOST_VISIBLE_STATUSES = Set.of(
            BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED
    );

    private final VehicleRepository vehicles;
    private final BookingRepository bookings;
    private final UserRepository users;
    private final VehicleAvailabilityBlockRepository blocks;
    private final PaymentTransactionRepository payments;
    private final NotificationService notifications;
    private final com.nhkhanh.backend.repository.BookingStatusLogRepository statusLogs;
    private final KycService kyc;
    private final GeoapifyService geoapify;
    private final PromotionService promotions;

    @Transactional(readOnly = true)
    public BookingStatisticsResponse getStatistics() {
        LocalDate today = now().toLocalDate();
        var counts = bookings.countByDayAndStatus(today.minusDays(29).atStartOfDay(), today.plusDays(1).atStartOfDay())
                .stream().map(row -> new BookingStatisticsResponse.DailyCount(
                        LocalDate.parse(row.getDay()), BookingStatus.valueOf(row.getStatus()), row.getTotal()))
                .toList();
        return new BookingStatisticsResponse(today, counts);
    }

    @Transactional(readOnly = true)
    public boolean isAvailable(Long vehicleId, LocalDateTime pickupTime, LocalDateTime returnTime) {
        LocalDateTime now = now();
        RentalPeriod period = validatePeriod(pickupTime, returnTime, now);
        Vehicle vehicle = findActiveVehicle(vehicleId);
        return vehicle.getPricingRule() != null && !isBlocked(vehicleId, period.pickupTime(), period.returnTime(), now);
    }

    @Transactional(readOnly = true)
    public BookingPrice quote(BookingRequest request) {
        LocalDateTime now = now();
        RentalPeriod period = validateRequest(request, now);
        Vehicle vehicle = findActiveVehicle(request.vehicleId());
        BigDecimal deliveryFee = calculateDeliveryFee(vehicle, request);
        requireAvailable(vehicle.getId(), period, now);
        return calculatePrice(vehicle, period, deliveryFee, promotions.findByCode(request.promoCode(), false));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BookingResponse create(User requestedBy, BookingRequest request) {
        User renter = users.findLockedById(requestedBy.getId())
                .filter(user -> user.getRole().canRentVehicles() && user.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new AccessDeniedException("Bạn cần tài khoản có quyền thuê xe đang hoạt động."));
        if (renter.getPhone() == null || !renter.getPhone().matches("0[0-9]{9}")) {
            throw new BookingConflictException("Vui lòng cập nhật số điện thoại trong Hồ sơ trước khi đặt xe.");
        }
        // Every reservation for this vehicle checks availability after acquiring the same row lock.
        vehicles.lockForBooking(request.vehicleId())
                .orElseThrow(() -> vehicleNotFound(request.vehicleId()));
        LocalDateTime now = now();
        RentalPeriod period = validateRequest(request, now);
        Vehicle vehicle = findActiveVehicle(request.vehicleId());
        if (vehicle.getHost().getId().equals(renter.getId())) {
            throw new BookingConflictException("Bạn không thể đặt thuê xe của chính mình.");
        }
        BigDecimal deliveryFee = calculateDeliveryFee(vehicle, request);
        kyc.requireApprovedDocuments(renter.getId());
        requireAvailable(vehicle.getId(), period, now);
        Promotion promotion = promotions.findByCode(request.promoCode(), true);
        BookingPrice price = calculatePrice(vehicle, period, deliveryFee, promotion);
        DeliveryType deliveryType = request.deliveryType() == null
                ? DeliveryType.SELF_PICKUP : request.deliveryType();

        Booking booking = bookings.save(Booking.builder()
                .bookingCode("BK-" + UUID.randomUUID().toString().replace("-", "")
                        .substring(0, 24).toUpperCase(Locale.ROOT))
                .vehicle(vehicle)
                .renter(renter)
                .pickupTime(period.pickupTime())
                .returnTime(period.returnTime())
                .deliveryType(deliveryType)
                .deliveryAddress(deliveryType == DeliveryType.DELIVERY ? request.deliveryAddress().strip() : null)
                .deliveryLat(deliveryType == DeliveryType.DELIVERY ? request.deliveryLat() : null)
                .deliveryLng(deliveryType == DeliveryType.DELIVERY ? request.deliveryLng() : null)
                .rentalSubtotal(price.rentalSubtotal())
                .weekendSurcharge(price.weekendSurcharge())
                .deliveryFee(price.deliveryFee())
                .promotion(promotion)
                .discountAmount(price.discountAmount())
                .platformFee(price.platformFee())
                .totalAmount(price.totalAmount())
                .onlineHoldAmount(price.onlineHoldAmount())
                .directPayAmount(price.directPayAmount())
                .createdAt(now)
                .build());

        LocalDateTime expiry = now.plusMinutes(HOLD_MINUTES);
        LocalDateTime holdUntil = expiry.isBefore(period.pickupTime()) ? expiry : period.pickupTime();
        VehicleAvailabilityBlock hold = blocks.save(new VehicleAvailabilityBlock(booking, holdUntil));
        statusLogs.save(new com.nhkhanh.backend.entity.BookingStatusLog(booking, null, renter, "Booking created", now));
        if (price.onlineHoldAmount().signum() == 0) {
            booking.confirmDeposit(now);
            hold.confirmReservation();
            statusLogs.save(new com.nhkhanh.backend.entity.BookingStatusLog(booking, BookingStatus.PENDING_PAYMENT,
                    renter, "No reservation deposit required", now));
        }
        notifications.create(vehicle.getHost(), "BOOKING_CREATED", "Yêu cầu thuê xe mới",
                "Bạn nhận được yêu cầu thuê xe " + booking.getBookingCode() + ".",
                "BOOKING", booking.getId());
        return BookingResponse.fromEntity(booking, price.days(), hold, now);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listMine(Long renterId) {
        List<Booking> owned = bookings.findAllByRenterIdOrderByCreatedAtDescIdDesc(renterId);
        if (owned.isEmpty()) return List.of();

        Map<Long, VehicleAvailabilityBlock> activeBookingHolds = new HashMap<>();
        blocks.findByBookingIdInAndBlockReasonOrderByIdDesc(
                owned.stream().map(Booking::getId).toList(), AvailabilityBlockReason.BOOKING_HOLD
        ).forEach(hold -> activeBookingHolds.putIfAbsent(hold.getBooking().getId(), hold));

        LocalDateTime now = now();
        return owned.stream()
                .map(booking -> response(booking, activeBookingHolds.get(booking.getId()), now))
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getForParticipant(User user, Long bookingId) {
        Booking booking = bookings.findByIdAndRenterId(bookingId, user.getId()).orElse(null);
        if (booking == null) {
            if (user.hasRole(UserRole.HOST)) return getForHost(user.getId(), bookingId);
            throw bookingNotFound(bookingId);
        }
        VehicleAvailabilityBlock hold = blocks.findFirstByBookingIdAndBlockReasonOrderByIdDesc(
                bookingId, AvailabilityBlockReason.BOOKING_HOLD
        ).orElse(null);
        return response(booking, hold, now());
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listForHost(Long hostId) {
        LocalDateTime now = now();
        return bookings.findAllByVehicleHostIdAndStatusInOrderByCreatedAtDescIdDesc(hostId, HOST_VISIBLE_STATUSES)
                .stream().map(booking -> response(booking, null, now)).toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getForHost(Long hostId, Long bookingId) {
        Booking booking = bookings.findByIdAndVehicleHostIdAndStatusIn(bookingId, hostId, HOST_VISIBLE_STATUSES)
                .orElseThrow(() -> bookingNotFound(bookingId));
        return response(booking, null, now());
    }

    @Transactional
    public BookingResponse cancelMine(Long renterId, Long bookingId) {
        Booking booking = bookings.findOwnedForUpdate(bookingId, renterId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        return cancelBookingInternal(booking, booking.getRenter(), false);
    }

    @Transactional
    public BookingResponse cancelByHost(Long hostId, Long bookingId) {
        Booking booking = bookings.findHostOwnedForUpdate(bookingId, hostId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        return cancelBookingInternal(booking, booking.getVehicle().getHost(), true);
    }

    private BookingResponse cancelBookingInternal(Booking booking, User actor, boolean byHost) {
        LocalDateTime now = now();
        if (booking.getStatus() == BookingStatus.CANCELLED) return response(booking, null, now);

        BookingStatus previousStatus = booking.getStatus();
        if (byHost) {
            if (previousStatus != BookingStatus.CONFIRMED) {
                throw new BookingConflictException("Chỉ có thể hủy đơn đã xác nhận trước khi bàn giao");
            }
        } else if (previousStatus != BookingStatus.PENDING_PAYMENT && previousStatus != BookingStatus.CONFIRMED) {
            throw new BookingConflictException("Only bookings awaiting payment or confirmed can be cancelled");
        }

        booking.cancel(now);
        String reason = byHost ? "Cancelled by host" : "Cancelled by renter";
        statusLogs.save(new com.nhkhanh.backend.entity.BookingStatusLog(booking, previousStatus, actor, reason, now));

        if (previousStatus == BookingStatus.PENDING_PAYMENT) {
            blocks.deleteByBookingIdAndBlockReason(booking.getId(), AvailabilityBlockReason.BOOKING_HOLD);
            payments.findAllByBookingIdAndStatus(booking.getId(), PaymentTransaction.Status.PENDING)
                    .forEach(PaymentTransaction::fail);
            notifications.create(booking.getVehicle().getHost(), "BOOKING_CANCELLED", "Yêu cầu thuê xe đã hủy",
                    "Yêu cầu thuê xe " + booking.getBookingCode() + " đã được khách thuê hủy.",
                    "BOOKING", booking.getId());
            return response(booking, null, now);
        }

        blocks.deleteByBookingIdAndBlockReason(booking.getId(), AvailabilityBlockReason.BOOKING_CONFIRMED);
        boolean eligibleForRefund = byHost
                || java.time.Duration.between(now, booking.getPickupTime()).toMinutes() > 24L * 60L;

        if (eligibleForRefund && booking.getOnlineHoldAmount().signum() > 0) {
            String refundKey = "REFUND-BK" + booking.getId();
            if (!payments.existsByIdempotencyKey(refundKey)) {
                PaymentTransaction originalDeposit = payments.findFirstByBookingIdAndTypeAndStatusOrderByIdDesc(
                        booking.getId(),
                        PaymentTransaction.Type.RESERVATION_PAYMENT,
                        PaymentTransaction.Status.COMPLETED
                ).orElse(null);
                PaymentTransaction.Gateway gateway = originalDeposit != null
                        ? originalDeposit.getGateway() : PaymentTransaction.Gateway.MOCK;
                String gatewayTxId = originalDeposit != null && originalDeposit.getGatewayTransactionId() != null
                        ? originalDeposit.getGatewayTransactionId() : refundKey;
                payments.save(PaymentTransaction.refund(
                        booking, booking.getOnlineHoldAmount(), gateway, gatewayTxId, refundKey, now));
            }
        }

        if (byHost) {
            notifications.create(booking.getRenter(), "BOOKING_CANCELLED", "Chủ xe đã hủy đơn thuê",
                    "Đơn " + booking.getBookingCode() + " đã bị chủ xe hủy. Tiền cọc đã được hoàn lại 100%.",
                    "BOOKING", booking.getId());
        } else {
            String depositNote = eligibleForRefund
                    ? " Khách hủy trước 24h nên được hoàn cọc 100%."
                    : " Khách hủy trong vòng 24h nên không hoàn cọc.";
            notifications.create(booking.getVehicle().getHost(), "BOOKING_CANCELLED", "Khách thuê đã hủy đơn",
                    "Đơn " + booking.getBookingCode() + " đã được khách thuê hủy." + depositNote,
                    "BOOKING", booking.getId());
        }
        return response(booking, null, now);
    }

    private BookingResponse response(Booking booking, VehicleAvailabilityBlock hold, LocalDateTime now) {
        var period = new RentalPeriod(booking.getPickupTime(), booking.getReturnTime());
        return BookingResponse.fromEntity(booking, period.billableDays(), hold, now);
    }

    private Vehicle findActiveVehicle(Long vehicleId) {
        return vehicles.findById(vehicleId)
                .filter(vehicle -> vehicle.getStatus() == VehicleStatus.ACTIVE)
                .orElseThrow(() -> vehicleNotFound(vehicleId));
    }

    private void requireAvailable(Long vehicleId, RentalPeriod period, LocalDateTime now) {
        if (isBlocked(vehicleId, period.pickupTime(), period.returnTime(), now)) {
            throw new BookingConflictException("The vehicle is unavailable for the selected rental period");
        }
    }

    boolean isBlocked(Long vehicleId, LocalDateTime start, LocalDateTime end, LocalDateTime now) {
        return blocks.hasActiveOverlap(vehicleId, start, end, now)
                || bookings.existsByVehicleIdAndStatusInAndPickupTimeLessThanAndReturnTimeGreaterThan(
                        vehicleId, BLOCKING_BOOKING_STATUSES, end, start
                );
    }

    boolean hasUnfinishedReservations(Long vehicleId, LocalDateTime now) {
        return blocks.hasUnexpiredBookingHold(vehicleId, now)
                || bookings.existsByVehicleIdAndStatusInAndReturnTimeGreaterThan(vehicleId, BLOCKING_BOOKING_STATUSES, now)
                || bookings.existsByVehicleIdAndStatus(vehicleId, BookingStatus.IN_PROGRESS);
    }

    private RentalPeriod validateRequest(BookingRequest request, LocalDateTime now) {
        return validatePeriod(request.pickupTime(), request.returnTime(), now);
    }

    private BigDecimal calculateDeliveryFee(Vehicle vehicle, BookingRequest request) {
        if (request.deliveryType() != DeliveryType.DELIVERY) return ZERO_AMOUNT;

        VehiclePricingRule pricing = vehicle.getPricingRule();
        if (pricing == null || pricing.getMaxDeliveryKm() == null || pricing.getMaxDeliveryKm() <= 0) {
            throw new BookingConflictException("Chủ xe hiện không hỗ trợ giao xe");
        }
        if (request.deliveryAddress() == null || request.deliveryAddress().isBlank()
                || request.deliveryLat() == null || request.deliveryLng() == null
                || !Double.isFinite(request.deliveryLat()) || !Double.isFinite(request.deliveryLng())
                || request.deliveryLat() < -90 || request.deliveryLat() > 90
                || request.deliveryLng() < -180 || request.deliveryLng() > 180) {
            throw new IllegalArgumentException("Chọn vị trí giao xe hợp lệ trên bản đồ.");
        }

        if (vehicle.getLat() == null || vehicle.getLng() == null) {
            throw new BookingConflictException("Xe chưa có vị trí để tính quãng đường giao.");
        }
        double distanceKm = geoapify.drivingDistanceKm(vehicle.getLat(), vehicle.getLng(),
                request.deliveryLat(), request.deliveryLng());
        if (distanceKm > pricing.getMaxDeliveryKm()) {
            throw new BookingConflictException("Vị trí giao xe vượt quá bán kính "
                    + pricing.getMaxDeliveryKm() + " km của chủ xe");
        }
        return amount(pricing.getDeliveryFeePerKm().multiply(BigDecimal.valueOf(distanceKm)));
    }

    private RentalPeriod validatePeriod(LocalDateTime pickupTime, LocalDateTime returnTime, LocalDateTime now) {
        LocalDateTime pickup = pickupTime.truncatedTo(ChronoUnit.MICROS);
        LocalDateTime end = returnTime.truncatedTo(ChronoUnit.MICROS);
        if (!pickup.isAfter(now)) {
            throw new IllegalArgumentException("Pickup time must be in the future");
        }
        if (!end.isAfter(pickup)) {
            throw new IllegalArgumentException("Return time must be after pickup time");
        }
        return new RentalPeriod(pickup, end);
    }

    private BookingPrice calculatePrice(Vehicle vehicle, RentalPeriod period, BigDecimal deliveryFee, Promotion promotion) {
        VehiclePricingRule rule = vehicle.getPricingRule();
        if (rule == null) throw new BookingConflictException("The vehicle does not have a pricing rule");

        long days = period.billableDays();
        BigDecimal dailyPrice = rule.getBaseDailyPrice();
        BigDecimal rentalSubtotal = dailyPrice.multiply(BigDecimal.valueOf(days));
        BigDecimal weekendSurcharge = amount(dailyPrice.multiply(BigDecimal.valueOf(period.weekendDays(days)))
                .multiply(rule.getWeekendSurchargePct()).movePointLeft(2));
        BigDecimal discount = promotions.discountFor(promotion, rentalSubtotal);
        BigDecimal total = amount(rentalSubtotal.add(weekendSurcharge).add(deliveryFee).subtract(discount));
        if (total.precision() > 15) throw new IllegalArgumentException("Rental total exceeds the supported amount");

        BigDecimal deposit = amount(total.multiply(rule.getReservationDepositPct()).movePointLeft(2));
        return new BookingPrice(days, rentalSubtotal, weekendSurcharge, deliveryFee, discount,
                ZERO_AMOUNT, total, deposit, total.subtract(deposit));
    }

    private BigDecimal amount(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    static LocalDateTime now() {
        return LocalDateTime.now(BOOKING_ZONE).truncatedTo(ChronoUnit.MICROS);
    }

    private ResourceNotFoundException vehicleNotFound(Long id) {
        return new ResourceNotFoundException("Vehicle not found with id: " + id);
    }

    private ResourceNotFoundException bookingNotFound(Long id) {
        return new ResourceNotFoundException("Booking not found with id: " + id);
    }

    private record RentalPeriod(LocalDateTime pickupTime, LocalDateTime returnTime) {
        long billableDays() {
            long wholeDays = ChronoUnit.DAYS.between(pickupTime, returnTime);
            return pickupTime.plusDays(wholeDays).isBefore(returnTime) ? wholeDays + 1 : wholeDays;
        }

        long weekendDays(long days) {
            long weekendDays = (days / 7) * 2;
            for (int i = 0; i < days % 7; i++) {
                DayOfWeek day = pickupTime.getDayOfWeek().plus(i);
                if (day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY) weekendDays++;
            }
            return weekendDays;
        }
    }
}

