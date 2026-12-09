package com.nhkhanh.notification;

import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class NotificationQueues {
    static final String QUEUE = "notification.events.queue";
    private static final String DLQ = "notification.events.dlq";

    @Bean
    Declarables notificationTopology() {
        var exchange = new TopicExchange("goride.events");
        var deadLetters = new DirectExchange("goride.events.dlx");
        var queue = QueueBuilder.durable(QUEUE).quorum()
                .deadLetterExchange(deadLetters.getName())
                .deadLetterRoutingKey(DLQ)
                .withArgument("x-dead-letter-strategy", "at-least-once")
                .withArgument("x-overflow", "reject-publish")
                .build();
        var deadLetterQueue = QueueBuilder.durable(DLQ).quorum().build();
        return new Declarables(exchange, deadLetters, queue, deadLetterQueue,
                BindingBuilder.bind(queue).to(exchange).with("goride.notification.#"),
                BindingBuilder.bind(deadLetterQueue).to(deadLetters).with(DLQ));
    }
}
