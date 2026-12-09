package com.nhkhanh.backend.service;

import com.nhkhanh.backend.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private static final Set<String> EMAIL_EVENTS = Set.of(
            "BOOKING_CONFIRMED", "CONTRACT_AGREED", "BOOKING_CANCELLED", "PAYOUT_COMPLETED");
    private static final ZoneId DISPLAY_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final JdbcTemplate jdbc;
    private final JsonMapper json;

    @Transactional(propagation = Propagation.MANDATORY)
    public void create(User recipient, String type, String title, String content,
                       String referenceType, Long referenceId) {
        String eventId = UUID.randomUUID().toString();
        Long userId = recipient.getId();
        var payload = new Event(eventId, type, userId, title, content, referenceType, referenceId,
                false, LocalDateTime.now(DISPLAY_ZONE),
                EMAIL_EVENTS.contains(type) ? recipient.getContactEmail() : null);
        jdbc.update("""
                INSERT INTO outbox_events (event_id, aggregate_type, aggregate_id, event_type, routing_key, payload)
                VALUES (?, ?, ?, ?, ?, ?)
                """, eventId, referenceType == null ? "USER" : referenceType,
                referenceId == null ? userId : referenceId, type, "goride.notification." + type.toLowerCase(Locale.ROOT),
                json.writeValueAsString(payload));
    }

    private record Event(String eventId, String eventType, Long userId, String title, String content,
                         String referenceType, Long referenceId, boolean isRead, LocalDateTime createdAt,
                         String recipientEmail) {}
}
