package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.PaymentRequest;
import com.nhkhanh.backend.dto.PaymentResponse;
import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.BookingStatusLog;
import com.nhkhanh.backend.entity.PaymentTransaction;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;
import com.nhkhanh.backend.entity.VehicleStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.BookingStatusLogRepository;
import com.nhkhanh.backend.repository.PaymentTransactionRepository;
import com.nhkhanh.backend.repository.VehicleAvailabilityBlockRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private final PaymentTransactionRepository payments;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final VehicleAvailabilityBlockRepository blocks;
    private final BookingStatusLogRepository statusLogs;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse createMock(PaymentRequest request, Long renterId) {
        Long bookingId = request.bookingId();
        Booking booking = bookings.findOwnedForUpdate(bookingId, renterId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        String key = "MOCK-DEPOSIT-" + bookingId;
        PaymentTransaction existing = payments.findByIdempotencyKey(key).orElse(null);
        if (existing != null && existing.getStatus() == PaymentTransaction.Status.COMPLETED) {
            return PaymentResponse.fromEntity(existing);
        }

        lockVehicle(booking);
        LocalDateTime now = BookingService.now();
        requireActiveHold(booking, now);
        if (booking.getOnlineHoldAmount().signum() <= 0) {
            throw new BookingConflictException("This booking does not require a deposit");
        }
        if (existing != null) {
            if (existing.getStatus() != PaymentTransaction.Status.PENDING) {
                throw new BookingConflictException("This payment is no longer pending");
            }
            return PaymentResponse.fromEntity(existing);
        }

        PaymentTransaction payment = payments.save(new PaymentTransaction(booking, request.gateway(), key, now));
        return PaymentResponse.fromEntity(payment);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse confirmMock(Long paymentId, User administrator) {
        Long bookingId = payments.findBookingId(paymentId)
                .orElseThrow(() -> paymentNotFound(paymentId));
        Booking booking = bookings.findForUpdate(bookingId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        PaymentTransaction payment = payments.findById(paymentId)
                .filter(transaction -> transaction.getGateway() == PaymentTransaction.Gateway.MOCK)
                .orElseThrow(() -> paymentNotFound(paymentId));

        var receipt = new DepositReceipt("MOCK-" + paymentId, payment.getAmount());
        return completeDeposit(booking, payment, receipt, administrator);
    }

    private PaymentResponse completeDeposit(Booking booking, PaymentTransaction payment,
                                            DepositReceipt receipt, User changedBy) {
        if (payment.getType() != PaymentTransaction.Type.RESERVATION_PAYMENT
                || receipt.amount().compareTo(payment.getAmount()) != 0
                || receipt.amount().compareTo(booking.getOnlineHoldAmount()) != 0) {
            throw new BookingConflictException("Deposit does not match the booking payment");
        }
        if (payment.getStatus() == PaymentTransaction.Status.COMPLETED
                && receipt.gatewayTransactionId().equals(payment.getGatewayTransactionId())) {
            return PaymentResponse.fromEntity(payment);
        }
        if (payment.getStatus() != PaymentTransaction.Status.PENDING) {
            throw new BookingConflictException("This payment is no longer pending");
        }

        lockVehicle(booking);
        LocalDateTime now = BookingService.now();
        VehicleAvailabilityBlock hold = requireActiveHold(booking, now);
        payment.complete(receipt.gatewayTransactionId());
        booking.confirmDeposit(now);
        hold.confirmReservation();
        statusLogs.save(new BookingStatusLog(booking, BookingStatus.PENDING_PAYMENT, changedBy,
                "Deposit confirmed via " + payment.getGateway(), now));
        return PaymentResponse.fromEntity(payment);
    }

    private void lockVehicle(Booking booking) {
        // Use the same vehicle lock as booking creation before checking the hold deadline.
        vehicles.lockForBooking(booking.getVehicle().getId())
                .orElseThrow(() -> new BookingConflictException("Vehicle is unavailable for this booking"));
    }

    private VehicleAvailabilityBlock requireActiveHold(Booking booking, LocalDateTime now) {
        if (booking.getStatus() != BookingStatus.PENDING_PAYMENT) {
            throw new BookingConflictException("This booking is no longer awaiting payment");
        }
        if (booking.getVehicle().getStatus() != VehicleStatus.ACTIVE) {
            throw new BookingConflictException("Vehicle is unavailable for this booking");
        }
        return blocks.findFirstByBookingIdAndBlockReasonOrderByIdDesc(booking.getId(), AvailabilityBlockReason.BOOKING_HOLD)
                .filter(hold -> hold.getExpiresAt() != null && hold.getExpiresAt().isAfter(now))
                .orElseThrow(() -> new BookingConflictException("The reservation hold has expired"));
    }

    private ResourceNotFoundException bookingNotFound(Long id) {
        return new ResourceNotFoundException("Booking not found with id: " + id);
    }

    private ResourceNotFoundException paymentNotFound(Long id) {
        return new ResourceNotFoundException("Payment not found with id: " + id);
    }

    private record DepositReceipt(String gatewayTransactionId, BigDecimal amount) {
    }
}
