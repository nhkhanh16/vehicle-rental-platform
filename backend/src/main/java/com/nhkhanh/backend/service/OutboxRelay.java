package com.nhkhanh.backend.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.notifications.relay-enabled", matchIfMissing = true)
public class OutboxRelay {
    private static final String EXCHANGE = "goride.events";
    private static final int MAX_ATTEMPTS = 10;

    private final JdbcTemplate jdbc;
    private final RabbitTemplate rabbit;
    private final TransactionTemplate transactions;

    @Scheduled(fixedDelayString = "${app.notifications.poll-delay:3000}")
    public void relay() {
        for (int processed = 0; processed < 50; processed++) {
            if (!Boolean.TRUE.equals(transactions.execute(status -> publishNext()))) {
                return;
            }
        }
    }

    private boolean publishNext() {
        var pending = jdbc.query("""
                SELECT id, event_id, routing_key, payload, retry_count
                FROM outbox_events
                WHERE status = 'PENDING' AND next_attempt_at <= NOW()
                ORDER BY next_attempt_at, id
                LIMIT 1 FOR UPDATE SKIP LOCKED
                """, (row, index) -> new Event(row.getLong("id"), row.getString("event_id"),
                row.getString("routing_key"), row.getString("payload"), row.getInt("retry_count")));
        if (pending.isEmpty()) {
            return false;
        }
        var event = pending.getFirst();
        try {
            publish(event);
        } catch (Exception failure) {
            int attempts = event.retryCount() + 1;
            int delaySeconds = Math.min(60, 1 << Math.min(attempts, 6));
            jdbc.update("""
                    UPDATE outbox_events
                    SET status = ?, retry_count = ?, next_attempt_at = NOW() + make_interval(secs => ?),
                        last_error = ?
                    WHERE id = ?
                    """, attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING", attempts, delaySeconds,
                    failure.getClass().getSimpleName() + ": " + failure.getMessage(), event.id());
            log.warn("Could not publish notification event {} (attempt {})", event.eventId(), attempts);
            if (failure instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            return false;
        }
        jdbc.update("""
                UPDATE outbox_events SET status = 'PUBLISHED', published_at = NOW(), last_error = NULL
                WHERE id = ?
                """, event.id());
        return true;
    }

    private void publish(Event event) throws Exception {
        var correlation = new CorrelationData(event.eventId());
        var properties = new MessageProperties();
        properties.setMessageId(event.eventId());
        properties.setDeliveryMode(MessageDeliveryMode.PERSISTENT);
        properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        properties.setContentEncoding(StandardCharsets.UTF_8.name());
        rabbit.send(EXCHANGE, event.routingKey(),
                new Message(event.payload().getBytes(StandardCharsets.UTF_8), properties), correlation);
        var confirm = correlation.getFuture().get(5, TimeUnit.SECONDS);
        if (!confirm.isAck()) {
            throw new IllegalStateException("Broker rejected publication: " + confirm.getReason());
        }
        if (correlation.getReturned() != null) {
            throw new IllegalStateException("Publication was not routed: " + correlation.getReturned().getReplyText());
        }
    }

    private record Event(long id, String eventId, String routingKey, String payload, int retryCount) {}
}
