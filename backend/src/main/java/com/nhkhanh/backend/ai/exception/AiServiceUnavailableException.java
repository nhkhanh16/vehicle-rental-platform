package com.nhkhanh.backend.ai.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public class AiServiceUnavailableException extends RuntimeException {

    private final HttpStatus status;
    private final String errorCode;
    private final boolean retryable;

    /**
     * Backward-compatible constructor for existing call sites.
     */
    public AiServiceUnavailableException(HttpStatus status, String message) {
        this(status, "AI_SERVICE_UNAVAILABLE", message, true, null);
    }

    public AiServiceUnavailableException(
            HttpStatus status,
            String errorCode,
            String message,
            boolean retryable,
            Throwable cause) {
        super(message, cause);
        this.status = status;
        this.errorCode = errorCode;
        this.retryable = retryable;
    }
}
