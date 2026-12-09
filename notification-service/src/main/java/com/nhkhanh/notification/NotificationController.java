package com.nhkhanh.notification;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
class NotificationController {
    private static final RowMapper<NotificationResponse> NOTIFICATION = (row, index) -> {
        String referenceType = row.getString("reference_type");
        Long referenceId = row.getObject("reference_id", Long.class);
        return new NotificationResponse(row.getLong("id"), row.getLong("user_id"), row.getString("type"),
                row.getString("title"), row.getString("content"), row.getBoolean("is_read"), referenceType,
                referenceId, "BOOKING".equals(referenceType) ? referenceId : null,
                row.getObject("created_at", LocalDateTime.class));
    };

    private final JdbcTemplate jdbc;

    NotificationController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    List<NotificationResponse> list(@AuthenticationPrincipal Long userId) {
        return jdbc.query("""
                SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC
                """, NOTIFICATION, userId);
    }

    @GetMapping("/unread-count")
    Map<String, Long> unreadCount(@AuthenticationPrincipal Long userId) {
        long count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = FALSE", Long.class, userId);
        return Map.of("unreadCount", count);
    }

    @PatchMapping("/{id}/read")
    @Transactional
    public ResponseEntity<NotificationResponse> read(@AuthenticationPrincipal Long userId, @PathVariable long id) {
        jdbc.update("UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?", id, userId);
        return jdbc.query("""
                SELECT * FROM notifications WHERE id = ? AND user_id = ?
                """, NOTIFICATION, id, userId).stream().findFirst()
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PatchMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void readAll(@AuthenticationPrincipal Long userId) {
        jdbc.update("UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE", userId);
    }

    record NotificationResponse(long id, long userId, String type, String title, String content, boolean isRead,
                                String referenceType, Long referenceId, Long bookingId, LocalDateTime createdAt) {}
}
