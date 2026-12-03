package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.Notification;

import java.time.LocalDateTime;

public record NotificationResponse(
        Long id,
        Long userId,
        String type,
        String title,
        String content,
        boolean isRead,
        String referenceType,
        Long referenceId,
        Long bookingId,
        LocalDateTime createdAt
) {
    public static NotificationResponse fromEntity(Notification notification) {
        Long bookingId = "BOOKING".equals(notification.getReferenceType())
                ? notification.getReferenceId()
                : null;
        return new NotificationResponse(
                notification.getId(),
                notification.getUser().getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getContent(),
                notification.isRead(),
                notification.getReferenceType(),
                notification.getReferenceId(),
                bookingId,
                notification.getCreatedAt()
        );
    }
}
