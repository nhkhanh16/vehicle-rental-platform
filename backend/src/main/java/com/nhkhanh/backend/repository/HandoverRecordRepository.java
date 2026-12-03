package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.HandoverRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HandoverRecordRepository extends JpaRepository<HandoverRecord, Long> {
    List<HandoverRecord> findAllByBookingIdOrderByCreatedAtAscIdAsc(Long bookingId);

    Optional<HandoverRecord> findByBookingIdAndType(Long bookingId, HandoverRecord.Type type);

    Optional<HandoverRecord> findByIdAndBookingId(Long id, Long bookingId);
}
