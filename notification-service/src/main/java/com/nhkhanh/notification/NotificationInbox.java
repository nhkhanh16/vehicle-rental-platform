package com.nhkhanh.notification;

import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;

@Component
class NotificationInbox {
    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final boolean mailEnabled;

    NotificationInbox(JdbcTemplate jdbc, JsonMapper json, @Value("${app.mail-enabled}") boolean mailEnabled) {
        this.jdbc = jdbc;
        this.json = json;
        this.mailEnabled = mailEnabled;
    }

    @RabbitListener(queues = NotificationQueues.QUEUE)
    @Transactional
    public void receive(Message message) {
        String raw = new String(message.getBody(), StandardCharsets.UTF_8);
        NotificationEvent event;
        try {
            event = json.readValue(raw, NotificationEvent.class);
        } catch (JacksonException exception) {
            throw new IllegalArgumentException("Malformed notification JSON");
        }
        if (event == null) {
            throw new IllegalArgumentException("Empty notification event");
        }
        event.validate();

        try {
            jdbc.update("""
                    INSERT INTO inbox_messages (event_id, event_type, payload, email_status)
                    VALUES (?, ?, ?, ?)
                    """, event.eventId(), event.eventType(), raw,
                    mailEnabled && event.hasEmail() ? "PENDING" : "SKIPPED");
        } catch (DuplicateKeyException duplicate) {
            // This insert only has one business key. InnoDB waits for a concurrent insert to commit or roll back.
            return;
        }

        jdbc.update("""
                INSERT INTO notifications
                    (event_id, user_id, type, title, content, reference_type, reference_id, is_read, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, event.eventId(), event.userId(), event.eventType(), event.title(), event.content(),
                event.referenceType(), event.referenceId(), event.isRead(), event.createdAt());
        jdbc.update("""
                UPDATE inbox_messages SET status = 'PROCESSED', processed_at = CURRENT_TIMESTAMP(6)
                WHERE event_id = ?
                """, event.eventId());
    }
}
