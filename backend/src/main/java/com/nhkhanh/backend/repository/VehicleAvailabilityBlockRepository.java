package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface VehicleAvailabilityBlockRepository extends JpaRepository<VehicleAvailabilityBlock, Long> {
    @Query("""
            select count(block) > 0 from VehicleAvailabilityBlock block
            where block.vehicle.id = :vehicleId
              and block.startTime < :returnTime
              and block.endTime > :pickupTime
              and (block.expiresAt is null or block.expiresAt > :now)
            """)
    boolean hasActiveOverlap(@Param("vehicleId") Long vehicleId, @Param("pickupTime") LocalDateTime pickupTime,
                             @Param("returnTime") LocalDateTime returnTime, @Param("now") LocalDateTime now);

    @Query("""
            select count(block) > 0 from VehicleAvailabilityBlock block
            where block.vehicle.id = :vehicleId and block.blockReason = com.nhkhanh.backend.entity.AvailabilityBlockReason.BOOKING_HOLD
              and block.endTime > :now and (block.expiresAt is null or block.expiresAt > :now)
            """)
    boolean hasUnexpiredBookingHold(@Param("vehicleId") Long vehicleId, @Param("now") LocalDateTime now);

    @Query("""
            select block from VehicleAvailabilityBlock block
            where block.vehicle.id = :vehicleId and block.endTime > :now
              and (block.expiresAt is null or block.expiresAt > :now)
            order by block.startTime, block.id
            """)
    List<VehicleAvailabilityBlock> findActiveCalendar(@Param("vehicleId") Long vehicleId, @Param("now") LocalDateTime now);

    Optional<VehicleAvailabilityBlock> findByIdAndVehicleId(Long id, Long vehicleId);

    List<VehicleAvailabilityBlock> findByBookingIdInAndBlockReasonOrderByIdDesc(
            Collection<Long> bookingIds, AvailabilityBlockReason reason
    );

    Optional<VehicleAvailabilityBlock> findFirstByBookingIdAndBlockReasonOrderByIdDesc(
            Long bookingId, AvailabilityBlockReason reason
    );

    void deleteByBookingIdAndBlockReason(Long bookingId, AvailabilityBlockReason reason);
}

