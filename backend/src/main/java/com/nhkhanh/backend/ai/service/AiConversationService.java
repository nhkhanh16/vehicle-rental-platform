package com.nhkhanh.backend.ai.service;

import com.nhkhanh.backend.ai.config.AiFreeTierProperties;
import com.nhkhanh.backend.ai.dto.AiConversationResponse;
import com.nhkhanh.backend.ai.exception.AiConversationExpiredException;
import com.nhkhanh.backend.ai.exception.AiQuotaExceededException;
import org.springframework.ai.chat.memory.InMemoryChatMemoryRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Manages ephemeral in-memory AI chat sessions backed by Spring AI's InMemoryChatMemoryRepository.
 * Sessions expire after 30 minutes of inactivity, never persist to PostgreSQL,
 * and enforce strict per-session/per-user isolation.
 */
@Service
public class AiConversationService {

    private static final ZoneId APP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final InMemoryChatMemoryRepository chatMemoryRepository;
    private final AiFreeTierProperties properties;
    private final Map<String, ConversationSession> sessions = new ConcurrentHashMap<>();

    public AiConversationService(InMemoryChatMemoryRepository chatMemoryRepository,
                                 AiFreeTierProperties properties) {
        this.chatMemoryRepository = chatMemoryRepository;
        this.properties = properties;
    }

    public static final class ConversationSession {
        private final String conversationId;
        private final Long ownerUserId;
        private Instant lastActivityAt;
        private int turnCount;

        public ConversationSession(String conversationId, Long ownerUserId, Instant now) {
            this.conversationId = conversationId;
            this.ownerUserId = ownerUserId;
            this.lastActivityAt = now;
            this.turnCount = 0;
        }

        public String getConversationId() {
            return conversationId;
        }

        public Long getOwnerUserId() {
            return ownerUserId;
        }

        public synchronized Instant getLastActivityAt() {
            return lastActivityAt;
        }

        public synchronized int getTurnCount() {
            return turnCount;
        }

        public synchronized void touch(Instant now, boolean incrementTurn) {
            this.lastActivityAt = now;
            if (incrementTurn) {
                this.turnCount++;
            }
        }
    }

    public AiConversationResponse createConversation(Long ownerUserId) {
        String id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        sessions.put(id, new ConversationSession(id, ownerUserId, now));
        return new AiConversationResponse(id, properties.getConversationTtlMinutes(), expiresAtFrom(now));
    }

    public ConversationSession requireActiveSession(String conversationId, Long callerUserId) {
        if (conversationId == null || conversationId.isBlank()) {
            throw new AiConversationExpiredException("Phiên hội thoại không hợp lệ hoặc đã hết hạn.");
        }
        String normalizedId = conversationId.trim();
        ConversationSession session = sessions.get(normalizedId);
        if (session == null) {
            throw new AiConversationExpiredException("Phiên hội thoại đã hết hạn hoặc không tồn tại. Vui lòng tạo hội thoại mới.");
        }

        Instant now = Instant.now();
        if (isExpired(session, now)) {
            evictConversation(normalizedId);
            throw new AiConversationExpiredException("Phiên hội thoại đã hết hạn do không hoạt động quá "
                    + properties.getConversationTtlMinutes() + " phút. Vui lòng tạo hội thoại mới.");
        }

        if (session.getOwnerUserId() != null && !Objects.equals(session.getOwnerUserId(), callerUserId)) {
            throw new AccessDeniedException("Bạn không có quyền truy cập phiên hội thoại này.");
        }

        if (session.getTurnCount() >= properties.getMaxTurnsPerConversation()) {
            throw new AiQuotaExceededException(
                    "Phiên hội thoại đã đạt số lượt hỏi tối đa (" + properties.getMaxTurnsPerConversation()
                            + "). Vui lòng tạo hội thoại mới để tiếp tục.");
        }
        return session;
    }

    public LocalDateTime touchSession(ConversationSession session, boolean incrementTurn) {
        Instant now = Instant.now();
        session.touch(now, incrementTurn);
        return expiresAtFrom(now);
    }

    public boolean exists(String conversationId) {
        return conversationId != null && sessions.containsKey(conversationId);
    }

    /**
     * Exposed for testing TTL expiration deterministically without waiting 30 minutes.
     */
    public void forceExpireForTest(String conversationId, Instant pastActivity) {
        ConversationSession session = sessions.get(conversationId);
        if (session != null) {
            session.touch(pastActivity, false);
        }
    }

    @Scheduled(fixedDelay = 60_000)
    public void purgeExpiredConversations() {
        Instant now = Instant.now();
        for (Map.Entry<String, ConversationSession> entry : sessions.entrySet()) {
            if (isExpired(entry.getValue(), now)) {
                evictConversation(entry.getKey());
            }
        }
    }

    private boolean isExpired(ConversationSession session, Instant now) {
        long ttlSeconds = properties.getConversationTtlMinutes() * 60L;
        return session.getLastActivityAt().plusSeconds(ttlSeconds).isBefore(now);
    }

    private void evictConversation(String conversationId) {
        sessions.remove(conversationId);
        chatMemoryRepository.deleteByConversationId(conversationId);
    }

    private LocalDateTime expiresAtFrom(Instant activityAt) {
        return LocalDateTime.ofInstant(
                activityAt.plusSeconds(properties.getConversationTtlMinutes() * 60L),
                APP_ZONE
        );
    }
}
