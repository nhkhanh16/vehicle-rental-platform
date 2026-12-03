package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.NotificationResponse;
import com.nhkhanh.backend.entity.Notification;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private final NotificationRepository notifications;

    @Transactional
    public void create(User recipient, String type, String title, String content,
                       String referenceType, Long referenceId) {
        notifications.save(new Notification(recipient, type, title, content, referenceType, referenceId));
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> listForUser(Long userId) {
        return notifications.findAllByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(NotificationResponse::fromEntity)
                .toList();
    }

    @Transactional
    public NotificationResponse markRead(Long userId, Long notificationId) {
        Notification notification = notifications.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        notification.markRead();
        return NotificationResponse.fromEntity(notification);
    }

    @Transactional
    public void markAllRead(Long userId) {
        notifications.findAllByUserIdAndReadFalse(userId).forEach(Notification::markRead);
    }
}
