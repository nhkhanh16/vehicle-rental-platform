package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.BookingStatusLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingStatusLogRepository extends JpaRepository<BookingStatusLog, Long> {
}
