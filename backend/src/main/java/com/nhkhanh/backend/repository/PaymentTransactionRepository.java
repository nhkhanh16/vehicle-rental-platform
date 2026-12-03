package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    Optional<PaymentTransaction> findByIdempotencyKey(String idempotencyKey);

    Optional<PaymentTransaction> findByBookingIdAndGatewayAndStatus(
            Long bookingId, PaymentTransaction.Gateway gateway, PaymentTransaction.Status status);

    @Query("select p.booking.id from PaymentTransaction p where p.id = :id")
    Optional<Long> findBookingId(@Param("id") Long id);
}
