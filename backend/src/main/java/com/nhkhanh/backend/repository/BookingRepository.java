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

