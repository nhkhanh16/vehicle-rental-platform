package com.nhkhanh.backend.ai.dto;

import jakarta.validation.constraints.NotBlank;

public record AiChatRequest(
        @NotBlank(message = "Mã phiên hội thoại không được để trống")
        String conversationId,
        @NotBlank(message = "Nội dung tin nhắn không được để trống")
        String message
) {
}
