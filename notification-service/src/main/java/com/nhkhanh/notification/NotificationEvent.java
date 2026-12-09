package com.nhkhanh.notification;

import java.time.LocalDateTime;
import java.util.Set;

record NotificationEvent(
        String eventId, String eventType, Long userId, String title, String content,
        String referenceType, Long referenceId, boolean isRead, LocalDateTime createdAt,
        String recipientEmail
) {
    private static final Set<String> EMAIL_EVENTS = Set.of(
            "BOOKING_CONFIRMED", "CONTRACT_AGREED", "BOOKING_CANCELLED", "PAYOUT_COMPLETED");

    void validate() {
        if (eventId == null || !eventId.matches("[A-Za-z0-9-]{1,64}")
                || eventType == null || !eventType.matches("[A-Z0-9_]{1,50}")
                || userId == null || userId <= 0
                || title == null || title.isBlank() || title.length() > 200
                || content == null || content.isBlank() || createdAt == null
                || (referenceType != null && referenceType.length() > 50)
                || (referenceId != null && referenceId <= 0)) {
            throw new IllegalArgumentException("Invalid notification event fields");
        }
    }

    boolean hasEmail() {
        return EMAIL_EVENTS.contains(eventType) && recipientEmail != null && !recipientEmail.isBlank();
    }
}
