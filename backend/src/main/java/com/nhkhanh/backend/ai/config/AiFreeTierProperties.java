package com.nhkhanh.backend.ai.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "app.ai.free-tier")
public class AiFreeTierProperties {
    private String allowedModel = "gemini-3.1-flash-lite";
    private int rpmLimit = 15;
    private long tpmLimit = 250_000L;
    private int rpdLimit = 1000;
    private int perClientRpmLimit = 10;
    private int maxMessageLength = 1000;
    private int maxTurnsPerConversation = 20;
    private int memoryMaxMessages = 20;
    private int conversationTtlMinutes = 30;
    private int requestTimeoutMs = 25_000;
    private int upstreamCooldownSeconds = 60;
    private int maxRateLimitRetries = 1;
}
