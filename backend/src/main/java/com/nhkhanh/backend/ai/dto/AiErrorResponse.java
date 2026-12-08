package com.nhkhanh.backend.ai.dto;

import java.time.LocalDateTime;

public record AiErrorResponse(
        LocalDateTime timestamp,
        int status,
        String error,
        String errorCode,
        String message,
        boolean retryable,
        String path) {
}
