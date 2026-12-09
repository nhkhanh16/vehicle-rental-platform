package com.nhkhanh.notification;

import jakarta.mail.MessagingException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;

@Component
@ConditionalOnProperty(name = "app.mail-enabled", havingValue = "true")
class NotificationEmailWorker {
    private static final Logger log = LoggerFactory.getLogger(NotificationEmailWorker.class);
    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final JavaMailSender mail;
    private final String from;

    NotificationEmailWorker(JdbcTemplate jdbc, JsonMapper json, JavaMailSender mail,
                            @Value("${app.mail-from}") String from) {
        if (from.isBlank()) {
            throw new IllegalArgumentException("Set NOTIFICATION_SMTP_FROM or NOTIFICATION_SMTP_USER when enabling email");
        }
        this.jdbc = jdbc;
        this.json = json;
        this.mail = mail;
        this.from = from;
    }

    @Scheduled(fixedDelay = 3000)
    public void sendPending() {
        var pending = jdbc.query("""
                SELECT event_id, payload FROM inbox_messages
                WHERE status = 'PROCESSED' AND email_status = 'PENDING'
                ORDER BY id LIMIT 20
                """, (row, index) -> new PendingMail(row.getString("event_id"), row.getString("payload")));
        for (var item : pending) {
            int claimed = jdbc.update("""
                    UPDATE inbox_messages SET email_status = 'SENDING', email_started_at = CURRENT_TIMESTAMP(6)
                    WHERE event_id = ? AND email_status = 'PENDING'
                    """, item.eventId());
            if (claimed == 1) {
                send(item);
            }
        }
    }

    private void send(PendingMail item) {
        boolean sent = false;
        try {
            var event = json.readValue(item.payload(), NotificationEvent.class);
            var message = new MimeMessageHelper(mail.createMimeMessage(), StandardCharsets.UTF_8.name());
            message.setFrom(from);
            message.setTo(event.recipientEmail());
            message.setSubject(event.title());
            message.setText("<h1>GoRide</h1><h2>" + HtmlUtils.htmlEscape(event.title())
                    + "</h2><p>" + HtmlUtils.htmlEscape(event.content()).replace("\n", "<br>")
                    + "</p>", true);
            mail.send(message.getMimeMessage());
            sent = true;
        } catch (MessagingException | RuntimeException failure) {
            log.warn("SMTP attempt failed for event {} ({})", item.eventId(), failure.getClass().getSimpleName());
        }
        jdbc.update("UPDATE inbox_messages SET email_status = ?, email_sent = ? WHERE event_id = ?",
                sent ? "SENT" : "FAILED", sent, item.eventId());
    }

    private record PendingMail(String eventId, String payload) {}
}
