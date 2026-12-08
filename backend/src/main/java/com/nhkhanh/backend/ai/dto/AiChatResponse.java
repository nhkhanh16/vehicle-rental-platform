package com.nhkhanh.backend.ai.dto;

import java.time.LocalDateTime;

public record AiChatResponse(
        String conversationId,
        String reply,
        LocalDateTime expiresAt,
        boolean refused
) {
}
