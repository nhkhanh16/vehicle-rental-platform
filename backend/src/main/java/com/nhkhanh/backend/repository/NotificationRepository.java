package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.Notification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    @EntityGraph(attributePaths = "user")
    List<Notification> findAllByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    List<Notification> findAllByUserIdAndReadFalse(Long userId);

    Optional<Notification> findByIdAndUserId(Long id, Long userId);
}
