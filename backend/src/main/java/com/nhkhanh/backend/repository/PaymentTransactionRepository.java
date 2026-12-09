package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.PaymentTransaction;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    @Query("select p from PaymentTransaction p join fetch p.booking b where p.status = :status and b.status = com.nhkhanh.backend.entity.BookingStatus.PENDING_PAYMENT and exists (select h.id from VehicleAvailabilityBlock h where h.booking = b and h.blockReason = com.nhkhanh.backend.entity.AvailabilityBlockReason.BOOKING_HOLD and h.expiresAt > :now) order by p.createdAt")
    java.util.List<PaymentTransaction> findPendingWithActiveHold(@Param("status") PaymentTransaction.Status status,
                                                               @Param("now") java.time.LocalDateTime now);

    Optional<PaymentTransaction> findByIdempotencyKey(String idempotencyKey);

    boolean existsByBookingIdAndTypeAndStatus(
            Long bookingId, PaymentTransaction.Type type, PaymentTransaction.Status status);

    long countByTypeAndStatus(PaymentTransaction.Type type, PaymentTransaction.Status status);

    boolean existsByIdempotencyKey(String idempotencyKey);

    List<PaymentTransaction> findAllByBookingIdAndStatus(Long bookingId, PaymentTransaction.Status status);

    Optional<PaymentTransaction> findFirstByBookingIdAndTypeAndStatusOrderByIdDesc(
            Long bookingId, PaymentTransaction.Type type, PaymentTransaction.Status status);

    List<PaymentTransaction> findAllByBookingIdInAndTypeOrderByIdDesc(
            Collection<Long> bookingIds, PaymentTransaction.Type type);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PaymentTransaction p join fetch p.booking b join fetch b.vehicle v join fetch v.host where p.id = :id")
    Optional<PaymentTransaction> findForUpdate(@Param("id") Long id);

    @Query("select coalesce(sum(p.amount), 0) from PaymentTransaction p where p.type = :type and p.status = :status")
    BigDecimal sumAmountByTypeAndStatus(
            @Param("type") PaymentTransaction.Type type, @Param("status") PaymentTransaction.Status status);

    @Query("select coalesce(sum(p.amount), 0) from PaymentTransaction p where p.type in :types and p.status = :status")
    BigDecimal sumAmountByTypeInAndStatus(
            @Param("types") Collection<PaymentTransaction.Type> types, @Param("status") PaymentTransaction.Status status);

    @Query("select p from PaymentTransaction p join fetch p.booking b join fetch p.user u where (:type is null or p.type = :type) and (:status is null or p.status = :status) order by p.createdAt desc, p.id desc")
    List<PaymentTransaction> findLedger(
            @Param("type") PaymentTransaction.Type type, @Param("status") PaymentTransaction.Status status);

    @Query("select p.booking.id from PaymentTransaction p where p.idempotencyKey = :key")
    Optional<Long> findBookingIdByIdempotencyKey(@Param("key") String key);

    Optional<PaymentTransaction> findByBookingIdAndGatewayAndStatus(
            Long bookingId, PaymentTransaction.Gateway gateway, PaymentTransaction.Status status);

    @Query("select p.booking.id from PaymentTransaction p where p.id = :id")
    Optional<Long> findBookingId(@Param("id") Long id);
}
