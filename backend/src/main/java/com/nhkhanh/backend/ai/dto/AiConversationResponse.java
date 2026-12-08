package com.nhkhanh.backend.ai.dto;

import java.time.LocalDateTime;

public record AiConversationResponse(
        String conversationId,
        int ttlMinutes,
        LocalDateTime expiresAt
) {
}
