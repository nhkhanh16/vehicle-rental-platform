package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.HandoverRequest;
import com.nhkhanh.backend.dto.HandoverResponse;
import com.nhkhanh.backend.dto.RentalContractRequest;
import com.nhkhanh.backend.dto.RentalContractResponse;
import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.BookingStatusLog;
import com.nhkhanh.backend.entity.HandoverRecord;
import com.nhkhanh.backend.entity.RentalContract;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.BookingStatusLogRepository;
import com.nhkhanh.backend.repository.HandoverRecordRepository;
import com.nhkhanh.backend.repository.RentalContractRepository;
import com.nhkhanh.backend.repository.VehicleAvailabilityBlockRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Locale;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class RentalTripService {
    private final BookingRepository bookings;
    private final RentalContractRepository contracts;
    private final HandoverRecordRepository handovers;
    private final BookingStatusLogRepository statusLogs;
    private final VehicleRepository vehicles;
    private final VehicleAvailabilityBlockRepository blocks;
    private final NotificationService notifications;
    private final RentalContractPdf contractPdf;

    @Transactional(readOnly = true)
    public Optional<RentalContractResponse> getContract(Long bookingId, User user) {
        UserRole role = participant(bookings.findById(bookingId).orElseThrow(() -> bookingNotFound(bookingId)), user);
        return contracts.findByBookingId(bookingId).map(contract -> RentalContractResponse.fromEntity(contract, role));
    }

    @Transactional(readOnly = true)
    public byte[] exportContract(Long bookingId, User user) {
        var booking = bookings.findById(bookingId).orElseThrow(() -> bookingNotFound(bookingId));
        UserRole role = participant(booking, user);
        return contractPdf.generate(findContract(bookingId), role);
    }

    @Transactional
    public RentalContractResponse createContract(Long bookingId, User user, RentalContractRequest request) {
        Booking booking = lockBooking(bookingId);
        requireRole(booking, user, UserRole.HOST);
        String note = normalizeNote(request.collateralNote());
        RentalContract existing = contracts.findByBookingId(bookingId).orElse(null);
        if (existing != null) {
            if (existing.getCollateralType() == request.collateralType() && Objects.equals(existing.getCollateralNote(), note)) {
                return RentalContractResponse.fromEntity(existing, UserRole.HOST);
            }
            throw new BookingConflictException("This booking already has a contract");
        }

        requireStatus(booking, BookingStatus.CONFIRMED, "A contract requires a confirmed booking");
        RentalContract contract = contracts.save(new RentalContract(booking, request.collateralType(), note, BookingService.now()));
        notifications.create(booking.getRenter(), "CONTRACT_CREATED", "Hợp đồng thuê xe đã sẵn sàng",
                "Chủ xe đã tạo hợp đồng cho chuyến đi " + booking.getBookingCode() + ".",
                "BOOKING", booking.getId());
        return RentalContractResponse.fromEntity(contract, UserRole.HOST);
    }

    @Transactional
    public RentalContractResponse signContract(Long bookingId, User user) {
        Booking booking = lockBooking(bookingId);
        UserRole role = participant(booking, user);
        RentalContract contract = findContract(bookingId);
        if (contract.getStatus() == RentalContract.Status.VOIDED) {
            throw new BookingConflictException("This contract has been voided");
        }
        boolean alreadySigned = role == UserRole.HOST ? contract.getHostConfirmedAt() != null : contract.getRenterConfirmedAt() != null;
        if (alreadySigned) return RentalContractResponse.fromEntity(contract, role);

        requireStatus(booking, BookingStatus.CONFIRMED, "Only a confirmed booking can be signed");
        LocalDateTime now = BookingService.now();
        if (role == UserRole.HOST) contract.confirmByHost(now);
        else contract.confirmByRenter(now);
        User recipient = role == UserRole.HOST ? booking.getRenter() : booking.getVehicle().getHost();
        notifications.create(recipient, "CONTRACT_AGREED", "Đã có xác nhận hợp đồng",
                (role == UserRole.HOST ? "Chủ xe" : "Khách thuê") + " đã đồng ý hợp đồng chuyến đi "
                        + booking.getBookingCode() + ".",
                "BOOKING", booking.getId());
        return RentalContractResponse.fromEntity(contract, role);
    }

    @Transactional(readOnly = true)
    public List<HandoverResponse> listHandovers(Long bookingId, User user) {
        participant(bookings.findById(bookingId).orElseThrow(() -> bookingNotFound(bookingId)), user);
        return handovers.findAllByBookingIdOrderByCreatedAtAscIdAsc(bookingId).stream()
                .map(HandoverResponse::fromEntity).toList();
    }

    @Transactional
    public HandoverResponse createHandover(Long bookingId, User user, HandoverRequest request) {
        Booking booking = lockBooking(bookingId);
        requireRole(booking, user, UserRole.HOST);
        requireHandoverStage(booking, request.type());
        if (contracts.findByBookingId(bookingId).filter(contract -> contract.getStatus() == RentalContract.Status.SIGNED).isEmpty()) {
            throw new BookingConflictException("Both participants must sign the contract before handover");
        }
        if (handovers.findByBookingIdAndType(bookingId, request.type()).isPresent()) {
            throw new BookingConflictException("A record for this handover step already exists");
        }
        if (request.type() == HandoverRecord.Type.CHECK_OUT) {
            HandoverRecord checkIn = handovers.findByBookingIdAndType(bookingId, HandoverRecord.Type.CHECK_IN)
                    .filter(record -> record.getRenterConfirmedAt() != null)
                    .orElseThrow(() -> new BookingConflictException("Check-in must be confirmed before check-out"));
            if (request.odoReading() < checkIn.getOdoReading()) {
                throw new IllegalArgumentException("Check-out odometer cannot be lower than check-in");
            }
        }

        HandoverRecord record = handovers.save(new HandoverRecord(booking, request.type(), request.odoReading(),
                request.fuelLevelPct(), normalizeNote(request.conditionNotes()), BookingService.now()));
        notifications.create(booking.getRenter(), "HANDOVER_READY", "Cần xác nhận bàn giao xe",
                "Chủ xe đã ghi nhận bước bàn giao " + request.type() + " cho chuyến đi "
                        + booking.getBookingCode() + ".",
                "BOOKING", booking.getId());
        return HandoverResponse.fromEntity(record);
    }

    @Transactional
    public HandoverResponse confirmHandover(Long bookingId, Long recordId, User user) {
        Booking booking = lockBooking(bookingId);
        requireRole(booking, user, UserRole.RENTER);
        HandoverRecord record = handovers.findByIdAndBookingId(recordId, bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Handover record not found with id: " + recordId));
        if (record.getRenterConfirmedAt() != null) return HandoverResponse.fromEntity(record);
        if (record.getHostConfirmedAt() == null) {
            throw new BookingConflictException("The host must confirm the handover before the renter");
        }

        requireHandoverStage(booking, record.getType());
        BookingStatus from = booking.getStatus();
        if (record.getType() == HandoverRecord.Type.CHECK_OUT) {
            vehicles.lockForBooking(booking.getVehicle().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found for booking: " + bookingId));
        }
        LocalDateTime now = BookingService.now();
        record.confirmByRenter(now);
        if (record.getType() == HandoverRecord.Type.CHECK_IN) {
            booking.startTrip(now);
        } else {
            booking.completeTrip(record.getCreatedAt(), now);
            var vehicle = booking.getVehicle();
            if (record.getOdoReading() > vehicle.getCurrentOdo()) vehicle.setCurrentOdo(record.getOdoReading());
            blocks.deleteByBookingIdAndBlockReason(bookingId, AvailabilityBlockReason.BOOKING_CONFIRMED);
        }
        statusLogs.save(new BookingStatusLog(booking, from, user, "Renter confirmed " + record.getType(), now));
        notifications.create(booking.getVehicle().getHost(), "HANDOVER_CONFIRMED", "Bàn giao xe đã được xác nhận",
                "Khách thuê đã xác nhận bước bàn giao " + record.getType() + " cho chuyến đi "
                        + booking.getBookingCode() + ".",
                "BOOKING", booking.getId());
        return HandoverResponse.fromEntity(record);
    }

    private Booking lockBooking(Long id) {
        return bookings.findForUpdate(id).orElseThrow(() -> bookingNotFound(id));
    }

    private RentalContract findContract(Long bookingId) {
        return contracts.findByBookingId(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Contract not found for booking: " + bookingId));
    }

    private UserRole participant(Booking booking, User user) {
        if (user.getRole().canRentVehicles() && booking.getRenter().getId().equals(user.getId())) return UserRole.RENTER;
        if (user.hasRole(UserRole.HOST) && booking.getVehicle().getHost().getId().equals(user.getId())) return UserRole.HOST;
        throw bookingNotFound(booking.getId());
    }

    private void requireRole(Booking booking, User user, UserRole required) {
        if (participant(booking, user) != required) {
            throw new AccessDeniedException("This step must be performed by the " + required.name().toLowerCase(Locale.ROOT));
        }
    }

    private void requireHandoverStage(Booking booking, HandoverRecord.Type type) {
        BookingStatus expected = type == HandoverRecord.Type.CHECK_IN ? BookingStatus.CONFIRMED : BookingStatus.IN_PROGRESS;
        requireStatus(booking, expected, "This handover step is unavailable for the current booking status");
    }

    private void requireStatus(Booking booking, BookingStatus expected, String message) {
        if (booking.getStatus() != expected) throw new BookingConflictException(message);
    }

    private ResourceNotFoundException bookingNotFound(Long id) {
        return new ResourceNotFoundException("Booking not found with id: " + id);
    }

    private String normalizeNote(String note) {
        return note == null || note.isBlank() ? null : note.strip();
    }
}
