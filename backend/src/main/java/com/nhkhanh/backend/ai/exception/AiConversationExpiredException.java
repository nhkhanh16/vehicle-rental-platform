package com.nhkhanh.backend.ai.exception;

public class AiConversationExpiredException extends RuntimeException {
    public AiConversationExpiredException(String message) {
        super(message);
    }
}
