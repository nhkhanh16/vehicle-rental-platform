package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    interface UnrequestedPayouts {
        BigDecimal getAmount();
        long getBookingCount();
    }

    List<Booking> findAllByRenterIdOrderByCreatedAtDescIdDesc(Long renterId);

    Optional<Booking> findByIdAndRenterId(Long id, Long renterId);

    List<Booking> findAllByVehicleHostIdAndStatusInOrderByCreatedAtDescIdDesc(Long hostId, Collection<BookingStatus> statuses);

    List<Booking> findAllByVehicleHostIdAndStatusOrderByCreatedAtDescIdDesc(Long hostId, BookingStatus status);

    Optional<Booking> findByIdAndVehicleHostIdAndStatusIn(Long id, Long hostId, Collection<BookingStatus> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id = :id and b.renter.id = :renterId")
    Optional<Booking> findOwnedForUpdate(@Param("id") Long id, @Param("renterId") Long renterId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id = :id and b.vehicle.host.id = :hostId")
    Optional<Booking> findHostOwnedForUpdate(@Param("id") Long id, @Param("hostId") Long hostId);

    @Query("select coalesce(sum(b.onlineHoldAmount), 0) from Booking b where b.status in :statuses")
    BigDecimal sumOnlineHoldByStatusIn(@Param("statuses") Collection<BookingStatus> statuses);

    @Query(value = """
            select coalesce(sum(eligible.amount), 0) as amount, count(*) as "bookingCount"
            from (
                select b.online_hold_amount - round(b.total_amount * :commissionRate, 2) as amount
                from bookings b
                where b.status = 'COMPLETED'
                  and not exists (
                      select 1 from payment_transactions p
                      where p.booking_id = b.id and p.tx_type = 'HOST_PAYOUT'
                  )
            ) eligible
            where eligible.amount > 0
            """, nativeQuery = true)
    UnrequestedPayouts summarizeUnrequestedPayouts(@Param("commissionRate") BigDecimal commissionRate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id = :id")
    Optional<Booking> findForUpdate(@Param("id") Long id);

    boolean existsByVehicleIdAndStatusInAndPickupTimeLessThanAndReturnTimeGreaterThan(
            Long vehicleId, Collection<BookingStatus> statuses, LocalDateTime returnTime, LocalDateTime pickupTime
    );

    boolean existsByVehicleIdAndStatusInAndReturnTimeGreaterThan(
            Long vehicleId, Collection<BookingStatus> statuses, LocalDateTime now
    );

    boolean existsByVehicleIdAndStatus(Long vehicleId, BookingStatus status);
}

